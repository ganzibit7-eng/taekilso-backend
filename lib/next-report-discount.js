'use strict';
const {isPaidOrder,isRefunded} = require('./payment-entitlements');
const AMOUNT=1000;
const marker='next-report-v1';
const conflict=(message)=>Object.assign(new Error(message),{status:409,code:'REPORT_DISCOUNT_CHANGED'});
const reservation=(db,uid)=>db.collection('users').doc(uid).collection('reportBenefits').doc(marker);
const orderRef=(db,id)=>db.collection('paymentOrders').doc(id);
function accepts(config,order){
  if(order.nextReportOffer!=null)return order.nextReportOffer===marker && order.amount===config.price-AMOUNT && order.listPrice===config.price;
  return (config.acceptedPrices||[config.price]).includes(order.amount);
}
function products(){
  return [require('./date-report').CONFIG,require('./relationship-report').CONFIG,require('./newyear-purchase').CONFIG,
    ...Array.from(require('./seohwa-report').reports.values(),service=>service.CONFIG)];
}
async function status(db,uid,tx){
  const get=ref=>tx?tx.get(ref):ref.get();
  const hold=(await get(reservation(db,uid))).data();
  if(hold){
    const order=(await get(orderRef(db,hold.orderId))).data();
    if(!order||order.uid!==uid||order.nextReportOffer!==marker)return {state:'review'};
    if(order.status==='paid'||order.status==='partially_refunded')return {state:'used'};
    if(!isRefunded(order)&&order.hostedCheckout!=='declined'){
      return {state:'reserved',product:order.product,orderId:hold.orderId,amount:AMOUNT,
        releasable:order.status==='pending'&&!order.entitlementGranted&&!order.paidAtMs&&Number(order.lastPayState||0)!==10&&
          (!order.hostedCheckout||order.hostedCheckout==='ready')};
    }
  }
  // Read only the signed-in member's payment metadata. No report contents or reviews.
  const history=await get(db.collection('paymentOrders').where('uid','==',uid).select(
    'uid','product','status','pay_state','lastPayState','mul_no','amount','entitlementGranted','entitlementReviewRequired','nextReportOffer'));
  const ids=new Set(products().map(p=>p.product));
  let eligible=false;
  for(const doc of history.docs){
    const order=doc.data();
    if(!ids.has(order.product)||!isPaidOrder(order,uid)||!(order.amount>0))continue;
    if(order.nextReportOffer===marker)return {state:'used'};
    if(order.entitlementGranted===true&&!order.entitlementReviewRequired)eligible=true;
  }
  return eligible?{state:'available',amount:AMOUNT}:{state:'none'};
}
async function quote(db,tx,uid,payload,config){
  const benefit=await status(db,uid,tx);
  if(benefit.state==='reserved')throw conflict('다른 결제창에 1,000원 할인이 적용 중이에요. 프로필에서 미결제 요청을 확인해 주세요.');
  if(benefit.state==='review')throw conflict('할인 적용 내역을 확인 중이에요. 고객센터에 문의해 주세요.');
  if(benefit.state!=='available'){
    if(payload.discountConfirmed)throw conflict('할인 사용 내역이 변경됐어요. 결제 금액을 다시 확인해 주세요.');
    return null;
  }
  const price=config.price-AMOUNT;
  if(payload.discountConfirmed!==AMOUNT)return {state:'next-discount',price,amount:AMOUNT};
  return {price,fields:{listPrice:config.price,nextReportOffer:marker},
    reserve:orderId=>tx.set(reservation(db,uid),{orderId})};
}
// Only the holder can release the matching unpaid request. Never assume a
// payment failed just because the browser returned or the clock advanced.
async function release(db,uid,input,now){
  const attempt=confirmation=>db.runTransaction(async tx=>{
    const saved=(await tx.get(reservation(db,uid))).data();
    if(!saved||saved.orderId!==input.orderId)throw conflict('이미 처리된 요청이에요. 프로필을 다시 열어 주세요.');
    const order=(await tx.get(orderRef(db,saved.orderId))).data();
    const config=products().find(p=>p.product===order?.product);
    if(!config||order.uid!==uid||order.nextReportOffer!==marker||order.status!=='pending')throw conflict('결제 상태가 바뀌었어요. 구매 내역을 확인해 주세요.');
    const change=await require('./report-coupon-grant').checkOrder(db,tx,db.collection('users').doc(uid),saved,config,order[config.orderKey],now,confirmation);
    if(change?.cancel)return change;
    if(!change?.close)throw conflict('결제 결과를 확인 중이에요.');
    tx.update(change.close,{status:'cancelled',cancelReason:'release_discount',cancelledAtMs:now});
    return {ok:true};
  });
  const first=await attempt(null);
  if(!first.cancel)return first;
  const confirmed=await require('./payapp-unpaid-cancel')(first.cancel.number);
  return attempt({...first.cancel,confirmed});
}
module.exports={accepts,status,quote,release};
