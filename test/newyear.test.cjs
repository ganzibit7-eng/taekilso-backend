const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),{createRequire}=require('node:module');
const {calculate}=require('../lib/newyear-calculation'),{isNewyearRequest,hasPass}=require('../lib/newyear-access'),{createService,reportId,validReport}=require('../lib/newyear-report');
const {NOTICE_VERSION}=require('../lib/ai-transfer-consent');
const activeConsent={version:NOTICE_VERSION,state:'granted',revision:1,changedAtMs:1};
const profile={name:'검증용',y:1990,m:1,d:1,calType:'solar',hourValue:'unknown',gender:'unknown'};
function memory(initial={}){
 const rows=new Map(Object.entries(initial)),events=[];let queue=Promise.resolve();
 function put(key,value,merge){const old=rows.get(key)||{},next=merge?{...old}:{};for(const [k,v]of Object.entries(value))next[k]=v&&typeof v==='object'&&'__increment'in v?(Number(old[k])||0)+v.__increment:v;rows.set(key,next);}
 function ref(key){return {key,async get(){return snap(key)},async set(v,o){put(key,v,o?.merge)},async delete(){rows.delete(key)},collection:name=>db.collection(key+'/'+name)};}
 function snap(key){return {exists:rows.has(key),data:()=>rows.get(key),id:key.split('/').at(-1),ref:ref(key)};}
 const db={collection(col){let filters=[],limit=Infinity;return {doc:id=>ref(col+'/'+id),where(k,op,v){assert.equal(op,'==');filters.push([k,v]);return this},limit(n){limit=n;return this},async get(){return {docs:[...rows.keys()].filter(k=>k.startsWith(col+'/')&&filters.every(([field,v])=>rows.get(k)[field]===v)).slice(0,limit).map(snap)}}}},runTransaction(fn){const run=queue.then(()=>fn({get:r=>r.get(),create(r,v){assert(!rows.has(r.key));put(r.key,v,false)},set(r,v,o){events.push(['set',r.key]);put(r.key,v,o?.merge)},update(r,v){events.push(['update',r.key]);put(r.key,v,true)}}));queue=run.catch(()=>{});return run}};return {db,rows,events};
}
function res(){return {headers:{},setHeader(k,v){this.headers[k]=v},status(code){this.code=code;return this},json(body){this.body=body;return this},end(){return this}}}
const longReading='현실 조건을 확인하고 선택 기준을 정리하세요. '.repeat(25);
const report={overview:'한 해의 흐름',foundation:'기본 성향',areas:Array.from({length:4},(_,i)=>({title:'분야'+i,reading:longReading,action:'실천'})),months:Array.from({length:12},(_,i)=>({month:i+1,theme:'이달',reading:longReading,action:'실천'})),opportunities:'기회',cautions:'주의',closing:'마무리'};
const premium={premium:true,premiumUntil:Date.now()+86400000,lastOrderId:'paid',lastVerificationMethod:'server-verified'};
const order={uid:'member',product:'taekilso_premium_30days',status:'paid',mul_no:'verified-transaction',pay_state:4};
test('ordinary money advice mentioning unavailable annual data does not become a purchase gate',async()=>{
 const f=chatFixture({premium:false,aiFreeUsed:0},'2027 신년 자료는 제공되지 않았습니다. 목표 저축액을 남은 개월 수로 나누어 비교하세요.'),r=res();
 await f.handler({method:'POST',headers:{authorization:'Bearer test'},body:{message:'매달 저축할 기준을 알려줘',sajuProfile:profile}},r);
 assert.equal(r.code,200);assert.equal(r.body.error,undefined);assert.equal(f.calls(),1);
});
test('unrequested annual generation is rejected as an answer error, never as a purchase request',async()=>{
 const f=chatFixture({premium:false,aiFreeUsed:0},'2027년 신년운세를 풀이합니다.'),r=res();
 await f.handler({method:'POST',headers:{authorization:'Bearer test'},body:{message:'저축 기준 알려줘',sajuProfile:profile}},r);
 assert.equal(r.code,502);assert.equal(r.body.error,'AI_SCOPE_VALIDATION_FAILED');assert.equal(f.rows.get('users/member').aiFreeUsed,0);
});
test('server calculation supplies 12 calendar months, KST solar-term boundaries and no invented unknown hour/cycle',()=>{const c=calculate(profile);assert.deepEqual(c.pillars,{year:'己巳',month:'丙子',day:'丙寅'});assert.equal(c.daewoon,null);assert.equal(c.annual.ganZhi,'丁未');assert.equal(c.annual.startsAt,'2027-02-04 10:46:18 KST');assert.equal(c.months.length,12);assert.equal(c.months[0].segments[0].yearGanZhi,'丙午');assert.equal(c.months[1].segments.at(-1).yearGanZhi,'丁未');assert.equal(c.months[0].segments[0].untilExclusive,'2027-01-05 23:09:58 KST');assert(c.limitations.some(x=>x.includes('대운')));});
test('known hour and gender produce cycles; impossible dates and times are rejected',()=>{assert(calculate({...profile,hourValue:'12',gender:'male'}).daewoon.cycles.length);for(const p of [{...profile,m:2,d:30},{...profile,hourValue:24},{...profile,y:1899}])assert.throws(()=>calculate(p));assert.equal(calculate({...profile,y:2023,m:2,d:1,calType:'lunar',isLeap:true}).profile.date,'2023-03-22');});
test('annual intent handles variants, follow-ups and scope without poisoning unrelated general questions',()=>{for(const q of ['２０２７ 신년운세','새 해 운세','내년에 직업은','이천이십칠년 운세','next year fortune'])assert(isNewyearRequest(q));assert(isNewyearRequest('그럼 몇 월이 좋아?',[{content:'2027 운세'}]));assert(!isNewyearRequest('내 성격 알려줘',[{content:'2027 운세'}]));assert(!isNewyearRequest('나는 1990년생이야'));assert(isNewyearRequest('이어서 봐줘',[],'newyear'));});
test('credits, expired premium and forged client-style premium do not grant access',async()=>{const f=memory({'paymentOrders/paid':order});assert.equal(await hasPass(f.db,'member',{aiQuestionCredits:100},false),false);assert.equal(await hasPass(f.db,'member',{...premium,premiumUntil:1},false),false);assert.equal(await hasPass(f.db,'other',premium,false),false);assert.equal(await hasPass(f.db,'member',premium,false),true);f.rows.set('paymentOrders/paid',{...order,lastPayState:8});assert.equal(await hasPass(f.db,'member',premium,false),false);});

