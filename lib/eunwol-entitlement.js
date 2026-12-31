'use strict';

const safeLogCode = require('./safe-log-code');
const {randomUUID}=require('node:crypto');
const account=require('./account-report');
const retention=require('./report-retention');
const {verifyUsed}=require('./report-coupon-grant');
const {isPaidOrder}=require('./payment-entitlements');
const {accepts}=require('./next-report-discount');
const consent=require('./ai-transfer-consent');
const generation=require('./eunwol-generation');

const busyMs=165000;
const fail=account.failure;
const generating=(data,now)=>!!data.attemptId&&now-data.attemptAtMs<busyMs;
function view(data,id,now){
  const access={id,createdAtMs:data.createdAtMs,...retention.display(data),...(data.adminGrant&&{adminPreview:true})};
  if(data.report.writingPlan)return generating(data,now)
    ?{...access,state:'generating',startedAtMs:data.attemptAtMs}
    :{...access,state:'paid'};
  return {...access,state:'ready',report:data.report};
}

module.exports=function create(config){
  async function entitled(db,uid,id,{tx,now,adminAccess}){
    if(typeof id!=='string'||!/^[a-f0-9]{64}$/.test(id))throw fail(400,'INVALID_REPORT','리포트를 다시 열어 주세요.');
    const get=ref=>tx?tx.get(ref):ref.get();
    const user=db.collection('users').doc(uid);
    const ref=user.collection(config.collection).doc(id);
    const data=(await get(ref)).data();
    if(!data?.ready||!data.report||data.adminGrant===true&&!adminAccess){
      throw fail(404,'REPORT_NOT_FOUND','이 계정에서 열 수 있는 리포트를 찾지 못했어요.');
    }
    if(retention.expired(data,now))throw fail(410,'REPORT_EXPIRED','리포트 열람 기간이 끝났어요.');
    if(data.adminGrant===true)return {ref,data,user};
    if(data.couponGrantId){
      if(await verifyUsed(user,data.couponGrantId,config.product,id,get,now))return {ref,data,user};
    }else if(data.paidOrderId){
      const order=(await get(db.collection('paymentOrders').doc(data.paidOrderId))).data();
      if(isPaidOrder(order,uid)&&order.entitlementGranted===true&&order.product===config.product&&
        accepts(config,order)&&order[config.orderKey]===id)return {ref,data,user};
    }
    throw fail(403,'EUNWOL_ENTITLEMENT_REQUIRED','리포트의 결제 또는 쿠폰 사용을 확인해 주세요.');
  }

  async function generate(db,uid,id,{now=Date.now,fetchImpl=fetch,env=process.env,adminAccess=false}={}){
    const current=await entitled(db,uid,id,{now:now(),adminAccess});
    if(!current.data.report.writingPlan)return view(current.data,id,now());
    const attemptId=randomUUID();
    const claim=await db.runTransaction(async tx=>{
      const t=now();
      const {ref,data,user}=await entitled(db,uid,id,{tx,now:t,adminAccess});
      if(!data.report.writingPlan||generating(data,t))return {view:view(data,id,t)};
      const privacy=consent.status((await tx.get(user)).data());
      if(privacy.state!=='granted')throw fail(403,consent.REQUIRED.error,'은월 본편을 만들려면 개인정보 국외 이전에 동의해 주세요.');
      const window=Math.floor(t/3600000),attempts=data.attemptWindow===window?(Number(data.attempts)||0):0;
      if(attempts>=3)throw fail(429,'EUNWOL_RETRY_LATER','본편을 여러 번 요청했어요. 잠시 뒤 내 기록에서 다시 시도해 주세요.');
      tx.update(ref,{attemptId,attemptAtMs:t,attemptWindow:window,attempts:attempts+1});
      return {seed:data.report,revision:privacy.revision};
    });
    if(claim.view)return claim.view;
    try{
      const result=await generation.write(claim.seed,{env,fetchImpl:consent.guardProvider(db,uid,claim.revision,fetchImpl)});
      return await db.runTransaction(async tx=>{
        const {ref,data,user}=await entitled(db,uid,id,{tx,now:now(),adminAccess});
        if(data.attemptId!==attemptId)return view(data,id,now());
        const privacy=consent.status((await tx.get(user)).data());
        if(privacy.state!=='granted'||privacy.revision!==claim.revision){
          throw fail(403,consent.REQUIRED.error,'개인정보 국외 이전 동의를 다시 확인해 주세요.');
        }
        tx.set(ref,{...data,report:result.report,generation:result.generation,attemptId:null});
        return view({...data,report:result.report},id,now());
      });
    }catch(error){
      await db.runTransaction(async tx=>{
        const latest=(await tx.get(current.ref)).data();
        if(latest?.attemptId===attemptId)tx.update(current.ref,{attemptId:null});
      }).catch(()=>{});
      if([403,404,410].includes(error.status))throw error;
      console.warn('[eunwol-report] generation failed', safeLogCode(error));
      throw fail(502,'EUNWOL_GENERATION_FAILED','본편을 완성하지 못했어요. 내 기록에서 추가 결제 없이 다시 만들 수 있어요.');
    }
  }

  async function run(db,uid,payload,now=Date.now(),adminAccess=false){
    if(payload.operation==='generate')return generate(db,uid,payload.id,{adminAccess});
    const result=await account.run(config,db,uid,payload,now,adminAccess);
    if(result.state!=='ready'||result.report)return result;
    const {data}=await entitled(db,uid,result.id,{now,adminAccess});
    return view(data,result.id,now);
  }
  return {run,generate};
};
