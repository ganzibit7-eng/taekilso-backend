'use strict';

const {randomUUID}=require('node:crypto');
const consent=require('./ai-transfer-consent');
const {assertMemberAllowed}=require('./member-access');
const {build}=require('./consultation-calculation');
const {buildContext}=require('./newyear-context');
const {buildDecisionGuide}=require('./newyear-decision-guide');
const {create}=require('./consultation-provider');

const MONTHLY_CAP=1000;
const LEASE=65000;
const GROUPS=['연애·결혼','수입·자산','직업·사업','가족·건강관리'];
const TOOL='write_one_month';
const fields=['title','reading','action'];

function selectMonth(profile,topic,now){
  if(!GROUPS.includes(topic))return null;
  const bundle=build({sajuProfile:profile},new Date(now),true);
  if(!bundle.periods.length)return null;
  const context=buildContext(bundle);
  const pillars=Object.fromEntries(Object.entries(context.natal.commonPillars).map(([slot,p])=>[slot,p.ganZhi]));
  const guide=buildDecisionGuide({year:2027,pillars,months:context.months});
  const window=guide?.areas.find(area=>area.title===topic)?.windows[0];
  if(!window)return null;
  const month=context.months.find(m=>m.month===window.month);
  const term=month.segments.find(s=>s.from.startsWith(window.from));
  return {
    year:2027,topic,month:month.month,pillars,
    period:{from:term.from,untilExclusive:term.untilExclusive,yearGanZhi:term.yearGanZhi,monthGanZhi:term.monthGanZhi},
    evidence:window.basis,theme:window.theme,stemRelation:term.comparison.tenGodKorean
  };
}

async function generateReading(seed,{env=process.env,fetchImpl=fetch,observe=()=>{}}={}){
  const provider=create({env,fetchImpl,allowFallback:false});
  if(!provider.enabled)throw new Error('TRIAL_PROVIDER_UNAVAILABLE');
  const guidance=require('./reading-guidance').guidance('trial',seed.topic);
  const payload={
    system:'택일소 상담사 연우의 2027년 한 달 체험이다. 서버에서 선정한 달만 풀이하라. 선정된 달은 주제와 관련된 구간이지 길흉 순위가 아니다. 선정 근거는 evidence, 월간과 일간의 관계는 stemRelation이다. 둘이 다르면 구분하라. action에는 오늘 바로 꺼낼 말이나 행동 하나를 써라. 날짜·주차는 쓰지 말고 원국에서 확인된 일주와 해당 절기 월운의 간지 또는 제공된 십성을 연결하고, 용어를 쉬운 말로 설명하라. 원국의 작용에 따라 달라지는 상황 하나를 그려라. 직업·가족·경험을 지어내지 마라. 원국이나 제공값에 없는 간지, 합충, 대운, 용신을 만들지 마라. 특정 사건, 재무 성과, 질병, 확률이나 길일을 단정하지 마라. 의료 진단과 투자 매매 지시는 피하라. 제목에 월을 반복하지 마라. 한국어 제목 10~28자, 해석 220~340자, 오늘 해볼 수 있는 행동 50~100자. 마크다운 없이 작성하라.'+'\n'+guidance,
    messages:[{role:'user',content:JSON.stringify(seed)}],
    max_tokens:600,
    tools:[{name:TOOL,description:'계산에서 선택한 달의 개인별 풀이',input_schema:{type:'object',properties:Object.fromEntries(fields.map(field=>[field,{type:'string'}])),required:fields,additionalProperties:false}}],
    tool_choice:{type:'tool',name:TOOL}
  };
  try{
    const response=await provider.fetch('https://api.anthropic.com/v1/messages',{
      method:'POST',headers:{},body:JSON.stringify(payload)
    });
    const data=await response.json();
    const tools=data.content?.filter(block=>block.type==='tool_use');
    if(data.stop_reason!=='tool_use'||tools?.length!==1||tools[0].name!==TOOL)throw new Error('TRIAL_INVALID_RESULT');
    const result=tools[0].input;
    if(!result||Object.keys(result).length!==fields.length||!fields.every(k=>typeof result[k]==='string'&&result[k].trim().length>=4&&result[k].length<=400)||result.reading.length<140||require('./reading-evidence').trialInvalid(seed,result))throw new Error('TRIAL_INVALID_RESULT');
    return {title:result.title.trim(),reading:result.reading.trim(),action:result.action.trim()};
  }finally{
    const metrics=provider.summarize();
    try{observe({outcome:metrics.usage_known?'reported':'unknown',usage:metrics.usage,usd:metrics.estimated_usd??null,latencyMs:metrics.latency_ms});}catch(_){}
  }
}