test('real paid order with an earlier request/waiting notification unlocks without repurchase, but pending/cancelled/foreign orders never do',async()=>{const f=memory();for(const state of [undefined,1,10,4]){f.rows.set('paymentOrders/paid',{...order,lastPayState:state});assert.equal(await hasPass(f.db,'member',premium,false),true);}for(const state of [8,32,9,64,70,71,99]){f.rows.set('paymentOrders/paid',{...order,lastPayState:state});assert.equal(await hasPass(f.db,'member',premium,false),false);}for(const override of [{status:'pending',pay_state:1,lastPayState:1},{status:'pending',pay_state:10,lastPayState:10},{uid:'other',lastPayState:1},{mul_no:'',lastPayState:1}]){f.rows.set('paymentOrders/paid',{...order,...override});assert.equal(await hasPass(f.db,'member',premium,false),false);}});
function withChecks(options){const supplied=JSON.parse(JSON.parse(options.body).messages[0].content);return {...structuredClone(report),source_checks:structuredClone(supplied.source_checks_expected)};}
function serviceFixture(user=premium,provider){const f=memory({'users/member':{aiTransferConsent:activeConsent,...user},'paymentOrders/paid':order});let calls=0;const handler=createService({db:f.db,authenticate:async()=>({uid:'member',email:'member@example.com'}),isAdminEmail:()=>false,apiKey:'test',model:'test',fetchImpl:async(...args)=>{calls++;if(provider)return provider(...args);return {ok:true,json:async()=>({stop_reason:'tool_use',content:[{type:'tool_use',name:'write_newyear_report',input:withChecks(args[1])}]})}}});return {...f,handler,calls:()=>calls};}
test('free report generation is refused before provider or report writes',async()=>{const f=serviceFixture({premium:false,aiQuestionCredits:99}),r=res();await f.handler({body:{operation:'generate',profile,premium:true}},r);assert.equal(r.code,403);assert.equal(r.body.usageCharged,false);assert.equal(f.calls(),0);assert.equal(f.events.length,0);});
test('the verified Google administrator can access the annual report with checkout closed',async()=>{
 const {ADMIN_EMAIL}=require('../lib/admin-access'),f=memory({'users/member':{premium:false}});
 f.rows.set('newyearReports/'+reportId('member'),{status:'ready',report,adminGrant:true,
  profile:calculate(profile).profile,calculation:calculate(profile)});
 for(const [email_verified,signInProvider,access] of [[true,'google.com',true],[false,'google.com',false],[true,'custom',false]]){
  const handle=createService({db:f.db,authenticate:async()=>({uid:'member',email:ADMIN_EMAIL,email_verified,signInProvider})});
  const answer=res();await handle({body:{operation:'status'}},answer);
  assert.equal(answer.body.access,access);
  assert.equal(Boolean(answer.body.report),access);
 }
 assert.equal(f.events.length,0);
});
test('standalone annual orders unlock the annual report only and a refunded order hides the report',async()=>{
 const annual=require('../lib/newyear-purchase'),f=serviceFixture({premium:false,aiQuestionCredits:5}),orderId='TAK-NEWYEAR-TEST';
 const marker='users/member/'+annual.CONFIG.collection+'/'+annual.id;
 f.rows.set(marker,{ready:true,paidOrderId:orderId});
 f.rows.set('paymentOrders/'+orderId,{...order,product:annual.CONFIG.product,amount:annual.CONFIG.price,[annual.CONFIG.orderKey]:annual.id,entitlementGranted:true});
 const r=res();await f.handler({body:{operation:'generate',profile}},r);
 assert.equal(r.code,200);
 assert.equal(r.body.access,true);
 assert.equal(r.body.chatAccess,false);
 assert.equal(await hasPass(f.db,'member',f.rows.get('users/member'),false),false);
 const duplicate=res();await f.handler({body:{operation:'prepare-purchase',checkout:true}},duplicate);
 assert.deepEqual(duplicate.body,{state:'owned'});
 f.rows.get('paymentOrders/'+orderId).status='refunded';
 const result=res();await f.handler({body:{operation:'checkout-status',orderId}},result);
 assert.equal(result.body.status,'none');
 assert.equal(result.body.report,null);
 assert.equal(result.body.paymentState,'cancelled');
 assert.equal(f.calls(),1);
});
test('a registered annual coupon opens only the annual report, survives retries and locks the generated profile',async()=>{
 const annual=require('../lib/newyear-purchase'),f=serviceFixture({premium:false}),passId='10000000-0000-4000-8000-000000000001';
 const key='users/member/reportCouponPasses/'+passId,expiresAt=new Date(Date.now()+3600000);
 f.rows.set(key,{product:annual.CONFIG.product,state:'available',reportExpiresAt:expiresAt});
 async function request(body){const r=res();await f.handler({body},r);return r;}
 assert.equal((await request({operation:'status'})).body.access,false);
 assert.equal(f.rows.get(key).state,'available');
 assert.deepEqual((await request({operation:'coupon-open',passId})).body,{state:'owned'});
 assert.equal(f.calls(),0);
 const access=await request({operation:'status'});
 assert.equal(access.body.access,true);
 assert.equal(access.body.chatAccess,false);
 assert.equal(access.body.expiresAtMs,+expiresAt);
 const generated=await request({operation:'generate',profile});
 assert.equal(generated.body.status,'ready');
 assert.equal((await request({operation:'generate',profile})).body.status,'ready');
 assert.equal((await request({operation:'generate',profile:{...profile,d:2}})).code,409);
 assert.equal(f.calls(),1);
 const saved=f.rows.get('newyearReports/'+reportId('member'));
 assert.equal(saved.couponGrantId,passId);
 assert.equal(saved.purchaseOrderId,undefined);
 f.rows.set(key,{...f.rows.get(key),reportId:'other'});
 assert.equal((await request({operation:'status'})).body.report,null);
 assert.equal(f.events.some(([,key])=>key.startsWith('paymentOrders/')||key.startsWith('stats/')),false);
});
test('one report per account/year is cached, readable after expiry and locked to its profile',async()=>{const f=serviceFixture(),r=res();await f.handler({body:{operation:'generate',profile}},r);assert.equal(r.code,200);assert(validReport(r.body.report));const cached=res();await f.handler({body:{operation:'generate',profile}},cached);assert.equal(f.calls(),1);const mismatch=res();await f.handler({body:{operation:'generate',profile:{...profile,d:2}}},mismatch);assert.equal(mismatch.code,409);f.rows.set('users/member',{premium:false});const read=res();await f.handler({body:{operation:'status',uid:'someone-else'}},read);assert.equal(read.body.status,'ready');assert.equal(read.body.access,false);assert.equal(f.calls(),1);assert(f.rows.has('newyearReports/'+reportId('member')));});
test('new standalone annual report follows its purchase deadline and cannot leak through an old return link',async()=>{
 const annual=require('../lib/newyear-purchase'),{FIELD}=require('../lib/report-retention');
 const f=serviceFixture({premium:false}),orderId='TAK-ANNUAL-RETENTION',deadline=Date.now()+86400000;
 const orderKey='paymentOrders/'+orderId,bodyKey='newyearReports/'+reportId('member');
 const purchaseKey='users/member/'+annual.CONFIG.collection+'/'+annual.id;
 const purchased={...order,product:annual.CONFIG.product,amount:annual.CONFIG.price,
  [annual.CONFIG.orderKey]:annual.id,entitlementGranted:true,reportExpiresAtMs:deadline};
 f.rows.set(purchaseKey,{ready:true,orderId,paidOrderId:orderId,[FIELD]:new Date(deadline)});
 f.rows.set(orderKey,purchased);
 const generated=res();
 await f.handler({body:{operation:'generate',profile}},generated);
 assert.equal(generated.code,200);
 assert.equal(generated.body.expiresAtMs,deadline);
 assert.equal(f.rows.get(bodyKey).purchaseOrderId,orderId);
 assert.equal(+f.rows.get(bodyKey)[FIELD],deadline);
 const expired=Date.now()-1;
 f.rows.set(orderKey,{...purchased,reportExpiresAtMs:expired});
 f.rows.set(purchaseKey,{...f.rows.get(purchaseKey),[FIELD]:new Date(expired)});
 f.rows.set(bodyKey,{...f.rows.get(bodyKey),[FIELD]:new Date(expired)});
 const result=res();await f.handler({body:{operation:'checkout-status',orderId}},result);
 assert.equal(result.body.access,false);
 assert.equal(result.body.report,null);
 assert.equal(result.body.paymentState,'expired');
 f.rows.set('siteSettings/checkout',{enabled:true});
 const available=res();await f.handler({body:{operation:'prepare-purchase'}},available);
 assert.equal(available.body.state,'available');
 assert.equal(f.calls(),1);
});
test('invalid/truncated generation fails without spending chat credits',async()=>{const f=serviceFixture(premium,async()=>({ok:true,json:async()=>({stop_reason:'max_tokens',content:[]})})),r=res();await f.handler({body:{operation:'generate',profile}},r);assert.equal(r.code,503);assert.equal(f.rows.get('newyearReports/'+reportId('member')).status,'failed');assert.equal(f.rows.get('users/member').aiFreeUsed,undefined);});
test('concurrent report generation claims a single provider request',async()=>{let unlock,started;const signal=new Promise(r=>started=r),wait=new Promise(r=>unlock=r);const f=serviceFixture(premium,async(...args)=>{started();await wait;return {ok:true,json:async()=>({stop_reason:'tool_use',content:[{type:'tool_use',name:'write_newyear_report',input:withChecks(args[1])}]})}});const first=res(),running=f.handler({body:{operation:'generate',profile}},first);await signal;const second=res();await f.handler({body:{operation:'generate',profile}},second);assert.equal(second.code,202);unlock();await running;assert.equal(first.code,200);assert.equal(f.calls(),1);});

