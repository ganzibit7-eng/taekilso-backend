'use strict';
const resumeUrl = require('./payapp-resume-url');
const {CONFIG} = require('./newyear-purchase');

// Only the transaction which first reserved this order contacts PayApp.
module.exports = async function openAnnualCheckout(db, uid, order, fetchImpl) {
  const pending = {state:'pending', id:order.id, waiting:'provider'};
  const form = new URLSearchParams({
    cmd:'payrequest', userid:'green5797', goodname:CONFIG.name, price:String(order.price??CONFIG.price),
    recvphone:'01000000000', smsuse:'n', checkretry:'y', charset:'utf-8',
    feedbackurl:'https://taekilso-api-jhqz3vlila-du.a.run.app/api/payapp-feedback',
    returnurl:'https://taekilso.com/?annualOrder='+encodeURIComponent(order.orderId)+'#newyear',
    var1:order.orderId
  });
  let response;
  try {
    const res = await fetchImpl('https://api.payapp.kr/oapi/v2', {
      method:'POST', body:form, redirect:'error', signal:AbortSignal.timeout(15000)
    });
    if (!res.ok) return pending;
    response = new URLSearchParams(await res.text());
  } catch { return pending; } // A lost response does not prove that the order failed.
  const link = resumeUrl(response.get('payurl'));
  const number = response.get('mul_no');
  const declined = response.get('state')==='0' && !number && !link;
  if (!declined && (response.get('state')!=='1' || !/^\d{1,32}$/.test(number||''))) return pending;
  const ref=db.collection('paymentOrders').doc(order.orderId);
  return db.runTransaction(async tx=>{
    const saved=(await tx.get(ref)).data();
    if (!saved || saved.uid!==uid || saved.product!==CONFIG.product || saved.amount!==(order.price??CONFIG.price) || !require('./next-report-discount').accepts(CONFIG,saved) ||
        saved[CONFIG.orderKey]!==order.id || saved.status!=='pending' ||
        (saved.mul_no && String(saved.mul_no)!==number) || (saved.lastMulNo && String(saved.lastMulNo)!==number)) return pending;
    if (Number(saved.lastPayState)===10) return {...pending,waiting:'deposit'};
    if(saved.couponSwitchId){
      // A slow hosted checkout response must never restore a payment link.
      if(!declined)tx.update(ref,{hostedCheckout:'ready',resumeUrl:null,mul_no:number,lastPayState:1});
      else if(!saved.lastPayState)tx.update(ref,{hostedCheckout:'declined',status:'cancelled',cancelledAtMs:Date.now(),cancelReason:'declined_after_switch'});
      return {state:'owned'};
    }
    if (declined) {
      if (saved.mul_no || saved.lastPayState) return pending;
      tx.update(ref,{hostedCheckout:'declined'});
      return {...pending,waiting:'declined'};
    }
    tx.update(ref,{hostedCheckout:'ready',resumeUrl:link||saved.resumeUrl||null,mul_no:number,lastPayState:1});
    if(!link)return pending;
    return {state:'resume',id:order.id,resumeUrl:link,...(order.discount&&{price:order.price,discount:order.discount})};
  });
};