function createTrial({db,authenticate,now=Date.now,generate=generateReading,observe=event=>console.info('[newyear-trial]',JSON.stringify(event))}){
  return async (req,res)=>{
    res.setHeader('Cache-Control','private, no-store');
    try{
      const identity=await authenticate(req);
      if(!identity?.uid)return res.status(401).json({error:'UNAUTHORIZED',message:'로그인하고 한 달 체험을 시작해 주세요.'});
      await assertMemberAllowed(db,identity,now());
      const user=db.collection('users').doc(identity.uid);
      const account=await user.get();
      if(!account.exists)return res.status(401).json({error:'UNAUTHORIZED',message:'계정을 확인해 주세요.'});
      const ref=user.collection('newyearTrials').doc('2027');
      const visible=value=>{
        if(value?.status==='ready')return {status:'ready',result:value.result};
        if(value?.status==='pending'&&now()-value.startedAt<LEASE)return {status:'pending'};
        return {status:'available'};
      };
      const {operation,profile,topic}=req.body;
      if(operation==='status')return res.status(200).json(visible((await ref.get()).data()));
      if(operation!=='generate')return res.status(400).json({error:'INVALID_OPERATION'});
      const existing=visible((await ref.get()).data());
      if(existing.status!=='available')return res.status(200).json(existing);
      const agreement=consent.status(account.data());
      if(agreement.state!=='granted')return res.status(403).json(consent.REQUIRED);
      let seed;
      try{seed=selectMonth(profile,topic,now());}catch(_){}
      if(!seed)return res.status(400).json({error:'TRIAL_PROFILE_REQUIRED',message:'생년월일과 보고 싶은 주제를 확인해 주세요.'});
      const month=new Date(now()+9*3600000).toISOString().slice(0,7);
      const quota=db.collection('newyearTrialCampaigns').doc('2027-'+month);
      const attempt=randomUUID();
      const claim=await db.runTransaction(async tx=>{
        const current=visible((await tx.get(ref)).data());
        if(current.status!=='available')return current;
        const counter=(await tx.get(quota)).data()?.attempts??0;
        if(counter>=MONTHLY_CAP)return {status:'monthly-limit'};
        tx.set(quota,{attempts:counter+1});
        tx.set(ref,{status:'pending',startedAt:now(),attempt});
        return {status:'claimed'};
      });
      if(claim.status!=='claimed')return res.status(200).json(claim);
      try{
        const guarded=consent.guardProvider(db,identity.uid,agreement.revision,fetch);
        const reading=await generate(seed,{fetchImpl:guarded,observe});
        const result={...reading,year:seed.year,month:seed.month,topic:seed.topic,period:seed.period,pillars:seed.pillars,evidence:seed.evidence};
        const saved=await db.runTransaction(async tx=>{
          const current=(await tx.get(ref)).data();
          if(current?.attempt!==attempt)return visible(current);
          tx.set(ref,{status:'ready',result,createdAt:now()});
          return {status:'ready',result};
        });
        return res.status(200).json(saved);
      }catch(error){
        // Keep the lease after a timeout to avoid overlapping provider calls.
        if(error.code===consent.REQUIRED.error)return res.status(403).json(consent.REQUIRED);
        return res.status(503).json({error:'TRIAL_TRY_AGAIN',message:'풀이를 가져오지 못했어요. 1분 정도 후에 작성 상태를 다시 확인해 주세요.'});
      }
    }catch(error){
      return res.status(error.status||503).json({error:error.code||'TRIAL_UNAVAILABLE',message:error.status?error.message:'한 달 체험을 확인하지 못했어요. 잠시 후 다시 시도해 주세요.'});
    }
  };
}

module.exports={createTrial,generateReading,selectMonth};