test('abandoned generation is reported as retryable failure instead of an infinite pending screen without mutating records',async()=>{const f=serviceFixture();f.rows.set('newyearReports/'+reportId('member'),{status:'pending',startedAt:Date.now()-181000,attempt:'old'});const r=res();await f.handler({body:{operation:'status'}},r);assert.equal(r.body.status,'failed');assert.equal(f.calls(),0);assert.equal(f.events.length,0);assert.equal(f.rows.get('newyearReports/'+reportId('member')).status,'pending');});

test('annual stored calculation uses the same ambiguous candidate policy as the actual model payload',async()=>{
 const f=serviceFixture(),r=res();await f.handler({body:{operation:'generate',profile:{...profile,y:2027,m:2,d:4}}},r);assert.equal(r.code,200);assert.equal(r.body.calculation.candidateCount,2);assert(!r.body.calculation.pillars.year);assert(!r.body.calculation.pillars.month);assert.equal(r.body.calculation.daewoon,null);assert.equal(r.body.calculation.calculation.version,require('../lib/consultation-calculation').VERSION);assert(!r.body.report.foundation.includes('연주 정미'));
});
function chatFixture(user,reply='일반 상담 답변',identity={uid:'member',email:'member@example.com'},provider,now){
 const f=memory({'users/member':{aiTransferConsent:activeConsent,...user},'paymentOrders/paid':order});let calls=0,kakaoCalls=0,body;
 const admin={apps:[{}],firestore:()=>f.db,auth:()=>({verifyIdToken:async(token,revoked)=>{assert.equal(revoked,true);if(identity instanceof Error)throw identity;return identity;}})};
 admin.firestore.FieldValue={increment:n=>({__increment:n}),serverTimestamp:()=>0};
 const filename=path.resolve(__dirname,'../api/ai-chat.js'),realRequire=createRequire(filename),context={module:{exports:{}},exports:{},require:name=>name==='firebase-admin'?admin:realRequire(name),process:{env:{ANTHROPIC_API_KEY:'test'}},console:{log(){},warn(){},error(){}},setTimeout,clearTimeout,AbortController,fetch:async(url,opts)=>{if(String(url).startsWith('https://kapi.kakao.com/')){kakaoCalls++;return {ok:true,json:async()=>({id:42})};}calls++;body=JSON.parse(opts.body);if(provider)return provider(body);const structured={status:'answer',headline:reply,blocks:[{kind:'practical_suggestion',title:'실천',text:'현실 조건을 확인해 보세요.',person_id:null,candidate_ids:[],assessment_ids:[],context_ids:[],evidence:[]}],options:[],actions:[],follow_up_question:null,data_limitations:[]};return {ok:true,json:async()=>body.tools?({model:body.model,stop_reason:'tool_use',content:[{type:'tool_use',name:'write_consultation',input:structured}]}):({stop_reason:'end_turn',content:[{type:'text',text:reply}]})}}};
 if(now)context.Date=class extends Date {constructor(...args){super(...(args.length?args:[now()]));}static now(){return now();}};
 vm.runInNewContext(fs.readFileSync(filename,'utf8'),context,{filename});return {...f,handler:context.module.exports,calls:()=>calls,providerBody:()=>body,kakaoCalls:()=>kakaoCalls};
}

