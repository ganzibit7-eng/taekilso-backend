'use strict';
const {isPaidOrder,isRefunded}=require('./payment-entitlements');
const retention=require('./report-retention');

const validId=id=>typeof id==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id);
const passRef=(user,id)=>user.collection('reportCouponPasses').doc(id);
const fail=(code,message)=>Object.assign(new Error(message),{status:409,code});

async function verifyUsed(user,passId,product,reportId,get,now) {
  if(!validId(passId))return false;
  const pass=(await get(passRef(user,passId))).data();
  return pass?.product===product && pass.state==='used' && pass.reportId===reportId && retention.expiresAtMs(pass)>now;
}

function pendingError() {
  return fail('REPORT_PAYMENT_IN_PROGRESS','페이앱 결제 결과를 아직 확인하지 못했어요. 쿠폰은 사용되지 않았어요. 승인 알림을 받으셨다면 잠시 뒤 리포트를 다시 열어 주세요.');
}

async function checkOrder(db,tx,user,stored,config,id,now,cancellation,{allowSwitch=false,release=false}={}) {
  if(!stored?.orderId)return null;
  const ref=db.collection('paymentOrders').doc(stored.orderId);
  const order=(await tx.get(ref)).data();
  if(!order||order.uid!==user.id||order.product!==config.product||order[config.orderKey]!==id||
     !require('./next-report-discount').accepts(config,order)||order.entitlementReviewRequired)throw pendingError();
  if(isRefunded(order)||isPaidOrder(order,user.id)&&order.entitlementGranted===true&&
     order.reportExpiresAtMs>0&&order.reportExpiresAtMs<=now)return null;
  if(order.status!=='pending'||order.entitlementGranted||order.paidAtMs||order.paidAt||order.pay_date||Number(order.pay_state)===4)throw pendingError();
  const state=Number(order.lastPayState??order.pay_state??0);
  const number=String(order.mul_no||order.lastMulNo||'');
  if(order.couponSwitchId || (order.mul_no && order.lastMulNo && String(order.mul_no)!==String(order.lastMulNo))
    || (order.pay_state && Number(order.pay_state)!==state) || ![0,1,10].includes(state))throw pendingError();
  if(state===0 && !number && !order.resumeUrl &&
      (order.hostedCheckout==='declined'||order.checkoutChannel==='notified-js'&&!order.hostedCheckout)){
    // PayApp has not issued a payment link. Reject any late request notification.
    return {close:ref};
  }
  if(number&&!/^\d{1,32}$/.test(number))throw pendingError();
  if(cancellation && (cancellation.orderId!==stored.orderId||cancellation.number!==number))throw pendingError();
  if((state===1||state===10)&&number){
    if(cancellation?.confirmed)return {close:ref};
    if(!cancellation && (state===1 || allowSwitch || release)){
      return {cancel:{orderId:stored.orderId,number}};
    }
  }
  // Only an explicit switch, never a passive page load or discount release, can
  // redeem a validated pass while a provider request is still outstanding.
  if(allowSwitch)return {link:ref};
  if(state===10)throw fail('REPORT_PAYMENT_AWAITING_DEPOSIT','가상계좌 입금 대기 중이에요. 미결제 요청 취소가 확인되지 않아 할인을 유지했어요. 이미 입금하셨다면 다시 결제하지 마세요.');
  if(cancellation)throw fail('REPORT_PAYMENT_CANCEL_UNCONFIRMED','페이앱의 미결제 취소를 확인하지 못했어요. 승인 알림을 받으셨다면 다시 결제하지 마세요. 미결제 요청 취소는 고객센터에 문의해 주세요.');
  throw pendingError();
}

async function availablePass(tx,user,passId,product,now){
  if(!validId(passId))throw fail('REPORT_COUPON_UNAVAILABLE','사용할 리포트 쿠폰을 다시 선택해 주세요.');
  const ref=passRef(user,passId),pass=(await tx.get(ref)).data();
  if(pass?.product!==product || pass.state!=='available' || !(retention.expiresAtMs(pass)>now)){
    throw fail('REPORT_COUPON_UNAVAILABLE','이 리포트에 사용할 수 있는 쿠폰을 찾지 못했어요.');
  }
  return {ref,expiresAt:retention.expiresAtMs(pass)};
}

module.exports={verifyUsed,checkOrder,availablePass};
