'use strict';
const {isPaidOrder,isRefunded,ms} = require('./payment-entitlements');
const AMOUNT=1000;
const STALE_JS_MS=30*60*1000;
const marker='next-report-v1';
const conflict=(message)=>Object.assign(new Error(message),{status:409,code:'REPORT_DISCOUNT_CHANGED'});
const reservation=(db,uid)=>db.collection('users').doc(uid).collection('reportBenefits').doc(marker);
const orderRef=(db,id)=>db.collection('paymentOrders').doc(id);
function accepts(config,order){
  if(order.nextReportOffer!=null)return order.nextReportOffer===marker && order.amount===config.price-AMOUNT && order.listPrice===config.price;
  return (config.acceptedPrices||[config.price]).includes(order.amount);
}
function products(){
  return [require('./date-report').CONFIG,require('./relationship-report').CONFIG,require('./eunwol-report').CONFIG,require('./newyear-purchase').CONFIG,
    ...Array.from(require('./seohwa-report').reports.values(),service=>service.CONFIG)];
}
function orderConfig(order,uid){
  if(!order||order.uid!==uid||order.nextReportOffer!==marker)return null;
  const config=products().find(p=>p.product===order.product);
  return config&&accepts(config,order)&&/^[a-f0-9]{64}$/.test(order[config.orderKey])?config:null;
}
function unpaidKind(order){
  if(order.status!=='pending'||order.entitlementGranted||order.entitlementReviewRequired||
     order.paidAtMs||order.paidAt||order.pay_date||order.couponSwitchId||isRefunded(order))return null;
  const state=Number(order.lastPayState||0),paid=Number(order.pay_state||0);
  if(!order.mul_no&&!order.lastMulNo&&!order.resumeUrl&&state===0&&paid===0){
    if(order.hostedCheckout==='declined')return 'declined';
    if(order.checkoutChannel==='notified-js'&&!order.hostedCheckout)return 'unissued';
  }
  // A provider notification may arrive even if the hosted request timed out.
  // Both a payment link and a deposit request require a conditional cancellation.
  if([1,10].includes(state)&&(paid===0||paid===state)&&/^\d{1,32}$/.test(String(order.mul_no||''))&&
     (!order.lastMulNo||String(order.lastMulNo)===String(order.mul_no)))return 'issued';
  return null;
}
async function linkedPendingReport(db,tx,uid,config,id,orderId){
  const ref=db.collection('users').doc(uid).collection(config.collection).doc(id);
  const report=(await tx.get(ref)).data();
  return report?.orderId===orderId&&!report.ready&&!report.paidOrderId&&!report.couponGrantId&&
    ['pending','cancelled'].includes(report.state)?ref:null;
}
function clearPendingReport(tx,ref){
  if(ref)tx.update(ref,{state:'cancelled',orderId:null});
}
async function status(db,uid,tx,replacement){
  const get=ref=>tx?tx.get(ref):ref.get();
  const hold=(await get(reservation(db,uid))).data();
  if(hold){
    const order=(await get(orderRef(db,hold.orderId))).data();
    const config=orderConfig(order,uid);
    if(!config||order.lateApprovalAtMs&&order.entitlementReviewRequired)return {state:'review'};
    if(order.status==='paid'||order.status==='partially_refunded')return {state:'used'};
    const kind=unpaidKind(order);
    const created=ms(order.createdAtMs);
    if(replacement&&kind==='unissued'&&created>0&&replacement.now-created>=STALE_JS_MS){
      replacement.previous={orderId:hold.orderId,config,id:order[config.orderKey]};
    }else if(!isRefunded(order)&&kind!=='declined'){
      const canCancel=!!(process.env.PAYAPP_CANCEL_LINKKEY&&process.env.PAYAPP_CANCEL_REQUESTKEY);
      const releaseReason=kind==='issued'?(canCancel?'provider':'provider-unavailable'):kind||'pending';
      return {state:'reserved',product:order.product,orderId:hold.orderId,amount:AMOUNT,releaseReason,
        releasable:kind==='unissued'||kind==='issued'&&canCancel};
    }
  }
  // Read only the signed-in member's payment metadata. No report contents or reviews.
  const history=await get(db.collection('paymentOrders').where('uid','==',uid).select(
    'uid','product','status','pay_state','lastPayState','mul_no','amount','entitlementGranted','entitlementReviewRequired','nextReportOffer','lateApprovalAtMs'));
  const ids=new Set(products().map(p=>p.product));
  let eligible=false;
  for(const doc of history.docs){
    const order=doc.data();
    if(order.nextReportOffer===marker&&order.lateApprovalAtMs&&order.entitlementReviewRequired)return {state:'review'};
    if(!ids.has(order.product)||!isPaidOrder(order,uid)||!(order.amount>0))continue;
    if(order.nextReportOffer===marker)return {state:'used'};
    if(order.entitlementGranted===true&&!order.entitlementReviewRequired)eligible=true;
  }
  return eligible?{state:'available',amount:AMOUNT}:{state:'none'};
}
async function quote(db,tx,uid,payload,config,id,now=Date.now()){
  const replacement={now};
  const benefit=await status(db,uid,tx,replacement);
  if(benefit.state==='reserved'){
    // A pending request holds the discount, not the entire account. Only a
    // separately confirmed full-price quote for another product can proceed.
    if(payload.allowHeldPrice===true&&!payload.discountConfirmed&&benefit.product!==config.product){
      if(!payload.heldOrderId)return {state:'discount-held',price:config.price,heldOrderId:benefit.orderId};
      if(payload.heldOrderId===benefit.orderId&&payload.confirmedPrice===config.price)return null;
    }
    throw conflict('다른 결제창에 1,000원 할인이 적용 중이에요. 프로필에서 미결제 요청을 확인해 주세요.');
  }
  if(payload.heldOrderId)throw conflict('할인 적용 내역이 바뀌었어요. 결제 금액을 다시 확인해 주세요.');
  if(benefit.state==='review')throw conflict('할인 적용 내역을 확인 중이에요. 고객센터에 문의해 주세요.');
  if(benefit.state!=='available'){
    if(payload.discountConfirmed||replacement.previous)throw conflict('할인 사용 내역이 변경됐어요. 결제 금액을 다시 확인해 주세요.');
    return null;
  }
  const price=config.price-AMOUNT;
  if(payload.discountConfirmed!==AMOUNT)return {state:'next-discount',price,amount:AMOUNT};
  // No writes on a quote alone. Read the old report before the caller writes
  // the new order and replace the reservation atomically on confirmation.
  const old=replacement.previous;
  const previous=old&&(old.config.product!==config.product||old.id!==id)
    ?await linkedPendingReport(db,tx,uid,old.config,old.id,old.orderId):null;
  return {price,fields:{listPrice:config.price,nextReportOffer:marker},
    reserve(orderId){
      if(old){
        tx.update(orderRef(db,old.orderId),{status:'cancelled',cancelReason:'replace_unissued_discount',cancelledAtMs:now});
        clearPendingReport(tx,previous);
      }
      tx.set(reservation(db,uid),{orderId});
    }};
}
// Only the holder can release the matching unpaid request. Never assume a
// payment failed just because the browser returned or the clock advanced.
async function release(db,uid,input,now){
  const attempt=confirmation=>db.runTransaction(async tx=>{
    const saved=(await tx.get(reservation(db,uid))).data();
    if(!saved||saved.orderId!==input.orderId)throw conflict('이미 처리된 요청이에요. 프로필을 다시 열어 주세요.');
    const order=(await tx.get(orderRef(db,saved.orderId))).data();
    const config=orderConfig(order,uid);
    if(!config)throw conflict('결제 상태가 바뀌었어요. 구매 내역을 확인해 주세요.');
    const linked=await linkedPendingReport(db,tx,uid,config,order[config.orderKey],saved.orderId);
    // A cancel notification can win the race with the provider's HTTP reply.
    if(order.status==='cancelled'&&!order.paidAtMs&&!order.entitlementGranted&&!order.entitlementReviewRequired&&Number(order.pay_state)!==4){
      clearPendingReport(tx,linked);
      return {ok:true};
    }
    const kind=unpaidKind(order);
    if(!kind)throw conflict('결제 상태가 바뀌었어요. 구매 내역을 확인해 주세요.');
    if(confirmation&&confirmation.number!==String(order.mul_no))throw conflict('결제 요청이 변경됐어요. 다시 확인해 주세요.');
    const change=await require('./report-coupon-grant').checkOrder(db,tx,db.collection('users').doc(uid),saved,config,order[config.orderKey],now,confirmation,{release:true});
    if(change?.cancel&&!confirmation)return change;
    if(!change?.close||(kind==='issued'&&confirmation?.confirmed!==true))throw conflict('결제 결과를 확인 중이에요.');
    tx.update(change.close,{status:'cancelled',cancelReason:'release_discount',cancelledAtMs:now});
    clearPendingReport(tx,linked);
    return {ok:true};
  });
  const first=await attempt(null);
  if(!first.cancel)return first;
  const confirmed=await require('./payapp-unpaid-cancel')(first.cancel.number);
  return attempt({...first.cancel,confirmed});
}
module.exports={accepts,status,quote,release};