const quotaRequest=()=>({method:'POST',headers:{authorization:'Bearer account'},body:{message:'이직할 때 현실적인 선택 기준을 알려줘',sajuProfile:profile}});

test('featured advisor chat requires its own purchased report and never consumes general questions',async()=>{
 const {reports}=require('../lib/seohwa-report');
 const balances={aiFreeUsed:0,aiQuestionCredits:7};
 for(const consultantId of reports.keys()){
  const f=chatFixture({...premium,...balances}), original=f.rows.get('users/member');
  const req=quotaRequest();req.body.consultantId=consultantId;
  const blocked=res();await f.handler(req,blocked);
  assert.equal(blocked.code,403);
  assert.equal(blocked.body.error,'FEATURED_REPORT_PURCHASE_REQUIRED');
  assert.equal(blocked.body.usageCharged,false);
  assert.equal(f.events.length,0);assert.equal(f.calls(),0);
  const legacy=consultantId==='seohwa', service=reports.get(consultantId);
  const orderKey=legacy?'seohwaReportId':'featuredReportId', id='a'.repeat(64);
  req.body[orderKey]=id;
  const invalid=res();await f.handler(req,invalid);
  assert.equal(invalid.code,403);assert.equal(f.calls(),0);

  const seed=service.calculate(service.validate({profile,choice:0}));
  const reportKey='users/member/'+service.CONFIG.collection+'/'+id;
  const paidKey='paymentOrders/verified-report';
  f.rows.set(reportKey,{ready:true,paidOrderId:'verified-report',questionsUsed:2,report:{...seed,body:[]}});
  f.rows.set(paidKey,{uid:'someone-else',product:service.CONFIG.product,amount:5900,[orderKey]:id,
    entitlementGranted:true,status:'paid',mul_no:'verified-transaction',pay_state:4});
  const foreign=res();await f.handler(req,foreign);
  assert.equal(foreign.code,403);assert.equal(f.calls(),0);
  f.rows.get(paidKey).uid='member';
  const allowed=res();await f.handler(req,allowed);
  assert.equal(allowed.code,200);
  assert.equal(allowed.body[legacy?'seohwaQuestionsLeft':'featuredReportQuestionsLeft'],0);
  assert.equal(f.rows.get(reportKey).questionsUsed,3);
  const spent=res();await f.handler(req,spent);
  assert.equal(spent.code,403);assert.equal(f.calls(),1);
  assert.equal(f.rows.get('users/member').aiFreeUsed,original.aiFreeUsed);
  assert.equal(f.rows.get('users/member').aiQuestionCredits,original.aiQuestionCredits);
 }
 const general=chatFixture({premium:false,aiFreeUsed:0});
 const req=quotaRequest();req.body.consultantId='daon';
 const allowed=res();await general.handler(req,allowed);
 assert.equal(allowed.code,200);assert.equal(general.rows.get('users/member').aiFreeUsed,1);
});

test('unsupported personal calculations do not consume free or purchased questions or invoke Claude',async()=>{
 for(const user of [{premium:false,aiFreeUsed:0},{premium:false,aiFreeUsed:3,aiQuestionCredits:7}]){const f=chatFixture(user),r=res();const req=quotaRequest();req.body.message='내 용신을 계산해서 알려줘';await f.handler(req,r);assert.equal(r.code,200);assert.equal(r.body.usageCharged,false);assert.equal(r.body.stopReason,'server_capability');assert.equal(f.calls(),0);assert.deepEqual(f.rows.get('users/member'),{aiTransferConsent:activeConsent,...user});assert.equal(f.events.length,0);}
});

test('banned and deleted-account cooldown identities are denied before chat or annual generation',async()=>{
 const hash=s=>require('node:crypto').createHash('sha256').update(s).digest('hex');
 for(const kind of ['ban','cooldown']){const f=chatFixture({premium:false,aiFreeUsed:0}),annual=serviceFixture();for(const fixture of [f,annual]){fixture.rows.delete('users/member');if(kind==='ban'){fixture.rows.set('memberBanKeys/'+hash('uid:member'),{banId:'b'});fixture.rows.set('memberBans/b',{active:true});}else fixture.rows.set('memberRejoinKeys/'+hash('uid:member'),{untilMs:Date.now()+86400000});}
  const r=res();await f.handler(quotaRequest(),r);assert.equal(r.code,403);assert.equal(f.calls(),0);assert.equal(f.events.length,0);
  await assert.rejects(annual.handler({body:{operation:'generate',profile}},res()),e=>e.status===403);assert.equal(annual.calls(),0);assert.equal(annual.events.length,0);
 }
});

