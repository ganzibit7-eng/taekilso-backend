'use strict';
const {createHash}=require('node:crypto');

module.exports=async function cancelUnpaid(number,{env=process.env,fetchImpl=globalThis.fetch,now=Date.now()}={}) {
  const key=env.PAYAPP_CANCEL_LINKKEY,signingKey=env.PAYAPP_CANCEL_REQUESTKEY;
  if(!key||!signingKey||!/^\d{1,32}$/.test(number))return false;
  const userid='green5797';
  const requestdate=new Date(now+9*3600000).toISOString().slice(0,19).replace(/\D/g,'');
  const hash=createHash('sha256').update(userid+requestdate+signingKey).digest('hex');
  try {
    const response=await fetchImpl('https://api.payapp.kr/oapi/v2',{
      method:'POST',redirect:'error',signal:AbortSignal.timeout(10000),
      body:new URLSearchParams({cmd:'paycancel',cancelmode:'ready',userid,linkkey:key,requestdate,hash,
        mul_no:number,cancelmemo:'구매자가 같은 리포트를 쿠폰으로 열기 위해 미결제 요청을 취소함'})
    });
    return response.ok && new URLSearchParams(await response.text()).get('state')==='1';
  } catch {return false;}
};