test('failed paid-credit response restores its specific lot unless the order was refunded during generation',async()=>{
 for(const refunded of [false,true]){let f;f=chatFixture({premium:false,aiFreeUsed:3,aiQuestionCredits:1,creditLots:[{orderId:'credit-order',remaining:1}]},'',undefined,async()=>{if(refunded)f.rows.set('paymentOrders/credit-order',{status:'cancelled',lastPayState:32});return {ok:true,json:async()=>({stop_reason:'max_tokens',content:[]})};});f.rows.set('paymentOrders/credit-order',{status:'paid',uid:'member',product:'questions_10',mul_no:'transaction',pay_state:4});const r=res();await f.handler(quotaRequest(),r);assert.equal(r.code,502);assert.equal(f.rows.get('users/member').aiQuestionCredits,refunded?0:1);assert.equal(f.rows.get('users/member').creditLots.reduce((sum,lot)=>sum+lot.remaining,0),refunded?0:1);}
});

test('annual generation stores only minimal diagnostics and distinguishes unknown usage from zero cost',async()=>{
 const {safeMetrics}=require('../lib/newyear-report');const s=safeMetrics({usage:{input_tokens:123,output_tokens:456},usage_known:false,estimated_usd:null,provider_calls:1,raw_prompt:'private',rejected_preview:'private'},'failed','AI_TIMEOUT',15);assert.equal(s.usageKnown,false);assert.equal(s.estimatedUsd,null);assert(!JSON.stringify(s).includes('private'));
 const f=serviceFixture(premium,async()=>{throw Object.assign(new Error('private upstream'),{name:'TimeoutError'});}),r=res();await f.handler({body:{operation:'generate',profile}},r);const saved=f.rows.get('newyearReports/'+reportId('member'));assert.equal(saved.generationMetrics.errorCode,'AI_TIMEOUT');assert.equal(saved.generationMetrics.estimatedUsd,null);assert.equal(saved.attemptCount,1);assert.equal(saved.generationMetrics.providerCalls,1);assert(!('generationMetrics'in r.body));assert(!JSON.stringify(saved).includes('private upstream'));
});

test('real answers record first-answer and free-exhaustion milestones once; failures never record them',async()=>{
 const f=chatFixture({premium:false,aiFreeUsed:2}),r=res();await f.handler(quotaRequest(),r);assert.equal(r.code,200);assert(f.rows.get('users/member').analyticsMilestones.firstAiAnswers);assert(f.rows.get('users/member').analyticsMilestones.freeLimitExhausted);
 const day=[...f.rows.keys()].find(k=>k.startsWith('dailyFunnel/'));assert.equal(f.rows.get(day).firstAiAnswers,1);assert.equal(f.rows.get(day).freeLimitExhausted,1);await f.handler(quotaRequest(),res());assert.equal(f.rows.get(day).freeLimitExhausted,1);
 const failed=chatFixture({premium:false,aiFreeUsed:2},'',undefined,async()=>({ok:true,json:async()=>({stop_reason:'max_tokens',content:[]})}));await failed.handler(quotaRequest(),res());assert(!failed.rows.get('users/member').analyticsMilestones);
});
const quotaTime=Date.parse('2026-11-11T12:00:00Z'),quotaPremium={...premium,premiumUntil:quotaTime+86400000,aiFreeUsed:1,aiQuestionCredits:5};
test('premium admits only the tenth concurrent question and preserves free/paid-credit balances',async()=>{
 const f=chatFixture(quotaPremium,undefined,undefined,undefined,()=>quotaTime),key='aiDailyUsage/member_2026-11-11';
 f.rows.set(key,{count:9});const responses=[res(),res(),res()];
 await Promise.all(responses.map(r=>f.handler(quotaRequest(),r)));
 assert.equal(f.calls(),1);assert.equal(f.rows.get(key).count,10);
 const success=responses.filter(r=>r.code===200);assert.equal(success.length,1);assert.equal(success[0].body.premiumDailyUsed,10);assert.equal(success[0].body.premiumDailyLimit,10);
 const blocked=responses.filter(r=>r.body.error==='DAILY_LIMIT_REACHED');assert.equal(blocked.length,2);blocked.forEach(r=>{assert.equal(r.code,403);assert.equal(r.body.premiumDailyLimit,10);});
 assert.equal(f.rows.get('users/member').aiFreeUsed,1);assert.equal(f.rows.get('users/member').aiQuestionCredits,5);
});
test('existing usage at or above ten is retained and refused without another provider call',async()=>{
 for(const count of [10,11,15]){const f=chatFixture(quotaPremium,undefined,undefined,undefined,()=>quotaTime),key='aiDailyUsage/member_2026-11-11',r=res();f.rows.set(key,{count});await f.handler(quotaRequest(),r);assert.equal(r.body.error,'DAILY_LIMIT_REACHED');assert.equal(f.calls(),0);assert.equal(f.rows.get(key).count,count);}
});
test('premium quota starts a new bucket exactly at Korean midnight',async()=>{
 let now=Date.parse('2026-11-11T14:59:59Z');const f=chatFixture(quotaPremium,undefined,undefined,undefined,()=>now);f.rows.set('aiDailyUsage/member_2026-11-11',{count:10});
 const before=res();await f.handler(quotaRequest(),before);assert.equal(before.body.error,'DAILY_LIMIT_REACHED');assert.equal(f.calls(),0);
 now=Date.parse('2026-11-11T15:00:00Z');const after=res();await f.handler(quotaRequest(),after);assert.equal(after.code,200);assert.equal(after.body.premiumDailyUsed,1);assert.equal(after.body.premiumDailyLimit,10);assert.equal(f.rows.get('aiDailyUsage/member_2026-11-11').count,10);assert.equal(f.rows.get('aiDailyUsage/member_2026-11-12').count,1);
});
test('failed tenth premium answer restores its slot and does not deduct purchased credits',async()=>{
 const f=chatFixture(quotaPremium,'',{uid:'member',email:'member@example.com'},async()=>({ok:true,json:async()=>({stop_reason:'max_tokens',content:[]})}),()=>quotaTime),key='aiDailyUsage/member_2026-11-11',r=res();f.rows.set(key,{count:9});await f.handler(quotaRequest(),r);assert.equal(r.code,502);assert.equal(f.rows.get(key).count,9);assert.equal(f.rows.get('users/member').aiQuestionCredits,5);
});
const {DAY,grantPatch}=require('../lib/payment-entitlements');
const limitedPass={...quotaPremium,...grantPatch({},'paid','taekilso_premium_30days',quotaTime,2)};
test('new premium admits the last total slot once across concurrent requests and Korean dates',async()=>{
 let now=quotaTime;
 const f=chatFixture(limitedPass,undefined,undefined,undefined,()=>now);
 f.rows.set('paymentOrders/paid',{...order,planVersion:2,premiumQuestionsUsed:29});
 const responses=[res(),res(),res()];
 await Promise.all(responses.map(r=>f.handler(quotaRequest(),r)));
 assert.equal(f.calls(),1);
 assert.equal(responses.find(r=>r.code===200).body.premiumTotalUsed,30);
 assert.equal(responses.filter(r=>r.body.error==='PREMIUM_TOTAL_LIMIT_REACHED').length,2);
 now+=DAY;
 const next=res();
 await f.handler(quotaRequest(),next);
 assert.equal(next.body.error,'PREMIUM_TOTAL_LIMIT_REACHED');
 assert.equal(f.calls(),1);
 assert.equal(f.rows.get('paymentOrders/paid').premiumQuestionsUsed,30);
 assert.equal(f.rows.get('users/member').aiFreeUsed,1);
 assert.equal(f.rows.get('users/member').aiQuestionCredits,5);
});
test('new premium daily cap applies and failed responses restore both counters',async()=>{
 const f=chatFixture(limitedPass,'',undefined,async()=>({ok:true,json:async()=>({stop_reason:'max_tokens',content:[]})}),()=>quotaTime);
 const daily='aiDailyUsage/member_2026-11-11';
 f.rows.set('paymentOrders/paid',{...order,planVersion:2,premiumQuestionsUsed:29});
 f.rows.set(daily,{count:10});
 const blocked=res();
 await f.handler(quotaRequest(),blocked);
 assert.equal(blocked.body.error,'DAILY_LIMIT_REACHED');
 assert.equal(f.calls(),0);
 f.rows.set(daily,{count:9});
 const failed=res();
 await f.handler(quotaRequest(),failed);
 assert.equal(failed.code,502);
 assert.equal(f.rows.get(daily).count,9);
 assert.equal(f.rows.get('paymentOrders/paid').premiumQuestionsUsed,29);
});
test('an existing premium period stays uncapped until the queued purchase starts',async()=>{
 let now=quotaTime;
 const member={...quotaPremium,...grantPatch(quotaPremium,'next','taekilso_premium_30days',now,2)};
 const f=chatFixture(member,undefined,undefined,undefined,()=>now);
 f.rows.set('paymentOrders/next',{...order,planVersion:2});
 const legacy=res();
 await f.handler(quotaRequest(),legacy);
 assert.equal(legacy.code,200);
 assert.equal(legacy.body.premiumTotalLimit,undefined);
 assert.equal(f.rows.get('paymentOrders/next').premiumQuestionsUsed,undefined);
 now+=DAY;
 const current=res();
 await f.handler(quotaRequest(),current);
 assert.equal(current.body.premiumTotalUsed,1);
 assert.equal(current.body.premiumTotalLimit,30);
});
test('administrator daily allowance remains one hundred despite the premium policy change',async()=>{
 const f=chatFixture(quotaPremium,undefined,{uid:'member',email:'green092432@gmail.com',email_verified:true},undefined,()=>quotaTime),key='aiDailyUsage/member_2026-11-11';f.rows.set(key,{count:99});const last=res();await f.handler(quotaRequest(),last);assert.equal(last.code,200);assert.equal(last.body.premiumDailyLimit,100);const denied=res();await f.handler(quotaRequest(),denied);assert.equal(denied.body.error,'DAILY_LIMIT_REACHED');assert.equal(denied.body.premiumDailyLimit,100);assert.equal(f.calls(),1);
});
test('actual chat handler refuses annual questions before usage and ignores forged uid/paid flags',async()=>{const f=chatFixture({premium:false,aiFreeUsed:0,aiQuestionCredits:50}),r=res();await f.handler({method:'POST',headers:{authorization:'Bearer test'},body:{uid:'owner',premium:true,message:'2027년 월별 운세를 봐줘',sajuProfile:profile}},r);assert.equal(r.code,403);assert.equal(r.body.error,'NEWYEAR_PASS_REQUIRED');assert.equal(f.calls(),0);assert.equal(f.events.length,0);assert.equal(f.rows.get('users/member').aiFreeUsed,0);});
test('paid chat receives server-derived annual/month data despite missing hour and gender',async()=>{const f=chatFixture(premium,'제공된 계산값 범위에서 2027년 흐름을 설명해요.'),r=res();await f.handler({method:'POST',headers:{authorization:'Bearer test'},body:{message:'2027년 운세',sajuProfile:profile}},r);assert.equal(r.code,200);assert.equal(f.calls(),1);assert(f.providerBody().system.includes('2027-02-04 10:46:18 KST'));assert(f.providerBody().system.includes('대운이 누락되어도 전체 상담을 거절하지 말고'));});

 test('follow-up sends the calculated year without the stored report',async()=>{const f=chatFixture(premium,'2027년의 흐름을 이어 설명해요.');f.rows.set('newyearReports/'+reportId('member'),{status:'ready',profileHash:calculate(profile).profileHash,report:{overview:'OWN_REPORT_MARKER'},calculation:calculate(profile)});let r=res();await f.handler({method:'POST',headers:{authorization:'Bearer test'},body:{message:'더 자세히 알려줘',consultationScope:'newyear',sajuProfile:profile}},r);assert.equal(r.code,200);assert(!f.providerBody().system.includes('OWN_REPORT_MARKER'));r=res();await f.handler({method:'POST',headers:{authorization:'Bearer test'},body:{message:'2027년 운세',sajuProfile:{...profile,d:2}}},r);assert.equal(r.code,200);assert(!f.providerBody().system.includes('OWN_REPORT_MARKER'));});

test('report presentation opens with the reading and keeps calendar boundaries in the calculation',()=>{const {presentReport}=require('../lib/newyear-report');const raw={overview:'입춘 전 1월 초까지는 지난 운입니다. 劫财 운을 살펴요.',months:[{month:1,theme:'正财'}]};const result=presentReport(raw);assert.equal(result.overview,'겁재 운을 살펴요.');assert.equal(calculate(profile).annual.startsAt,'2027-02-04 10:46:18 KST');assert(!result.overview.includes('1월 초'));assert(result.overview.includes('겁재'));assert.equal(result.months[0].theme,'정재');assert(raw.overview.includes('1월 초'));});

test('anonymous Firebase sessions cannot call AI or create free usage even with forged client fields',async()=>{const f=chatFixture({premium:false,aiFreeUsed:0},'일반 답변',{uid:'anonymous-user',firebase:{sign_in_provider:'anonymous'}}),r=res();await f.handler({method:'POST',headers:{authorization:'Bearer anonymous'},body:{uid:'member',message:'제 성향을 알려줘',sajuProfile:profile}},r);assert.equal(r.code,401);assert.equal(f.calls(),0);assert.equal(f.events.length,0);});
test('concurrent requests on one UID cannot exceed its last lifetime free question',async()=>{const f=chatFixture({premium:false,aiFreeUsed:2,aiQuestionCredits:0}),responses=[res(),res(),res()];await Promise.all(responses.map(r=>f.handler({method:'POST',headers:{authorization:'Bearer account'},body:{message:'제 성향을 알려줘',sajuProfile:profile}},r)));assert.equal(f.calls(),1);assert.equal(responses.filter(r=>r.code===200).length,1);assert.equal(responses.filter(r=>r.body.error==='FREE_LIMIT_REACHED').length,2);assert.equal(f.rows.get('users/member').aiFreeUsed,3);});

test('revoked sign-in token is rejected without silently falling back to a different account',async()=>{const f=chatFixture({premium:false,aiFreeUsed:0},'답변',new Error('revoked-token')),r=res();await f.handler({method:'POST',headers:{authorization:'Bearer revoked','x-kakao-access-token':'another-account'},body:{message:'성향을 알려줘'}},r);assert.equal(r.code,401);assert.equal(f.calls(),0);assert.equal(f.events.length,0);});

test('existing verified Kakao-only authentication remains available when no Firebase bearer is supplied',async()=>{const f=chatFixture({premium:false,aiFreeUsed:0});f.rows.set('users/kakao_42',{premium:false,aiFreeUsed:0});const r=res();await f.handler({method:'POST',headers:{'x-kakao-access-token':'verified-kakao'},body:{action:'newyear-report',operation:'status'}},r);assert.equal(r.code,200);assert.equal(r.body.access,false);assert.equal(f.kakaoCalls(),1);assert.equal(f.calls(),0);});

test('verified administrator comparison uses actual provider metrics and still reserves ordinary admin usage',async()=>{const f=chatFixture({premium:false,aiFreeUsed:2},'새 상담',{uid:'member',email:'green092432@gmail.com',email_verified:true}),r=res();await f.handler({method:'POST',headers:{authorization:'Bearer verified'},body:{message:'이직 기준',sajuProfile:profile,qualityDiagnostics:true}},r);assert.equal(r.code,200);assert.equal(r.body.qualityDiagnostics.variant,'grounded');assert.equal(f.calls(),1);assert.equal(r.body.premiumDailyUsed,1);assert.equal(f.rows.get('users/member').aiFreeUsed,2);});

test('rejected structured output rolls back reserved usage and cannot become a charged apology',async()=>{const f=chatFixture({premium:false,aiFreeUsed:2},'',{uid:'member',email:'green092432@gmail.com',email_verified:true},async()=>({ok:true,json:async()=>({stop_reason:'max_tokens',content:[]})})),r=res();await f.handler({method:'POST',headers:{authorization:'Bearer verified'},body:{message:'이직 기준',sajuProfile:profile}},r);assert.equal(r.code,502);assert.equal(f.calls(),1);assert.equal([...f.rows.entries()].find(([k])=>k.startsWith('aiDailyUsage/'))[1].count,0);assert.equal(f.rows.get('users/member').aiFreeUsed,2);});

test('forged diagnostic and preview flags never disclose administrator data or bypass annual paywall',async()=>{const f=chatFixture({premium:false,aiFreeUsed:0}),r=res();await f.handler({method:'POST',headers:{authorization:'Bearer ordinary'},body:{message:'2027년 신년 리포트',sajuProfile:profile,qualityVariant:'newyear-preview',qualityDiagnostics:true}},r);assert.equal(r.code,403);assert.equal(f.calls(),0);assert.equal(r.body.qualityDiagnostics,undefined);});

test('unverified administrator email never grants chat quota or annual pass',async()=>{
 for(const flag of [undefined,false]){
  const identity={uid:'member',email:'green092432@gmail.com',email_verified:flag};
  const f=chatFixture({premium:false,aiFreeUsed:3},undefined,identity),r=res();
  await f.handler(quotaRequest(),r);assert.notEqual(r.code,200);assert.equal(f.calls(),0);
  const annual=res();await f.handler({method:'POST',headers:{authorization:'Bearer test'},body:{action:'newyear-report',operation:'generate',profile}},annual);
  assert.equal(annual.code,403);assert.equal(f.calls(),0);
 }
});

test('verified administrator retains annual access without changing ordinary paid access',async()=>{
 const f=chatFixture({premium:false},undefined,{uid:'member',email:'green092432@gmail.com',email_verified:true,firebase:{sign_in_provider:'google.com'}}),r=res();
 await f.handler({method:'POST',headers:{authorization:'Bearer test'},body:{action:'newyear-report',operation:'status'}},r);
 assert.equal(r.code,200);assert.equal(r.body.access,true);assert.equal(f.calls(),0);
});

test('repeated failed chat generations are bounded without spending customer questions',async()=>{
 const f=chatFixture({premium:false,aiFreeUsed:0},'',undefined,async()=>({ok:true,json:async()=>({stop_reason:'max_tokens',content:[]})}));
 for(let i=0;i<30;i++){const r=res();await f.handler(quotaRequest(),r);assert.equal(r.code,502);}
 const r=res();await f.handler(quotaRequest(),r);assert.equal(r.code,429);assert.equal(f.calls(),30);assert.equal(f.rows.get('users/member').aiFreeUsed,0);assert.equal(r.body.usageCharged,false);
});

test('failed annual generation backs off and hourly attempt cap cannot be reset by retrying',async()=>{
 const f=serviceFixture(premium,async()=>({ok:true,json:async()=>({stop_reason:'max_tokens',content:[]})})),first=res();await f.handler({body:{operation:'generate',profile}},first);
 const second=res();await f.handler({body:{operation:'generate',profile}},second);assert.equal(second.code,429);assert.equal(f.calls(),1);
 const key='newyearReports/'+reportId('member'),stored=f.rows.get(key);f.rows.set(key,{...stored,failedAt:Date.now()-61000,attemptWindow:Math.floor(Date.now()/3600000),windowAttempts:3});
 const cap=res();await f.handler({body:{operation:'generate',profile}},cap);assert.equal(cap.code,429);assert.equal(f.calls(),1);
});

test('account consent is managed only for the authenticated member and blocks chat after withdrawal', async()=>{
 const f=chatFixture({premium:false,aiFreeUsed:0,aiTransferConsent:null});
 const call=async body=>{const r=res();await f.handler({method:'POST',headers:{authorization:'Bearer fixture'},body},r);return r;};
 const request=operation=>({action:'ai-transfer-consent',operation,uid:'ignored'});
 assert.equal((await call({message:'이직할까요?',sajuProfile:profile})).code,403);
 assert.equal(f.calls(),0);
 assert.equal((await call(request('status'))).body.state,'not_granted');
 const granted=await call({...request('grant'),noticeVersion:NOTICE_VERSION,expectedRevision:0});
 assert.equal(granted.code,200); assert.equal(granted.body.state,'granted');
 assert(!f.rows.has('users/ignored'));
 assert.equal((await call(request('status'))).body.revision,1);
 assert.equal((await call(request('withdraw'))).body.state,'withdrawn');
 assert.equal((await call({...request('grant'),noticeVersion:NOTICE_VERSION,expectedRevision:0})).code,409);
 assert.equal((await call({message:'이직할까요?',sajuProfile:profile})).code,403);
 assert.equal(f.calls(),0);assert.equal(f.rows.get('users/member').aiFreeUsed,0);
});
test('withdrawal disables new seasonal generation without blocking access to status',async()=>{
 const f=serviceFixture({...premium,aiTransferConsent:{...activeConsent,state:'withdrawn'}});
 const status=res(),generate=res();
 await f.handler({body:{operation:'status'}},status);
 await f.handler({body:{operation:'generate',profile}},generate);
 assert.equal(status.code,200);
 assert.equal(generate.code,403);
 assert.equal(generate.body.error,'AI_TRANSFER_CONSENT_REQUIRED');
 assert.equal(f.calls(),0);
});
test('an in-flight request may not send a fallback after the consent revision changes',async()=>{
 const {guardProvider}=require('../lib/ai-transfer-consent');
 const f=memory({'users/member':{aiTransferConsent:activeConsent}});
 let calls=0;
 const guarded=guardProvider(f.db,'member',1,async()=>{calls++;});
 await guarded('provider');
 f.rows.set('users/member',{aiTransferConsent:{...activeConsent,revision:3}});
 await assert.rejects(guarded('fallback'),{code:'AI_TRANSFER_CONSENT_REQUIRED'});
 assert.equal(calls,1);
});

test('annual checkout persists a single PayApp link before navigation and reuses it on return',async()=>{
 const result='https://payapp.kr/fixture';
 const f=serviceFixture({premium:false},async(url,{body})=>{
   assert.equal(url,'https://api.payapp.kr/oapi/v2');assert.equal(body.get('price'),'9900');assert.equal(body.get('smsuse'),'n');
   return new Response(new URLSearchParams({state:'1',payurl:result,mul_no:'1234'}));
 });
 f.rows.set('siteSettings/checkout',{enabled:true});
 const run=async(extra={})=>{const r=res();await f.handler({body:{operation:'prepare-purchase',...extra}},r);assert.equal(r.code,200);return r.body};
 assert.equal((await run()).state,'available');assert.equal(f.calls(),0);
 const payload={checkout:true,expectedPrice:9900,hostedCheckout:true};
 await Promise.all([run(payload),run(payload)]);
 const resumed=await run();assert.equal(resumed.resumeUrl,result);assert.equal((await run(payload)).resumeUrl,result);
 assert.equal(f.calls(),1);const [[key,order]]=Array.from(f.rows).filter(([k])=>k.startsWith('paymentOrders/TAK-'));
 assert.equal(order.status,'pending');assert.equal(order.entitlementGranted,undefined);
 f.rows.set(key,{...order,lastPayState:10});assert.equal((await run(payload)).waiting,'deposit');
 f.rows.set('siteSettings/checkout',{enabled:false});assert.equal((await run()).state,'paused');
 assert.equal(f.calls(),1);
});
test('an ambiguous annual handoff cannot start another provider request even after the legacy retry window',async()=>{
 const f=serviceFixture({premium:false},async()=>{throw Error('timeout')});
 f.rows.set('siteSettings/checkout',{enabled:true});
 const run=async()=>{const r=res();await f.handler({body:{operation:'prepare-purchase',checkout:true,expectedPrice:9900,hostedCheckout:true}},r);return r.body};
 assert.equal((await run()).state,'pending');
 const [[key,order]]=Array.from(f.rows).filter(([k])=>k.startsWith('paymentOrders/TAK-'));
 f.rows.set(key,{...order,createdAtMs:Date.now()-3600000});
 assert.equal((await run()).state,'pending');assert.equal(f.calls(),1);
});
