const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),{createRequire}=require('node:module');
const {hasPass}=require('../lib/newyear-access');
function fixture(options={}){const rows=new Map([['users/member',{premium:false}],['paymentOrders/TAK-TEST-ORDER',{uid:'member',product:'taekilso_premium_30days',amount:8900,status:'pending'}]]);let queue=Promise.resolve();
 function apply(old,value){if(value&&typeof value==='object'&&'increment'in value)return (Number(old)||0)+value.increment;if(value&&typeof value==='object'&&!Array.isArray(value)&&!(value instanceof Date)){const result={...old};for(const [k,v]of Object.entries(value))result[k]=apply(result[k],v);return result;}return value;}
 function put(key,value,merge=true){rows.set(key,apply(merge?rows.get(key):{},value));}
 const ref=key=>({id:key.split('/').at(-1),async get(){return {id:this.id,exists:rows.has(key),data:()=>rows.get(key),createTime:key==='users/member'?options.joined:undefined}},async set(v,o){put(key,v,o?.merge)},async update(v){put(key,v)},collection:name=>collection(key+'/'+name),key});
 const collection=col=>({doc:id=>ref(col+'/'+id),where(field,op,value){return {select(){return this},limit(){return this},orderBy(){return this},async get(){return {docs:[...rows].filter(([k,v])=>k.startsWith(col+'/')&&(op==='array-contains-any'?v[field]?.some(x=>value.includes(x)):op==='>'?v[field]>value:v[field]===value)).map(([k,v])=>({id:k.split('/').at(-1),data:()=>v}))}}}}});
 const db={collection,runTransaction(fn){const job=queue.then(()=>fn({get:r=>r.get(),set(r,v,o){put(r.key,v,o?.merge===true)},create(r,v){assert(!rows.has(r.key));put(r.key,v,false)},update(r,v){put(r.key,v)}}));queue=job.catch(()=>{});return job}};
 const admin={apps:[{}],firestore:()=>db};if(options.deleted)admin.auth=()=>({async getUser(){throw Object.assign(new Error('gone'),{code:'auth/user-not-found'})}});admin.firestore.FieldValue={increment:n=>({increment:n}),serverTimestamp:()=>Date.now()};
 const filename=path.resolve(__dirname,'../api/payapp-feedback.js'),realRequire=createRequire(filename),context={module:{exports:{}},require:n=>n==='firebase-admin'?admin:realRequire(n),process:{env:{PAYAPP_LINKVAL:'test-only'}},Buffer,Date,console:{error(){},warn(){},log(){}}};vm.runInNewContext(fs.readFileSync(filename,'utf8'),context,{filename});
 async function notify(state,override={}){const r={setHeader(){},status(n){this.code=n;return this},send(v){this.body=v;return this}};await context.module.exports({method:'POST',body:{userid:'green5797',linkval:'test-only',var1:'TAK-TEST-ORDER',goodname:'2027 신년상담 · 30일 이용권',price:8900,pay_state:state,mul_no:'synthetic',...override}},r);return r;}
 Object.assign(context.process.env,options.env||{});
 return {rows,db,notify};}

const eunwol=require('../lib/eunwol-report');
const eunwolInput={ymd:'19930202',cal:0,time:'',topic:0};
const grantEunwolAI=f=>f.rows.set('users/member',{...f.rows.get('users/member'),aiTransferConsent:{
 version:require('../lib/ai-transfer-consent').NOTICE_VERSION,state:'granted',revision:1
}});
const eunwolModel=async(_,options)=>{
 const plan=JSON.parse(JSON.parse(options.body).messages[0].content);
 assert.equal(plan.date,undefined);
 assert.equal(plan.time,undefined);
 return {ok:true,json:async()=>({stop_reason:'tool_use',content:[{type:'tool_use',name:'write_eunwol_reading',input:{
   pages:plan.writingPages.map(({page,basis,title})=>({page,basis,
     reading:title.replace(/\d+월 · /,'').replaceAll('2027년','새해')+'에서 어떻게 손을 빌리느냐에 따라 같은 부탁도 다르게 들리니 무엇을 얻고 싶은지 '+String.fromCharCode(0xad00+page)+'처럼 차분하게 한 문장으로 만들어 보세요.',
     judgment:'함께 맡기로 한 범위가 서로 다르게 들릴 때는 상대의 말을 처음부터 다시 옮겨 적고 달라진 책임은 누가 받아갈지 '+String.fromCharCode(0xac00+page)+'처럼 그 자리에서 정확히 물으세요.',
     action:'내가 맡을 일은 '+String.fromCharCode(0xb098+page)+'라고 따로 적어 두고 상대에게 가능한지 먼저 확인하세요.'
   }))
 }}]})};
};
const generateEunwol=(f,id,fetchImpl=eunwolModel)=>eunwol.generate(f.db,'member',id,{
 env:{ANTHROPIC_API_KEY:'fake-test-only'},fetchImpl
});

test('Eunwol report opens only after matching PayApp approval and closes after refund',async()=>{
 const f=fixture();
 f.rows.set('siteSettings/checkout',{enabled:true});
 f.rows.set('users/other',{});
 const run=(operation,extra={})=>eunwol.run(f.db,'member',{operation,comparison:eunwolInput,...extra});
 assert.deepEqual(await run('prepare'),{state:'available'});
 await assert.rejects(run('prepare',{checkout:true,expectedPrice:100}),{code:'REPORT_PRICE_CHANGED'});
 const order=await run('prepare',{checkout:true,expectedPrice:6900});
 assert.equal(order.state,'checkout');
 assert.equal(order.price,6900);
 assert.equal(order.report,undefined);
 assert.equal((await run('open',{id:order.id})).report,undefined);
 assert.equal((await run('list')).reports.length,0);
 await assert.rejects(eunwol.run(f.db,'other',{operation:'open',id:order.id}),{code:'REPORT_NOT_FOUND'});
 const callback={var1:order.orderId,goodname:order.name,price:6900,mul_no:'72345001'};
 assert.notEqual((await f.notify(4,{...callback,price:4900})).body,'SUCCESS');
 assert.equal((await run('open',{id:order.id})).state,'pending');
 assert.equal((await f.notify(4,callback)).body,'SUCCESS');
 const paid=await run('open',{id:order.id});
 assert.equal(paid.state,'paid');
 assert.equal(paid.report,undefined);
 assert(paid.expiresAtMs>Date.now());
 await assert.rejects(generateEunwol(f,order.id),{code:'AI_TRANSFER_CONSENT_REQUIRED'});
 grantEunwolAI(f);
 const completed=await generateEunwol(f,order.id);
 assert.equal(completed.state,'ready');
 assert.equal(completed.report.pages.length+2,25);
 assert.equal(completed.report.pages.filter(page=>/^\d+월 · /.test(page.title)).length,12);
 assert.equal(completed.report.writingPlan,undefined);
 assert.match(completed.report.pages[0].html,/은월의 조언/);
 assert.deepEqual(await generateEunwol(f,order.id,()=>assert.fail('called model on an existing report')),completed);
 await f.notify(4,callback);
 assert.equal(f.rows.get('stats/counters').purchases,1);
 assert.equal((await run('list',{summaryOnly:true})).reports[0].report,undefined);
 assert.equal((await f.notify(9,callback)).body,'SUCCESS');
 assert.equal((await run('open',{id:order.id})).report,undefined);
});

test('Eunwol coupon registration and use create one report without a payment order',async()=>{
 const f=fixture();
 const coupons=require('../lib/report-coupons');
 const {ADMIN_EMAIL}=require('../lib/admin-access');
 const {randomUUID}=require('node:crypto');
 const identity={uid:'admin',email:ADMIN_EMAIL,email_verified:true,signInProvider:'google.com'};
 const issued=await coupons.run(f.db,identity,{action:'issue',product:eunwol.CONFIG.product,requestId:randomUUID()});
 const redeemed=await coupons.run(f.db,{uid:'member'},{action:'redeem',code:issued.code});
 const payload={operation:'coupon-open',comparison:{ymd:'19891108',cal:0,time:'10:15',topic:1},
  passId:redeemed.pass.couponId,switchToPass:true};
 const paid=await eunwol.run(f.db,'member',payload);
 assert.equal(paid.state,'paid');
 assert.equal(paid.report,undefined);
 assert.equal(paid.expiresAtMs,redeemed.pass.expiresAtMs);
 assert.equal((await eunwol.run(f.db,'member',payload)).id,paid.id);
 const pass=f.rows.get('users/member/reportCouponPasses/'+payload.passId);
 assert.equal(pass.state,'used');
 assert.equal(pass.reportId,paid.id);
 assert.equal([...f.rows.keys()].filter(key=>key.startsWith('paymentOrders/')).length,1);
 grantEunwolAI(f);
 await assert.rejects(generateEunwol(f,paid.id,async(...args)=>{
   const response=await eunwolModel(...args),output=await response.json();
   output.content[0].input.pages[0].reading+=' 가장 중요한 달은 6월이에요.';
   return {ok:true,json:async()=>output};
 }),{code:'EUNWOL_GENERATION_FAILED'});
 assert.equal((await eunwol.run(f.db,'member',{operation:'open',id:paid.id})).state,'paid');
 assert.equal(f.rows.get('users/member/reportCouponPasses/'+payload.passId).state,'used');
 let entered,complete;
 const waiting=new Promise(resolve=>{entered=resolve});
 const running=generateEunwol(f,paid.id,async(...args)=>{
   entered();
   await new Promise(resolve=>{complete=resolve});
   return eunwolModel(...args);
 });
 await waiting;
 assert.equal((await generateEunwol(f,paid.id,()=>assert.fail('duplicate model call'))).state,'generating');
 complete();
 assert.equal((await running).state,'ready');
});

test('Eunwol reopens an existing calculated edition without asking for AI consent or replacing the text',async()=>{
 const f=fixture(),id='a'.repeat(64),report=eunwol.calculate(eunwolInput);
 f.rows.set('users/member/eunwolReports/'+id,{report,ready:true,createdAtMs:Date.now(),readyAtMs:Date.now()});
 assert.deepEqual((await eunwol.run(f.db,'member',{operation:'open',id})).report,report);
});

test('Eunwol personalizes the book for 12 birth charts and rejects an invalid date',()=>{
 const {calculate,validate}=eunwol;
 assert.throws(()=>validate({ymd:'19930230',cal:0,time:'',topic:0}),{code:'INVALID_EUNWOL_INPUT'});
 const signatures=new Set();
 for(let i=0;i<12;i++){
  const input={ymd:String(1970+i*3)+String(i+1).padStart(2,'0')+'13',cal:0,time:i%2?'10:15':'',topic:i%3};
  const {pages}=calculate(validate(input));
  assert.equal(pages.length,23);
  assert.ok(pages.every(page=>page.title&&page.html&&!page.html.includes('undefined')));
  signatures.add(pages[2].html+pages[3].html);
 }
 assert.equal(signatures.size,12);
});
test('request/wait notification followed by paid confirmation clears preliminary state and grants exactly once',async()=>{for(const initial of [1,10]){const f=fixture();await f.notify(initial);assert.equal(f.rows.get('paymentOrders/TAK-TEST-ORDER').lastPayState,initial);const r=await f.notify(4);assert.equal(r.body,'SUCCESS');const paid=f.rows.get('paymentOrders/TAK-TEST-ORDER'),member=f.rows.get('users/member');assert.equal(paid.status,'paid');assert.equal(paid.pay_state,4);assert.equal(paid.lastPayState,4);assert.equal(await hasPass(f.db,'member',member,false),true);const until=member.premiumUntil;await f.notify(4);assert.equal(f.rows.get('users/member').premiumUntil,until);assert.equal(f.rows.get('stats/counters').purchases,1);}});
test('cancellation after paid is not swallowed by idempotency and a stale request cannot unlock it again',async()=>{const f=fixture();await f.notify(4);await f.notify(9);assert.equal(f.rows.get('paymentOrders/TAK-TEST-ORDER').lastPayState,9);assert.equal(await hasPass(f.db,'member',f.rows.get('users/member'),false),false);await f.notify(1);await f.notify(4);assert.equal(f.rows.get('paymentOrders/TAK-TEST-ORDER').lastPayState,9);assert.equal(await hasPass(f.db,'member',f.rows.get('users/member'),false),false);});
test('invalid callback credential or price never grants a pass',async()=>{for(const override of [{linkval:'wrong'},{price:1}]){const f=fixture();await f.notify(4,override);assert.equal(f.rows.get('users/member').premium,false);assert.equal(f.rows.get('paymentOrders/TAK-TEST-ORDER').status,'pending');}});
test('cancel-before-paid is terminal and unauthenticated calls write nothing',async()=>{const f=fixture();const size=f.rows.size;await f.notify(4,{linkval:'wrong'});assert.equal(f.rows.size,size);await f.notify(9);await f.notify(4);assert.equal(f.rows.get('paymentOrders/TAK-TEST-ORDER').status,'cancelled');assert.equal(f.rows.get('users/member').premium,false);assert.equal(f.rows.has('stats/counters'),false);});
test('refund revokes premium and counters exactly once',async()=>{const f=fixture();await f.notify(4);await f.notify(9);await f.notify(9);const u=f.rows.get('users/member');assert.equal(u.premium,false);assert.equal(u.premiumUntil,0);assert.equal(f.rows.get('stats/counters').purchases,0);assert.equal(f.rows.get('stats/counters').revenue,0);});
test('product counters remain a nested map and refunds preserve other products',async()=>{const f=fixture();f.rows.set('stats/counters',{purchasesByProduct:{ai_question_pack_5:7}});await f.notify(4);let counters=f.rows.get('stats/counters');assert.equal(counters.purchasesByProduct.taekilso_premium_30days,1);assert.equal(counters.purchasesByProduct.ai_question_pack_5,7);assert.equal(Object.keys(counters).some(k=>k.startsWith('purchasesByProduct.')),false);await f.notify(9);counters=f.rows.get('stats/counters');assert.equal(counters.purchasesByProduct.taekilso_premium_30days,0);assert.equal(counters.purchasesByProduct.ai_question_pack_5,7);});
test('partial refund uses original amount and transaction identity, then full refund only reverses remainder',async()=>{const f=fixture();await f.notify(4);const partial={price:1900,orig_price:8900,orig_mul_no:'synthetic',mul_no:'partial-one'};await f.notify(70,{...partial,orig_mul_no:'other'});assert.equal(f.rows.get('users/member').premium,true);await f.notify(70,partial);await f.notify(70,partial);assert.equal(f.rows.get('paymentOrders/TAK-TEST-ORDER').refundedAmount,1900);assert.equal(f.rows.get('users/member').premium,false);assert.equal(f.rows.get('stats/counters').revenue,7000);await f.notify(9);assert.equal(f.rows.get('stats/counters').revenue,0);assert.equal(f.rows.get('stats/counters').purchases,0);});
test('refunding one credit purchase preserves another purchase after consumption',async()=>{const f=fixture();f.rows.set('paymentOrders/TAK-TEST-ORDER',{uid:'member',product:'ai_question_pack_5',amount:1900,status:'pending'});await f.notify(4,{price:1900,goodname:'AI 질문권 5개'});const ent=require('../lib/payment-entitlements');let u=f.rows.get('users/member');u={...u,...ent.grantPatch(u,'OTHER','ai_question_pack_10',Date.now())};for(let i=0;i<3;i++)u={...u,...ent.consumeCreditPatch(u).patch};f.rows.set('users/member',u);await f.notify(9,{price:1900,goodname:'AI 질문권 5개'});assert.equal(f.rows.get('users/member').aiQuestionCredits,10);});
test('payment completing after account deletion records review without recreating profile',async()=>{const f=fixture({deleted:true});f.rows.delete('users/member');await f.notify(4);assert.equal(f.rows.has('users/member'),false);assert.equal(f.rows.get('paymentOrders/TAK-TEST-ORDER').entitlementReviewRequired,true);assert.equal(f.rows.get('paymentOrders/TAK-TEST-ORDER').entitlementGranted,false);});
test('optional PayApp signature rejects missing/expired hashes before writes and accepts a valid current hash',async()=>{const crypto=require('node:crypto'),f=fixture({env:{PAYAPP_REQUESTKEY:'synthetic-key'}}),before=f.rows.size;assert.equal((await f.notify(4)).body,'INVALID_SIGNATURE');assert.equal(f.rows.size,before);const stamp=new Date(Date.now()+9*3600000).toISOString().slice(0,19).replace(/\D/g,'');const hash=crypto.createHash('sha256').update('green5797'+stamp+'synthetic-key').digest('hex');assert.equal((await f.notify(4,{responsedate:stamp,hash})).body,'SUCCESS');});
test('legacy and new 10-question orders grant and refund only at their recorded amounts',async()=>{
 for(const amount of [2500,3200]){
  const f=fixture();
  f.rows.set('paymentOrders/TAK-TEST-ORDER',{uid:'member',product:'ai_question_pack_10',amount,status:'pending'});
  const pack={goodname:'AI 질문권 10개'};
  assert.equal((await f.notify(4,{...pack,price:amount===2500?3200:2500})).body,'INVALID_PRICE');
  assert.equal((await f.notify(4,{...pack,price:amount})).body,'SUCCESS');
  assert.equal(f.rows.get('users/member').aiQuestionCredits,10);
  assert.equal(f.rows.get('stats/counters').revenue,amount);
  assert.equal((await f.notify(9,{...pack,price:amount})).body,'SUCCESS');
  assert.equal(f.rows.get('users/member').aiQuestionCredits,0);
  assert.equal(f.rows.get('stats/counters').revenue,0);
 }
});
test('payment preserves legacy time in front of a capped new pass, including after its refund',async()=>{
 const f=fixture();
 const previous=Date.now()+86400000;
 f.rows.set('users/member',{premium:true,premiumUntil:previous});
 f.rows.get('paymentOrders/TAK-TEST-ORDER').planVersion=2;
 assert.equal((await f.notify(4)).body,'SUCCESS');
 const member=f.rows.get('users/member');
 assert.deepEqual(Array.from(member.premiumLots,lot=>lot.planVersion),[undefined,2]);
 assert.equal((await f.notify(9)).body,'SUCCESS');
 assert.equal(f.rows.get('users/member').premiumUntil,previous);
});
const dateReport=require('../lib/date-report');
const seohwa=require('../lib/seohwa-report');
const seohwaTransfer=require('../lib/ai-transfer-consent');
const seohwaComparison={profile:{y:1990,m:1,d:1,calType:'solar',hourValue:'unknown',gender:'female'},choice:1};
const seohwaCheckout={operation:'prepare',comparison:seohwaComparison,checkout:true,expectedPrice:8900};

test('서화 결제·본편·별도 상담 3회는 같은 회원과 결제에 연결된다',async()=>{
 const f=fixture(),user='users/member';
 f.rows.set(user,{premium:false,aiFreeUsed:2,aiQuestionCredits:7});
 f.rows.set('siteSettings/checkout',{enabled:true});
 await assert.rejects(()=>seohwa.run(f.db,'member',seohwaCheckout),{code:'AI_TRANSFER_CONSENT_REQUIRED'});
 await seohwaTransfer.manage(f.db,'member',{operation:'grant',noticeVersion:seohwaTransfer.NOTICE_VERSION,expectedRevision:0});
 f.rows.set('siteSettings/checkout',{enabled:false});
 assert.equal((await seohwa.run(f.db,'member',seohwaCheckout)).state,'paused');
 f.rows.set('siteSettings/checkout',{enabled:true});
 const created=await seohwa.run(f.db,'member',seohwaCheckout);
 const {id,orderId}=created;
 const status={operation:'checkout-status',orderId};
 assert.equal(created.price,8900);
 assert.equal((await seohwa.run(f.db,'member',seohwaCheckout)).state,'pending');
 assert.deepEqual(await seohwa.run(f.db,'member',status),{state:'pending',waiting:'provider'});
 await assert.rejects(seohwa.run(f.db,'other',status),{code:'REPORT_ORDER_NOT_FOUND'});
 await assert.rejects(seohwa.run(f.db,'member',{...status,orderId:'../invalid'}),{code:'REPORT_ORDER_NOT_FOUND'});
 let providerCalls=0,finish,providerStart;
 const started=new Promise(resolve=>{providerStart=resolve;});
 const waiting=new Promise(resolve=>{finish=resolve;});
 const settings={env:{AI_PRIMARY_PROVIDER:'openai',OPENAI_MODEL:'gpt-6.2-sol',OPENAI_API_KEY:'synthetic'},fetchImpl:async(url,options)=>{
  providerCalls++; const request=JSON.parse(options.body),input=JSON.parse(request.input[0].content);
  assert.equal(new URL(url).origin,'https://api.openai.com');
  assert.equal(request.store,false);
  assert.equal(JSON.stringify(request).includes('1990'),false);
  assert.equal(Object.hasOwn(input,'profile'),false);
  assert(input.chapterPlan.every(chapter=>input.evidence.some(item=>item.id===chapter.requiredBasis)));
  providerStart(); await waiting;
  const chapters=input.chapterPlan.map(({requiredBasis,title},index)=>({highlight:title+'을 먼저 가만히 살펴봐요.',basisId:requiredBasis||'s1',
   paragraphs:[0,1,2,3].map(part=>title+(input.timing?' '+input.evidence.find(item=>item.id===requiredBasis).term:'')+'의 '+index+'번 장면과 '+part+'번째 이야기예요. '+'마음을 전한 뒤 실제 이어진 일을 생각하며 어떤 말이 오래 남았는지 돌아봐요. '.repeat(4))}));
  return {ok:true,json:async()=>({status:'completed',output:[{type:'function_call',name:'write_seohwa_report',arguments:JSON.stringify({chapters})}]})};
 }};
 await assert.rejects(()=>seohwa.generate(f.db,'member',id,settings),{code:'SEOHWA_REPORT_REQUIRED'});
 await assert.rejects(()=>seohwa.generate(f.db,'other',id,settings),{code:'SEOHWA_REPORT_REQUIRED'});
 assert.equal(providerCalls,0);
 const callback={var1:orderId,goodname:created.name,price:created.price};
 assert.equal((await f.notify(4,{...callback,price:1900})).body,'INVALID_PRICE');
 assert.equal((await f.notify(4,{...callback,goodname:'두 사람 관계 리포트'})).body,'INVALID_PRODUCT_NAME');
 const payAppCallback={...callback,goodname:'서화 연애 리포트 상담 3회'};
 assert.equal((await f.notify(1,payAppCallback)).body,'SUCCESS');
 assert.equal((await f.notify(10,payAppCallback)).body,'SUCCESS');
 assert.deepEqual(await seohwa.run(f.db,'member',status),{state:'pending',waiting:'deposit'});
 assert.equal((await f.notify(4,payAppCallback)).body,'SUCCESS');
 assert.equal((await f.notify(4,callback)).body,'SUCCESS');
 f.rows.set('siteSettings/checkout',{enabled:false});
 assert.deepEqual(await seohwa.run(f.db,'member',status),{state:'paid',id,expiresAtMs:f.rows.get('paymentOrders/'+orderId).reportExpiresAtMs});
 assert.equal((await seohwa.run(f.db,'member',{operation:'open',id})).state,'paid');
 const result=seohwa.generate(f.db,'member',id,settings);
 await started;
 const running=await seohwa.generate(f.db,'member',id,settings);
 assert.equal(running.state,'generating');
 assert.equal((await seohwa.run(f.db,'member',status)).state,'generating');
 assert.ok(Number.isFinite(running.startedAtMs));
 finish();
 const full=await result;
 assert.equal(providerCalls,1);
 assert.equal(full.state,'ready');
 assert.equal(full.questionsLeft,3);
 assert.deepEqual(await seohwa.run(f.db,'member',status),full);
 assert.equal(full.report.body.length,5);
 const seed=seohwa.calculate(seohwa.validate(seohwaComparison));
 for(const snippet of seed.excerpts){
  assert.equal(full.report.body[snippet.index].paragraphs[0],snippet.text);
  assert.equal(full.report.body[snippet.index].basis.id,snippet.basisId);
 }
 assert.equal((await seohwa.run(f.db,'member',{operation:'list'})).reports[0].choice,1);
 const reserve=()=>f.db.runTransaction(tx=>seohwa.reserve(f.db,tx,'member',id,0,f.rows.get(user)));
 const one=await reserve();
 assert.equal(one.seohwaQuestionsLeft,2);
 assert.equal(one.context.point,full.report.body[0].highlight);
 await seohwa.rollback(f.db,'member',one);
 const results=await Promise.all([reserve(),reserve(),reserve()]);
 assert.deepEqual(results.map(row=>row.seohwaQuestionsLeft),[2,1,0]);
 await assert.rejects(reserve,{code:'SEOHWA_QUESTIONS_USED'});
 await f.notify(9,callback);
 assert.deepEqual(await seohwa.run(f.db,'member',status),{state:'refunded'});
 await seohwa.rollback(f.db,'member',results[2]);
 await assert.rejects(reserve,{code:'SEOHWA_REPORT_REQUIRED'});
 assert.equal((await seohwa.run(f.db,'member',{operation:'open',id})).state,'refunded');
 assert.equal(f.rows.get(user).aiFreeUsed,2);
 assert.equal(f.rows.get(user).aiQuestionCredits,7);
 assert.equal(f.rows.get('stats/counters').revenue,0);
});
const dateComparison={event:'결혼식',days:['2027-05-15','2027-05-16','2027-05-23'],mine:'화',partner:'목'};

test('a delayed final PayApp refund reverses only the previous sale after the same report was opened using a coupon',async()=>{
 const f=fixture(), coupons=require('../lib/report-coupons');
 const admin={uid:'operator',email:require('../lib/admin-access').ADMIN_EMAIL,signInProvider:'google.com',email_verified:true};
 const member={uid:'member'};
 f.rows.set('siteSettings/checkout',{enabled:true});
 const purchase=await dateReport.run(f.db,'member',{operation:'prepare',comparison:dateComparison,checkout:true,expectedPrice:5900});
 const callback={var1:purchase.orderId,goodname:purchase.name,price:purchase.price};
 assert.equal((await f.notify(4,callback)).body,'SUCCESS');
 assert.equal((await f.notify(70,{...callback,price:100,orig_price:purchase.price,orig_mul_no:'synthetic',mul_no:'partial-coupon-test'})).body,'SUCCESS');
 const issued=await coupons.run(f.db,admin,{action:'issue',product:dateReport.PRODUCT,requestId:require('node:crypto').randomUUID()});
 const {pass}=await coupons.run(f.db,member,{action:'redeem',code:issued.code});
 const opened=await dateReport.run(f.db,'member',{operation:'coupon-open',comparison:dateComparison,passId:pass.couponId});
 assert.equal(opened.id,purchase.id);
 assert.equal(opened.state,'ready');
 assert.equal((await f.notify(9,callback)).body,'SUCCESS');
 assert.equal((await f.notify(4,callback)).body,'SUCCESS');
 assert.equal(f.rows.get('stats/counters').revenue,0);
 assert.equal(f.rows.get('stats/counters').purchases,0);
 const saved=f.rows.get('users/member/'+dateReport.COLLECTION+'/'+opened.id);
 assert.equal(saved.couponGrantId,pass.couponId);
 assert.equal(saved.paidOrderId,undefined);
 assert.deepEqual(await dateReport.run(f.db,'member',{operation:'open',id:opened.id}),opened);
 const retry=await coupons.run(f.db,member,{action:'redeem',code:issued.code});
 assert.equal(retry.alreadyRedeemed,true);
 assert.equal(retry.pass.state,'used');
 assert.equal(retry.pass.reportId,opened.id);
 assert.deepEqual((await coupons.run(f.db,member,{action:'wallet'})).passes,[]);
});

test('report expiry uses the Korean calendar anniversary, including leap days',()=>{
 const {anniversary}=require('../lib/report-retention');
 for(const [paid,expiry] of [
  ['2026-11-23T10:20:30+09:00','2027-11-23T10:20:30+09:00'],
  ['2028-02-29T00:15:00+09:00','2029-02-28T00:15:00+09:00'],
  ['2027-03-01T00:15:00+09:00','2028-03-01T00:15:00+09:00'],
 ])assert.equal(anniversary(Date.parse(paid)),Date.parse(expiry));
});

test('new paid reports expire at the deadline and a later purchase is a separate order',async()=>{
 const {anniversary,FIELD}=require('../lib/report-retention'),account=require('../lib/account-report');
 const f=fixture(),service=seohwa.reports.get('dogyeom');
 f.rows.set('siteSettings/checkout',{enabled:true});
 await seohwaTransfer.manage(f.db,'member',{operation:'grant',noticeVersion:seohwaTransfer.NOTICE_VERSION,expectedRevision:0});
 const initial=await service.run(f.db,'member',{...seohwaCheckout,expectedPrice:9900});
 const event={var1:initial.orderId,price:initial.price,goodname:initial.name};
 assert.equal((await f.notify(4,event)).body,'SUCCESS');
 const order=f.rows.get('paymentOrders/'+initial.orderId),deadline=anniversary(order.paidAtMs);
 const key='users/member/dogyeomReports/'+initial.id;
 const owned={operation:'open',id:initial.id};
 assert.equal(+f.rows.get(key)[FIELD],deadline);
 assert.equal(order.reportExpiresAtMs,deadline);
 assert.equal((await f.notify(4,event)).body,'SUCCESS');
 assert.equal((await service.run(f.db,'member',owned)).expiresAtMs,deadline);
 assert.equal((await account.run(service.CONFIG,f.db,'member',owned,deadline-1)).state,'ready');
 assert.equal((await account.run(service.CONFIG,f.db,'member',owned,deadline)).state,'expired');
 assert.equal((await account.run(service.CONFIG,f.db,'member',{operation:'list'},deadline)).reports.length,0);
 f.rows.set(key,{...f.rows.get(key),[FIELD]:new Date(Date.now()-1)});
 await assert.rejects(f.db.runTransaction(tx=>service.reserve(f.db,tx,'member',initial.id,1,{})),{code:'REPORT_EXPIRED'});

 const renewal=await account.run(service.CONFIG,f.db,'member',{...seohwaCheckout,expectedPrice:9900},deadline);
 assert.equal(renewal.state,'checkout');
 assert.equal(renewal.id,initial.id);
 assert.notEqual(renewal.orderId,initial.orderId);
 assert.equal((await f.notify(9,event)).body,'SUCCESS');
 assert.equal(f.rows.get(key).orderId,renewal.orderId);
 assert.equal(f.rows.get(key).state,'pending');
 const renewedEvent={...event,var1:renewal.orderId,mul_no:'another-order'};
 assert.equal((await f.notify(4,renewedEvent)).body,'SUCCESS');
 assert.equal(f.rows.get(key).paidOrderId,renewal.orderId);
});

test('delayed PayApp callback uses the sale approval date for report retention',async()=>{
 const f=fixture(),account=require('../lib/account-report'),relationship=require('../lib/relationship-report');
 const {anniversary}=require('../lib/report-retention');
 f.rows.set('siteSettings/checkout',{enabled:true});
 const approved=Date.parse('2026-02-19T13:10:20+09:00');
 const result=await account.run(relationship.CONFIG,f.db,'member',{
  operation:'prepare',checkout:true,expectedPrice:7900,comparison:{first:1,second:2}
 },approved-1000);
 const event={var1:result.orderId,price:result.price,goodname:result.name,pay_date:'2026-02-19 13:10:20'};
 assert.equal((await f.notify(4,event)).body,'SUCCESS');
 assert.equal(f.rows.get('paymentOrders/'+result.orderId).reportExpiresAtMs,anniversary(approved));
});

test('report orders started before the notice keep their original access terms',async()=>{
 const f=fixture(),account=require('../lib/account-report'),relationship=require('../lib/relationship-report');
 f.rows.set('siteSettings/checkout',{enabled:true});
 const made=await account.run(relationship.CONFIG,f.db,'member',{operation:'prepare',checkout:true,expectedPrice:7900,comparison:{first:1,second:2}});
 const row=f.rows.get('paymentOrders/'+made.orderId);
 delete row.reportRetentionVersion;
 const event={var1:made.orderId,price:made.price,goodname:made.name};
 assert.equal((await f.notify(4,event)).body,'SUCCESS');
 const opened=await account.run(relationship.CONFIG,f.db,'member',{operation:'open',id:made.id},Date.now()+5*365*86400000);
 assert.equal(opened.state,'ready');
 assert.equal(opened.expiresAtMs,undefined);
});

test('administrator-only report grants use the verified Google identity and never create orders',async()=>{
 const f=fixture(),account=require('../lib/account-report');
 const service=seohwa.reports.get('dogyeom');
 const {ADMIN_EMAIL:ownerEmail}=require('../lib/admin-access');
 const verified={uid:'member',email:ownerEmail,email_verified:true,firebase:{sign_in_provider:'google.com'}};
 const identities={
  owner:verified,
  member:{...verified,uid:'other',email:'other@example.test'},
  unverified:{...verified,email_verified:false},
  otherProvider:{...verified,firebase:{sign_in_provider:'custom'}},
 };
 f.rows.set('users/other',{premium:false});
 f.rows.set('siteSettings/checkout',{enabled:false});
 const filename=path.resolve(__dirname,'../lib/account-report-handler.js');
 const originalRequire=createRequire(filename),runtime={module:{exports:{}},require:name=>name==='firebase-admin'?
  {firestore:()=>f.db,auth:()=>({verifyIdToken:async(token,revocationCheck)=>{
    assert.equal(revocationCheck,true);return identities[token]||null;
  }})}:originalRequire(name)};
 vm.runInNewContext(fs.readFileSync(filename,'utf8'),runtime,{filename});
 const forService=run=>{
  const handle=runtime.module.exports(run,'test');
  return async (token,body)=>{
   const res={setHeader(){},status(code){this.code=code;return this},json(value){this.value=value;return this}};
   await handle({method:'POST',headers:token?{authorization:'Bearer '+token}:{},body},res);
   return res;
  };
 };
 const featured=forService(service.run);
 const request={operation:'admin-open',comparison:seohwaComparison,admin:true,adminPreview:true,email:ownerEmail,uid:'member'};
 const before=f.rows.size;
 for(const token of ['', 'member', 'unverified', 'otherProvider']){
  const denial=await featured(token,request);
  assert.equal(denial.code,token?403:401);
 }
 assert.equal(f.rows.size,before);
 const granted=await featured('owner',request);
 assert.equal(granted.code,200);
 assert.equal(granted.value.state,'paid');
 assert.equal(granted.value.adminPreview,true);
 assert.equal((await featured('owner',request)).value.id,granted.value.id);
 const id=granted.value.id;
 assert.equal((await featured('member',{operation:'open',id})).code,404);
 assert.equal((await featured('unverified',{operation:'open',id})).code,404);
 assert.equal((await featured('unverified',{operation:'generate',id})).code,403);
 assert.equal((await featured('unverified',{operation:'list'})).value.reports.length,0);
 assert.equal((await featured('owner',{operation:'list'})).value.reports[0].adminPreview,true);
 await seohwaTransfer.manage(f.db,'other',{operation:'grant',noticeVersion:seohwaTransfer.NOTICE_VERSION,expectedRevision:0});
 assert.equal((await featured('member',{...seohwaCheckout,expectedPrice:9900,adminPreview:true})).value.state,'paused');
 const row=f.rows.get('users/member/dogyeomReports/'+id);
 row.report.body=[{title:'제목',highlight:'요약',basis:{meaning:'근거'}}];
 await assert.rejects(f.db.runTransaction(tx=>service.reserve(f.db,tx,'member',id,0,{})),{status:403});
 const reservation=await f.db.runTransaction(tx=>service.reserve(f.db,tx,'member',id,0,{},true));
 assert.equal(reservation.reportQuestionsLeft,2);
 assert.equal(service.sameAccess(row,reservation),true);
 assert.equal(service.sameAccess({...row,createdAtMs:row.createdAtMs+1},reservation),false);
 await service.rollback(f.db,'member',reservation);
 assert.equal(f.rows.get('users/member/dogyeomReports/'+id).questionsUsed,0);
 for(const [report,comparison] of [
  [require('../lib/date-report'),dateComparison],
  [require('../lib/relationship-report'),{first:1,second:14}],
 ]){
  const call=forService(report.run);
  assert.equal((await call('member',{operation:'admin-open',comparison})).code,403);
  const opened=await call('owner',{operation:'admin-open',comparison});
  assert.equal(opened.value.state,'ready');
  assert.equal(opened.value.adminPreview,true);
  assert.equal((await call('unverified',{operation:'open',id:opened.value.id})).code,404);
 }
 assert.equal([...f.rows.keys()].filter(key=>key.startsWith('paymentOrders/')).length,1);
 assert.equal(f.rows.has('stats/counters'),false);
 const standard=await account.run(service.CONFIG,f.db,'member',{operation:'prepare',comparison:seohwaComparison});
 assert.equal(standard.state,'paused');
 f.rows.set('siteSettings/checkout',{enabled:true});
 const regularOrder=await featured('member',{...seohwaCheckout,expectedPrice:9900,adminPreview:true});
 assert.equal(regularOrder.value.state,'checkout');
 assert.equal(regularOrder.value.price,9900);
 assert.equal(regularOrder.value.adminPreview,undefined);
});

test('신년운세 단품의 승인·중복 통보·환불은 해당 리포트만 바꾼다',async()=>{
 const f=fixture();
 const annual=require('../lib/newyear-purchase'),account=require('../lib/account-report');
 f.rows.set('siteSettings/checkout',{enabled:true});
 const existing=f.rows.get('users/member');
 const input={operation:'prepare',comparison:annual.comparison,allowResume:true,checkout:true,expectedPrice:9900};
 const results=await Promise.all([account.run(annual.CONFIG,f.db,'member',input),account.run(annual.CONFIG,f.db,'member',input)]);
 const created=results.find(result=>result.state==='checkout');
 assert.equal(created.price,9900);
 assert.equal(results.filter(result=>result.state==='pending').length,1);
 const event={var1:created.orderId,price:9900,goodname:annual.CONFIG.name};
 assert.equal(await annual.entitled(f.db,'member'),false);
 assert.equal(await annual.paymentState(f.db,'someone-else',created.orderId),'missing');
 assert.equal((await f.notify(4,{...event,price:8900})).body,'INVALID_PRICE');
 assert.equal((await f.notify(4,event)).body,'SUCCESS');
 assert.equal((await f.notify(4,event)).body,'SUCCESS');
 assert.equal(await annual.entitled(f.db,'member'),true);
 assert.equal(await annual.paymentState(f.db,'member',created.orderId),'paid');
 const granted=await annual.grant(f.db,'member');
 assert.equal((await annual.grant(f.db,'member',null,granted.expiresAtMs-1)).orderId,created.orderId);
 assert.equal(await annual.grant(f.db,'member',null,granted.expiresAtMs),null);
 assert.equal(await annual.paymentState(f.db,'member',created.orderId,granted.expiresAtMs),'expired');
 assert.equal(f.rows.get('stats/counters').revenue,9900);
 assert.deepEqual(f.rows.get('users/member'),existing);
 assert.equal((await f.notify(9,event)).body,'SUCCESS');
 assert.equal(await annual.entitled(f.db,'member'),false);
 assert.equal(await annual.paymentState(f.db,'member',created.orderId),'cancelled');
 assert.equal(f.rows.get('stats/counters').revenue,0);
 assert.deepEqual(f.rows.get('users/member'),existing);
});

test('각 대표 리포트의 승인과 후속 상담은 본인 주문과 담당 상담사로 한정된다',async()=>{
 for(const consultant of ['dogyeom','ijun','mujin']){
  const f=fixture(), service=seohwa.reports.get(consultant);
  f.rows.set('siteSettings/checkout',{enabled:true});
  await seohwaTransfer.manage(f.db,'member',{operation:'grant',noticeVersion:seohwaTransfer.NOTICE_VERSION,expectedRevision:0});
  const created=await service.run(f.db,'member',{...seohwaCheckout,expectedPrice:service.CONFIG.price});
  const {id,orderId}=created;
  const status={operation:'checkout-status',orderId};
  assert.equal(created.price,consultant==='dogyeom'?9900:8900);
  const event={var1:orderId,price:created.price,goodname:created.name};
  const wrong=seohwa.reports.get(consultant==='dogyeom'?'mujin':'dogyeom');
  await assert.rejects(wrong.run(f.db,'member',status),{code:'REPORT_ORDER_NOT_FOUND'});
  await assert.rejects(service.run(f.db,'other',status),{code:'REPORT_ORDER_NOT_FOUND'});
  assert.equal((await f.notify(4,{...event,goodname:wrong.CONFIG.name})).body,'INVALID_PRODUCT_NAME');
  assert.equal((await f.notify(4,event)).body,'SUCCESS');
  assert.equal((await f.notify(4,event)).body,'SUCCESS');
  assert.equal((await service.run(f.db,'member',status)).state,'paid');
  assert.equal(f.rows.get('stats/counters').purchases,1);
  let requests=0;
  const ready=await service.generate(f.db,'member',id,{env:{AI_PRIMARY_PROVIDER:'openai',OPENAI_MODEL:'gpt-6.2-sol',OPENAI_API_KEY:'synthetic'},fetchImpl:async(url,settings)=>{
   requests++;
   const req=JSON.parse(settings.body);
   assert(!JSON.stringify(req).includes('1990'));
   const input=JSON.parse(req.input[0].content);
   assert(new Set(input.chapterPlan.map(chapter=>chapter.requiredBasis)).size>2);
   assert(input.evidence.every(item=>item.pillar&&!item.natal));
   if(consultant==='dogyeom'){
    assert(input.evidence.every(item=>item.term&&item.position&&!item.meaning));
    assert(input.wealth_judgment.annual.every(year=>year.basis&&!year.talk&&!year.caution));
    assert(input.wealth_judgment.outlook.years.every(year=>year.basis&&!year.talk));
    assert.deepEqual(input.wealth_judgment.timing.map(item=>item.kind),['income','margin','risk']);
    assert(input.wealth_judgment.timing.every(item=>item.basis&&item.ganZhi&&!item.from));
    assert(input.chapterPlan.every(chapter=>chapter.wealthFocus));
    assert.equal(input.wealth_judgment.opportunities.length,3);
    assert(input.wealth_judgment.opportunities.every(item=>item.basis&&item.ganZhi&&Number.isInteger(item.month)));
    assert(input.wealth_judgment.expenses.every(item=>item.basis&&Number.isInteger(item.index)&&!item.caution));
   }else assert.equal(input.wealth_judgment,undefined);
   const chapters=input.chapterPlan.map(({requiredBasis,title},index)=>({highlight:title+'부터 차분히 살펴봐요.',basisId:requiredBasis||'s1',
    paragraphs:[0,1,2,3].map(p=>title+(input.timing?' '+input.evidence.find(item=>item.id===requiredBasis).term:'')+'에 관해 '+index+'번 장면의 '+p+'번째 이야기예요. '+'먼저 확인할 조건이 달라지면 해온 일에서 어떤 부분을 바꿔볼지 차분히 돌아봐요. '.repeat(4))}));
   return {ok:true,json:async()=>({status:'completed',output:[{type:'function_call',name:'write_featured_report',arguments:JSON.stringify({chapters})}]})};
  }});
  assert.equal(requests,1);
  assert.equal(ready.questionsLeft,3);
  assert.equal(ready.report.body.length,5);
  if(consultant==='dogyeom'){
   const calendar=ready.report.calendar;
   assert.deepEqual(calendar.rows.map(item=>item.month),Array.from({length:12},(_,i)=>i+1));
   assert(calendar.rows.every(item=>item.rank>=1&&item.rank<=12&&item.score>=0&&item.score<=100&&item.roles.business));
   assert.equal(new Set(calendar.ranking.opportunity).size,3);
   assert.equal(calendar.outlook.years.length,10);
   assert.deepEqual(calendar.outlook.horizons.map(item=>item.size),[3,5,10]);
   const different=service.calculate(service.validate({choice:1,profile:{y:1994,m:6,d:15,calType:'solar',hourValue:'14',gender:'female'}})).calendar;
   assert.notDeepEqual(different.ranking.opportunity,calendar.ranking.opportunity);
   assert(!ready.report.calendar.pillars.hour);
   assert(ready.report.calendar.focuses.every(item=>item.reason&&item.action&&item.check));
   const saved=f.rows.get('users/member/dogyeomReports/'+id);
   const {version,judgment,...oldCalendar}=saved.report.calendar;
   f.rows.set('users/member/dogyeomReports/'+id,{...saved,report:{...saved.report,calendar:oldCalendar}});
   assert.deepEqual((await service.run(f.db,'member',{operation:'open',id})).report,ready.report);
   assert.equal(requests,1);
  }else assert.equal(ready.report.calendar,undefined);
  const reserve=()=>f.db.runTransaction(tx=>service.reserve(f.db,tx,'member',id,1,{aiFreeUsed:2,aiQuestionCredits:7}));
  const charges=await Promise.all([reserve(),reserve(),reserve()]);
  assert.deepEqual(charges.map(r=>r.reportQuestionsLeft),[2,1,0]);
  assert(charges.every(r=>r.consultantId===consultant&&r.freeUsed===2&&r.questionCreditsLeft===7));
  await assert.rejects(reserve,{code:'FEATURED_REPORT_QUESTIONS_USED'});
  assert.equal((await f.notify(9,event)).body,'SUCCESS');
  assert.equal((await service.run(f.db,'member',status)).state,'refunded');
  await assert.rejects(reserve,{code:'FEATURED_REPORT_REQUIRED'});
 }
});

test('도겸은 공통 원국에 따라 수입 통로와 절기 구간을 따로 읽는다',()=>{
 const service=seohwa.reports.get('dogyeom'),base=seohwaComparison.profile;
 const a=service.calculate({profile:base,choice:0}).calendar;
 const b=service.calculate({profile:{...base,d:4},choice:0}).calendar;
 const boundary=service.calculate({profile:{...base,d:5},choice:0}).calendar;
 assert.equal(a.judgment.route.key,'craft');
 assert.equal(b.judgment.route.key,'flexible');
 assert.notDeepEqual(a.judgment.timing.map(item=>item.from),b.judgment.timing.map(item=>item.from));
 assert(!boundary.pillars.month);
 const {calculate}=require('../lib/newyear-calculation');
 for(const [profile,calendar] of [[base,a],[{...base,d:4},b],[{...base,d:5},boundary]]){
  const periods=calculate(profile).months.flatMap(month=>month.segments);
  for(const window of calendar.judgment.timing){
   assert(periods.some(item=>item.from===window.from&&item.monthGanZhi===window.ganZhi));
   assert(periods.some(item=>item.untilExclusive===window.untilExclusive&&item.monthGanZhi===window.ganZhi));
   assert(window.untilExclusive>window.from);
  }
 }
});

test('같은 고민을 고르더라도 네 리포트의 첫 장 핵심은 출생 정보에서 읽은 근거에 맞춰 바뀐다',()=>{
 const a={...seohwaComparison.profile,hourValue:'14'};
 const b={...a,y:1994,m:6,d:15};
 for(const service of seohwa.reports.values()){
  const first=service.calculate({profile:a,choice:1});
  const second=service.calculate({profile:b,choice:1});
  assert.notEqual(first.first.highlight,second.first.highlight);
  assert.notEqual(first.first.basis[0].family,second.first.basis[0].family);
  assert.equal(first.first.title,second.first.title);
  assert(first.context.supportingReadings.length>0);
 }
});

test('신년 주요 시기와 10년 흐름은 계산 구간과 출생값에 맞춰 정한다',()=>{
 const {calculate}=require('../lib/newyear-calculation'), {buildDecisionGuide}=require('../lib/newyear-decision-guide');
 const base=seohwaComparison.profile;
 const natal=calculate(base), guide=buildDecisionGuide(natal), other=buildDecisionGuide(calculate({...base,d:2}));
 assert.deepEqual(guide.years.map(row=>row.year),[2027,2028,2029,2030,2031,2032,2033,2034,2035,2036]);
 assert.equal(guide.years[0].ganZhi,natal.annual.ganZhi);
 assert.notDeepEqual(guide.years.map(row=>row.basis),other.years.map(row=>row.basis));
 for(const {windows} of guide.areas){
  assert.equal(windows.length,3);
  for(const w of windows)assert(natal.months[w.month-1].segments.some(s=>s.from.startsWith(w.from)&&s.untilExclusive.startsWith(w.untilExclusive)));
 }
 assert.equal(buildDecisionGuide(null),null);
});
const prepareDate={operation:'prepare',comparison:dateComparison,checkout:true,expectedPrice:5900};
test('comparison stays free to preview, single-order purchases are blocked while paused, and existing premium can save',async()=>{
 const f=fixture();
 assert.deepEqual(await dateReport.run(f.db,'member',prepareDate),{state:'paused'});
 f.rows.set('siteSettings/checkout',{enabled:false});
 assert.deepEqual(await dateReport.run(f.db,'member',prepareDate),{state:'paused'});
 await f.notify(4);
 const saved=await dateReport.run(f.db,'member',prepareDate);
 assert.equal(saved.state,'ready');
 assert.equal(saved.report.candidates.length,3);
 assert.equal(f.rows.get('users/member').aiQuestionCredits,undefined);
 assert.equal([...f.rows.keys()].filter(k=>k.startsWith('paymentOrders/')).length,1);
 assert.equal((await dateReport.run(f.db,'member',{operation:'list'})).reports.length,1);
});
test('a single payment issues one account-bound date report; refund removes only that report',async()=>{
 const f=fixture();
 f.rows.set('users/member',{premium:false,aiQuestionCredits:7});
 f.rows.set('siteSettings/checkout',{enabled:true});
 const attempts=await Promise.all([dateReport.run(f.db,'member',prepareDate),dateReport.run(f.db,'member',prepareDate)]);
 const purchase=attempts.find(a=>a.state==='checkout');
 assert(purchase);
 assert.equal(purchase.price,5900);
 assert.equal(attempts.filter(a=>a.state==='pending').length,1);
 assert.deepEqual(await dateReport.run(f.db,'member',{operation:'open',id:purchase.id}),{state:'pending'});
 await assert.rejects(dateReport.run(f.db,'another-member',{operation:'open',id:purchase.id}),{code:'REPORT_NOT_FOUND'});
 const pay={var1:purchase.orderId,price:5900,goodname:purchase.name};
 assert.equal((await f.notify(4,{...pay,price:3800})).body,'INVALID_PRICE');
 assert.equal((await f.notify(4,pay)).body,'SUCCESS');
 assert.equal((await f.notify(4,pay)).body,'SUCCESS');
 assert.equal((await dateReport.run(f.db,'member',{operation:'list'})).reports.length,1);
 assert.equal((await dateReport.run(f.db,'member',prepareDate)).state,'ready');
 assert.equal(f.rows.get('stats/counters').revenue,5900);
 assert.equal(f.rows.get('users/member').aiQuestionCredits,7);
 assert.equal(f.rows.get('users/member').premium,false);
 assert.equal((await f.notify(9,pay)).body,'SUCCESS');
 assert.equal((await dateReport.run(f.db,'member',{operation:'open',id:purchase.id})).state,'refunded');
 assert.equal((await dateReport.run(f.db,'member',{operation:'list'})).reports.length,0);
 assert.equal(f.rows.get('stats/counters').revenue,0);
 assert.equal(f.rows.get('users/member').aiQuestionCredits,7);
});
test('7,900-won relationship report stays paused for everyone and issues only to its purchaser after confirmation',async()=>{
 const f=fixture();
 const relationship=require('../lib/relationship-report');
 const purchaseRequest={operation:'prepare',comparison:{first:2,second:5},checkout:true,expectedPrice:7900};
 await f.notify(4); // Existing premium still applies only to its included benefits.
 assert.deepEqual(await relationship.run(f.db,'member',purchaseRequest),{state:'paused'});
 f.rows.set('siteSettings/checkout',{enabled:true});
 await assert.rejects(relationship.run(f.db,'member',{...purchaseRequest,expectedPrice:3900}),{code:'REPORT_PRICE_CHANGED'});
 await assert.rejects(relationship.run(f.db,'member',{...purchaseRequest,expectedPrice:undefined}),{code:'REPORT_PRICE_CHANGED'});
 const pending=await Promise.all([relationship.run(f.db,'member',purchaseRequest),relationship.run(f.db,'member',purchaseRequest)]);
 const purchase=pending.find(item=>item.state==='checkout');
 assert(purchase);
 assert.equal(purchase.price,7900);
 assert.equal(pending.filter(item=>item.state==='pending').length,1);
 assert.deepEqual(await relationship.run(f.db,'member',{operation:'open',id:purchase.id}),{state:'pending'});
 await assert.rejects(relationship.run(f.db,'other',{operation:'open',id:purchase.id}),{code:'REPORT_NOT_FOUND'});
 const pay={var1:purchase.orderId,price:7900,goodname:purchase.name};
 assert.equal((await f.notify(4,{...pay,price:3900})).body,'INVALID_PRICE');
 assert.equal((await f.notify(4,{...pay,goodname:dateReport.NAME})).body,'INVALID_PRODUCT_NAME');
 assert.equal((await f.notify(4,pay)).body,'SUCCESS');
 assert.equal((await f.notify(4,pay)).body,'SUCCESS');
 const {reports}=await relationship.run(f.db,'member',{operation:'list'});
 assert.equal(reports.length,1);
 assert.equal(reports[0].report.conversations.length,3);
 assert.equal(reports[0].report.chapters.length,12);
 const savedKey='users/member/relationshipReports/'+purchase.id;
 const stored=f.rows.get(savedKey);
 const {edition,chapters,routine,...legacy}=stored.report;
 f.rows.set(savedKey,{...stored,report:legacy});
 assert.equal((await relationship.run(f.db,'member',{operation:'open',id:purchase.id})).report.chapters.length,12);
 assert.equal((await relationship.run(f.db,'member',{operation:'list'})).reports[0].report.edition,3);
 assert.equal(f.rows.get(savedKey).report.edition,undefined);
 const compact=await relationship.run(f.db,'member',{operation:'list',summaryOnly:true});
 assert.deepEqual(compact.reports[0].days,stored.report.people.map(person=>person.day));
 assert.equal(compact.reports[0].report,undefined);
 assert.equal(f.rows.get('stats/counters').revenue,16800);
 assert.equal((await f.notify(9,pay)).body,'SUCCESS');
 assert.equal((await relationship.run(f.db,'member',{operation:'list'})).reports.length,0);
 assert.equal(f.rows.get('users/member').premium,true);
 assert.equal(f.rows.get('stats/counters').revenue,8900);
});
for(const previousPrice of [3900,4900,5900]) test('an existing '+previousPrice+'-won relationship order resumes and refunds at its original amount',async()=>{
 const relationship=require('../lib/relationship-report');
 const account=require('../lib/account-report');
 const f=fixture(), input={operation:'prepare',comparison:{first:2,second:5},checkout:true,allowResume:true,expectedPrice:7900};
 f.rows.set('siteSettings/checkout',{enabled:true});
 const legacy={...relationship.CONFIG,price:previousPrice};
 const order=await account.run(legacy,f.db,'member',{...input,expectedPrice:previousPrice});
 const pay={var1:order.orderId,price:previousPrice,goodname:order.name,payurl:'http://payapp.kr/000000000000'};
 await f.notify(1,pay);
 const resume=await relationship.run(f.db,'member',input,Date.now()+45*60*1000);
 assert.deepEqual(resume,{state:'resume',id:order.id,resumeUrl:'https://payapp.kr/000000000000',price:previousPrice});
 const open={operation:'open',id:order.id,allowResume:true};
 assert.deepEqual(await relationship.run(f.db,'member',open),resume);
 await assert.rejects(relationship.run(f.db,'other',open),{code:'REPORT_NOT_FOUND'});
 f.rows.set('siteSettings/checkout',{enabled:false});
 assert.deepEqual(await relationship.run(f.db,'member',open),{state:'pending'});
 f.rows.set('siteSettings/checkout',{enabled:true});
 await f.notify(10,pay);
 assert.equal((await relationship.run(f.db,'member',input)).waiting,'deposit');
 assert.equal((await f.notify(4,pay)).body,'SUCCESS');
 assert.equal((await relationship.run(f.db,'member',open)).state,'ready');
 assert.equal([...f.rows.values()].filter(x=>x.product===relationship.CONFIG.product).length,1);
 assert.equal(f.rows.get('stats/counters').revenue,previousPrice);
 assert.equal((await f.notify(9,pay)).body,'SUCCESS');
 assert.equal(f.rows.get('stats/counters').revenue,0);
 assert.equal((await relationship.run(f.db,'member',{operation:'list'})).reports.length,0);
});

test('renamed new year pass keeps the previous PayApp name valid for refunds',async()=>{
  const f=fixture();
  assert.equal((await f.notify(4,{goodname:'2027 신년운세 · 30일 이용권'})).body,'SUCCESS');
  assert.equal(f.rows.get('users/member').premium,true);
  assert.equal((await f.notify(9)).body,'SUCCESS');
  assert.equal(f.rows.get('users/member').premium,false);
});

test('도겸 이전 화면은 신규 주문을 만들지 않고 기존 주문은 표시된 금액으로 승인하고 환불한다',async()=>{
 const f=fixture(),service=seohwa.reports.get('dogyeom');
 await seohwaTransfer.manage(f.db,'member',{operation:'grant',noticeVersion:seohwaTransfer.NOTICE_VERSION,expectedRevision:0});
 f.rows.set('siteSettings/checkout',{enabled:true});
 const orderCount=()=>[...f.rows.values()].filter(row=>row.product===service.CONFIG.product).length;
 for (const expectedPrice of [undefined,5900,8900]) {
  await assert.rejects(service.run(f.db,'member',{...seohwaCheckout,expectedPrice}),{code:'REPORT_PRICE_CHANGED'});
 }
 assert.equal(orderCount(),0);
 const created=await service.run(f.db,'member',{...seohwaCheckout,expectedPrice:9900});
 assert.equal(created.price,9900);
 const order=f.rows.get('paymentOrders/'+created.orderId);
 const event={var1:created.orderId,price:8900,goodname:created.name};
 assert.notEqual((await f.notify(4,event)).body,'SUCCESS');
 order.amount=8900;
 f.rows.set('paymentOrders/'+created.orderId,order);
 const status={operation:'checkout-status',orderId:created.orderId};
 assert.equal((await service.run(f.db,'member',status)).state,'pending');
 assert.equal((await f.notify(1,{...event,payurl:'https://payapp.kr/000000000000'})).body,'SUCCESS');
 assert.deepEqual(await service.run(f.db,'member',{...seohwaCheckout,allowResume:true}),{
  state:'resume',id:created.id,resumeUrl:'https://payapp.kr/000000000000',price:8900
 });
 assert.equal((await f.notify(4,event)).body,'SUCCESS');
 assert.equal((await service.run(f.db,'member',status)).state,'paid');
 assert.equal((await f.notify(9,event)).body,'SUCCESS');
 assert.equal((await service.run(f.db,'member',status)).state,'refunded');
});

test('using a coupon before the JS request notification blocks the old checkout handshake',async()=>{
 const f=fixture(), coupons=require('../lib/report-coupons');
 const operator={uid:'operator',email:require('../lib/admin-access').ADMIN_EMAIL,signInProvider:'google.com',email_verified:true};
 f.rows.set('siteSettings/checkout',{enabled:true});
 const purchase=await dateReport.run(f.db,'member',{operation:'prepare',comparison:dateComparison,checkout:true,expectedPrice:5900});
 const coupon=await coupons.run(f.db,operator,{action:'issue',product:dateReport.PRODUCT,requestId:require('node:crypto').randomUUID()});
 const {pass}=await coupons.run(f.db,{uid:'member'},{action:'redeem',code:coupon.code});
 const opened=await dateReport.run(f.db,'member',{operation:'coupon-open',comparison:dateComparison,passId:pass.couponId});
 assert.equal(opened.state,'ready');
 const callback={var1:purchase.orderId,goodname:purchase.name,price:purchase.price};
 assert.equal((await f.notify(1,callback)).body,'ORDER_NOT_PENDING');
 assert.equal((await f.notify(8,callback)).body,'SUCCESS');
 assert.equal((await dateReport.run(f.db,'member',{operation:'open',id:purchase.id})).state,'ready');
 assert.equal(f.rows.get('paymentOrders/'+purchase.orderId).status,'cancelled');
 assert.equal(f.rows.has('stats/counters'),false);
});
const benefit=require('../lib/next-report-discount');
const wallet=require('../lib/report-coupons');
const annualOrder=require('../lib/newyear-purchase');
const nextBuy={...seohwaCheckout,nextReport:true,discountConfirmed:1000};
function returning(){
 const f=fixture();
 f.rows.set('siteSettings/checkout',{enabled:true});
 f.rows.set('paymentOrders/TAK-OLD',{uid:'member',product:dateReport.CONFIG.product,status:'paid',amount:3900,
   pay_state:4,mul_no:'1234',entitlementGranted:true});
 return f;
}
test('historical paid reports qualify, no review needed, no pass, chat, refund or foreign order',async()=>{
 const f=returning();
 const read=()=>wallet.run(f.db,{uid:'member'},{action:'wallet',nextReport:true}).then(x=>x.nextReport);
 assert.equal((await read()).amount,1000);
 const prior=f.rows.get('paymentOrders/TAK-OLD');
 for(const change of [{uid:'other'},{amount:0},{status:'pending'},{status:'refunded'},{entitlementGranted:false},{entitlementReviewRequired:true},{product:'ai_question_pack_5'}]){
  f.rows.set('paymentOrders/TAK-OLD',{...prior,...change});
  assert.equal((await read()).state,'none');
 }
});
test('only one discounted report, including concurrent orders, verified amount, duplicate approval and refund',async()=>{
 const f=returning();
 await seohwaTransfer.manage(f.db,'member',{operation:'grant',noticeVersion:seohwaTransfer.NOTICE_VERSION,expectedRevision:0});
 const buy=payload=>seohwa.run(f.db,'member',payload);
 assert.deepEqual(await buy({...nextBuy,discountConfirmed:undefined}),{state:'next-discount',price:7900,amount:1000});
 const attempts=await Promise.allSettled([buy(nextBuy),buy({...nextBuy,comparison:{...seohwaComparison,choice:0}})]);
 const [success]=attempts.filter(x=>x.status==='fulfilled');
 assert.equal(attempts.filter(x=>x.reason?.code==='REPORT_DISCOUNT_CHANGED').length,1);
 const {orderId,price,name}=success.value;
 assert.equal(price,7900);
 const event={var1:orderId,price,goodname:name,mul_no:'67890'};
 assert.equal((await f.notify(4,{...event,price:8900})).body,'INVALID_PRICE');
 for(let i=0;i<2;i++)assert.equal((await f.notify(4,event)).body,'SUCCESS');
 assert.equal(f.rows.get('stats/counters').revenue,7900);
 assert.equal((await benefit.status(f.db,'member')).state,'used');
 assert.equal((await buy({operation:'checkout-status',orderId})).state,'paid');
 await assert.rejects(benefit.release(f.db,'member',{orderId},Date.now()));
 assert.equal((await f.notify(9,event)).body,'SUCCESS');
 assert.equal((await benefit.status(f.db,'member')).state,'available');
});
test('unpaid JS checkout can be released only by holder, deposit held; new year hosted payment retains correct amount',async()=>{
 const f=returning(),run=require('../lib/account-report').run;
 const prepare=()=>run(annualOrder.CONFIG,f.db,'member',{...nextBuy,expectedPrice:9900});
 const first=await prepare();
 assert.equal(first.price,8900);
 await assert.rejects(benefit.release(f.db,'other',first,Date.now()));
 const saved=f.rows.get('paymentOrders/'+first.orderId);
 saved.lastPayState=10;
 await assert.rejects(benefit.release(f.db,'member',first,Date.now()));
 saved.lastPayState=0;
 await benefit.release(f.db,'member',first,Date.now());
 assert.equal((await benefit.status(f.db,'member')).state,'available');
 const second=await run(annualOrder.CONFIG,f.db,'member',{...nextBuy,expectedPrice:9900,hostedCheckout:true});
 let sent;
 await require('../lib/annual-hosted-checkout')(f.db,'member',second,async(url,{body})=>{sent=body.get('price');return {ok:false}});
 assert.equal(sent,'8900');
 const event={var1:second.orderId,price:8900,goodname:second.name,mul_no:'54321'};
 assert.equal((await f.notify(4,event)).body,'SUCCESS');
 assert.equal(await annualOrder.entitled(f.db,'member'),true);
});
async function reservedAnnual(hostedCheckout=false){
 const f=returning(),now=Date.now();
 const prepare=(when=now)=>require('../lib/account-report').run(annualOrder.CONFIG,f.db,'member',{...nextBuy,expectedPrice:9900,hostedCheckout},when);
 const order=await prepare();
 const path='users/member/'+annualOrder.CONFIG.collection+'/'+order.id;
 const provider={var1:order.orderId,price:order.price,goodname:order.name,mul_no:'54321'};
 return {...f,now,prepare,order,provider,payment:()=>f.rows.get('paymentOrders/'+order.orderId),
  report:()=>f.rows.get(path),status:()=>benefit.status(f.db,'member'),release:()=>benefit.release(f.db,'member',order,now)};
}
test('discount release clears the pending report, is repeatable, and leaves a newer hold untouched',async()=>{
 const f=await reservedAnnual();
 assert.equal((await f.status()).releaseReason,'unissued');
 assert.equal((await f.status()).releasable,true);
 for(let i=0;i<2;i++)assert.equal((await f.release()).ok,true);
 assert.equal(f.payment().status,'cancelled');
 assert.equal(f.report().state,'cancelled');
 assert.equal(f.report().orderId,null);
 assert.notEqual((await f.notify(1,f.provider)).body,'SUCCESS');
 const reopened=await f.prepare();
 assert.equal(reopened.state,'checkout');
 await assert.rejects(f.release(),{code:'REPORT_DISCOUNT_CHANGED'});
 assert.equal((await f.status()).orderId,reopened.orderId);
 assert.equal(f.report().orderId,reopened.orderId);
});
test('an unissued discount moves after 30 minutes only on confirmation, preserving the new order',async()=>{
 for(const sameReport of [false,true]){
  const f=await reservedAnnual();
  const payload={...prepareDate,nextReport:true,discountConfirmed:1000};
  const retry=f.now+30*60000;
  await assert.rejects(dateReport.run(f.db,'member',payload,retry-60000),{code:'REPORT_DISCOUNT_CHANGED'});
  assert.equal((await dateReport.run(f.db,'member',{...payload,discountConfirmed:undefined},retry)).state,'next-discount');
  assert.equal(f.payment().status,'pending');
  assert.equal((await f.status()).orderId,f.order.orderId);
  const second=sameReport?await f.prepare(retry):await dateReport.run(f.db,'member',payload,retry);
  assert.equal(second.state,'checkout');
  assert.equal(second.discount,1000);
  assert.equal(f.payment().status,'cancelled');
  assert.equal((await f.status()).orderId,second.orderId);
  assert.equal(f.report().orderId,sameReport?second.orderId:null);
  assert.equal(f.report().state,sameReport?'pending':'cancelled');
  await benefit.release(f.db,'member',second,retry);
  assert.equal((await f.status()).state,'available');
  await f.notify(4,f.provider);
  assert.equal((await f.status()).state,'review');
 }
});
test('no automatic discount transfer for issued, uncertain, reviewed or switched orders',async()=>{
 const f=await reservedAnnual(),prior={...f.payment()};
 for(const change of [{mul_no:'54321',lastPayState:1},{lastPayState:10},{lastMulNo:'54321'},{pay_state:4},
  {hostedCheckout:'starting'},{entitlementReviewRequired:true},{couponSwitchId:'used'}]){
  f.rows.set('paymentOrders/'+f.order.orderId,{...prior,...change});
  await assert.rejects(dateReport.run(f.db,'member',{...prepareDate,nextReport:true,discountConfirmed:1000},f.now+3600000),
   {code:'REPORT_DISCOUNT_CHANGED'});
  assert.equal(f.payment().status,'pending');
  assert.equal((await f.status()).orderId,f.order.orderId);
 }
});
test('discount release requires conditional cancellation, even for deposit, and reconciles racing callbacks',async t=>{
 const keys=['PAYAPP_CANCEL_LINKKEY','PAYAPP_CANCEL_REQUESTKEY'];
 for(const key of keys){
  const previous=process.env[key];
  t.after(()=>{if(previous===undefined)delete process.env[key];else process.env[key]=previous;});
 }
 let respond;
 const cancel=t.mock.method(globalThis,'fetch',async(url,{body})=>{
  assert.equal(body.get('cancelmode'),'ready');
  assert.equal(body.get('mul_no'),'54321');
  return respond();
 });
 for(const state of [1,10]){
  const f=await reservedAnnual(true);
  assert.equal((await f.notify(state,f.provider)).body,'SUCCESS');
  for(const key of keys)delete process.env[key];
  const unavailable=await f.status();
  assert.equal(unavailable.product,annualOrder.CONFIG.product);
  assert.equal(unavailable.releaseReason,'provider-unavailable');
  assert.equal(unavailable.releasable,false);
  const calls=cancel.mock.callCount();
  await assert.rejects(f.release());
  assert.equal(cancel.mock.callCount(),calls);
  for(const key of keys)process.env[key]='fixture';
  assert.equal((await f.status()).releasable,true);
  respond=async()=>({ok:true,text:async()=>'state=0'});
  await assert.rejects(f.release());
  assert.equal(f.payment().status,'pending');
  assert.equal(f.report().state,'pending');
  respond=async()=>{
   if(state===1)await f.notify(8,f.provider);
   return {ok:true,text:async()=>'state=1'};
  };
  assert.equal((await f.release()).ok,true);
  assert.equal(cancel.mock.callCount(),calls+2);
  assert.equal(f.report().orderId,null);
  assert.equal(f.payment().status,'cancelled');
  assert.equal((await f.status()).state,'available');
 }
 const approved=await reservedAnnual();
 await approved.notify(1,approved.provider);
 respond=async()=>{
  await approved.notify(4,approved.provider);
  return {ok:true,text:async()=>'state=0'};
 };
 await assert.rejects(approved.release());
 assert.equal(approved.payment().status,'paid');
 assert.equal(approved.report().ready,true);
 assert.equal((await approved.status()).state,'used');
 const switched=await reservedAnnual();
 await switched.notify(1,switched.provider);
 switched.payment().couponSwitchId='used';
 assert.equal((await switched.status()).releasable,false);
 await assert.rejects(switched.release());
 assert.equal((await switched.status()).state,'reserved');
});
async function switchFixture(config=annualOrder.CONFIG, comparison=annualOrder.comparison,options={}){
 const f=returning(),run=payload=>require('../lib/account-report').run(config,f.db,'member',{comparison,...payload});
 await seohwaTransfer.manage(f.db,'member',{operation:'grant',noticeVersion:seohwaTransfer.NOTICE_VERSION,expectedRevision:0});
 const buy=await run({operation:'prepare',checkout:true,expectedPrice:config.price,...options});
 assert.equal(buy.state,'checkout');
 const path='users/member/'+config.collection+'/'+buy.id;
 const passId=require('node:crypto').randomUUID(),key='users/member/reportCouponPasses/'+passId;
 f.rows.set(key,{product:config.product,state:'available',reportExpiresAt:new Date(Date.now()+86400000)});
 return {...f,buy,path,key,passId,run,pass:()=>f.rows.get(key),order:()=>f.rows.get('paymentOrders/'+buy.orderId),report:()=>f.rows.get(path),
   event:{var1:buy.orderId,goodname:buy.name,price:buy.price,mul_no:'12345',payurl:'https://payapp.kr/test'},
   use:(extra={})=>run({operation:'coupon-open',passId,switchToPass:true,...extra})};
}
async function discountCode(f,now=Date.now()){
 const admin={uid:'admin',email:require('../lib/admin-access').ADMIN_EMAIL,email_verified:true,signInProvider:'google.com'};
 const request={action:'issue',product:benefit.discountProduct,requestId:require('crypto').randomUUID()};
 await assert.rejects(wallet.run(f.db,{uid:'member'},request),{code:'FORBIDDEN'});
 const {code}=await wallet.run(f.db,admin,request,()=>now);
 const redeem=uid=>wallet.run(f.db,{uid},{action:'redeem',code},()=>now);
 const {pass}=await redeem('member');
 assert.equal((await redeem('member')).alreadyRedeemed,true);
 f.rows.set('users/other',{});
 await assert.rejects(redeem('other'),{code:'COUPON_UNAVAILABLE'});
 return {...pass,redeemAgain:()=>redeem('member')};
}
test('a registered discount is never a free pass and the first paid purchase still earns the separate thank-you offer',async()=>{
 const f=fixture();
 f.rows.set('siteSettings/checkout',{enabled:true});
 const pass=await discountCode(f);
 const list=()=>wallet.run(f.db,{uid:'member'},{action:'wallet',nextReport:true});
 assert.deepEqual((await list()).passes,[]);
 const buy=extra=>dateReport.run(f.db,'member',{...prepareDate,nextReport:true,...extra});
 await assert.rejects(buy({operation:'coupon-open',passId:pass.couponId}),{code:'REPORT_COUPON_UNAVAILABLE'});
 const quote=await buy({});
 assert.deepEqual(quote,{state:'next-discount',amount:1000,price:4900,discountPassId:pass.couponId});
 for(const discountPassId of ['fake',undefined])await assert.rejects(buy({discountConfirmed:1000,discountPassId}),{code:'REPORT_DISCOUNT_CHANGED'});
 const confirm={discountConfirmed:1000,discountPassId:pass.couponId};
 const order=await buy(confirm);
 assert.equal(order.price,4900);
 assert.equal((await list()).nextReport.state,'reserved');
 const callback={var1:order.orderId,price:4900,goodname:order.name,mul_no:'1288888'};
 assert.equal((await f.notify(4,{...callback,price:3900})).body,'INVALID_PRICE');
 for(let n=0;n<2;n++)assert.equal((await f.notify(4,callback)).body,'SUCCESS');
 assert.equal((await pass.redeemAgain()).pass.state,'used');
 assert.deepEqual((await list()).nextReport,{state:'available',amount:1000});
 assert.equal((await f.notify(9,callback)).body,'SUCCESS');
 assert.equal((await pass.redeemAgain()).pass.state,'available');
 assert.equal((await list()).nextReport.discountPassId,pass.couponId);
 assert.equal((await list()).nextReport.automatic,'none');
});
test('code priority, expiry, reservation cancellation and next code survive simultaneous requests',async()=>{
 const f=returning();
 const first=await discountCode(f,Date.now()-60000),second=await discountCode(f);
 const list=now=>wallet.run(f.db,{uid:'member'},{action:'wallet',nextReport:true},()=>now);
 assert.equal((await list(first.expiresAtMs)).nextReport.discountPassId,second.couponId);
 assert.deepEqual((await list(second.expiresAtMs)).nextReport,{state:'available',amount:1000});
 const payload={...prepareDate,nextReport:true,discountConfirmed:1000,discountPassId:first.couponId};
 const buy=()=>dateReport.run(f.db,'member',payload);
 const [a,b]=await Promise.all([buy(),buy()]);
 assert.equal(a.state,'checkout');assert.equal(b.state,'pending');
 await wallet.run(f.db,{uid:'member'},{action:'release-next-report',orderId:a.orderId});
 const replacement=await buy();
 assert.notEqual(replacement.orderId,a.orderId);
 assert.equal((await f.notify(4,{var1:replacement.orderId,price:4900,goodname:replacement.name,mul_no:'1288889'})).body,'SUCCESS');
 const offer=(await list(Date.now())).nextReport;
 assert.equal(offer.discountPassId,second.couponId);
 assert.equal(offer.automatic,'available');
 assert.equal(offer.codes.length,1);
});
test('a newly registered code may replace a same-price pending order only with confirmation and confirmed cancellation',async t=>{
 for(const key of ['PAYAPP_CANCEL_LINKKEY','PAYAPP_CANCEL_REQUESTKEY']){
  const previous=process.env[key];
  t.after(()=>{if(previous===undefined)delete process.env[key];else process.env[key]=previous;});
  process.env[key]='fixture';
 }
 let onCancel;
 const cancel=t.mock.method(globalThis,'fetch',async(url,{body})=>{
  assert.equal(body.get('cancelmode'),'ready');
  assert.equal(body.get('mul_no'),'543210');
  return {ok:true,text:async()=>onCancel()};
 });
 for(const mode of ['unissued','refused','success','race','old-price']){
  const f=fixture();
  f.rows.set('siteSettings/checkout',{enabled:true});
  const prepare=extra=>dateReport.run(f.db,'member',{...prepareDate,nextReport:true,canReplaceUnpaid:true,allowResume:true,...extra});
  const order=await prepare({});
  const event={var1:order.orderId,price:5900,goodname:order.name,mul_no:'543210'};
  if(mode!=='unissued')assert.equal((await f.notify(1,event)).body,'SUCCESS');
  if(mode==='old-price')f.rows.get('paymentOrders/'+order.orderId).amount=3900;
  const pass=await discountCode(f);
  const calls=cancel.mock.callCount();
  const change=await prepare({});
  assert.equal(cancel.mock.callCount(),calls);
  if(mode==='old-price'){
    assert.notEqual(change.state,'next-discount');
    continue;
  }
  assert.equal(change.replaceUnpaidId,order.orderId);
  assert.equal(change.price,4900);
  onCancel=async()=>{
   if(mode==='race')assert.equal((await f.notify(4,event)).body,'SUCCESS');
   return mode==='refused'?'state=0':'state=1';
  };
  const replace=()=>prepare({replaceUnpaidId:order.orderId,discountConfirmed:1000,discountPassId:pass.couponId});
  if(mode==='refused'){
   await assert.rejects(replace(),{code:'REPORT_PAYMENT_CANCEL_UNCONFIRMED'});
   assert.equal((await benefit.status(f.db,'member')).state,'available');
  }else{
   const replacement=await replace();
   if(mode==='race'){
    assert.equal(replacement.state,'ready');
    assert.equal((await benefit.status(f.db,'member')).state,'available');
   }else{
    assert.equal(replacement.price,4900);
    assert.equal(f.rows.get('paymentOrders/'+order.orderId).status,'cancelled');
    assert.equal((await benefit.status(f.db,'member')).state,'reserved');
   }
  }
  assert.equal(cancel.mock.callCount(),calls+Number(mode!=='unissued'));
 }
});
const welcomeStart=Date.parse('2026-12-28T21:33:00+09:00');
function newcomer(time=welcomeStart){
 const f=fixture({joined:{toMillis:()=>time}});
 f.rows.set('siteSettings/checkout',{enabled:true});
 return f;
}
const signup=require('../lib/signup-discount');
function mockNewAccount(t){
 return t.mock.method(signup,'lookup',async uid=>({uid,metadata:{creationTime:new Date(welcomeStart).toISOString()}}));
}
test('signup coupon checks immutable signup time, not profile edits, and takes priority without stacking',async t=>{
 mockNewAccount(t);
 const read=async f=>(await wallet.run(f.db,{uid:'member'},{action:'wallet',nextReport:true},()=>welcomeStart+60000)).nextReport;
 const old=newcomer(welcomeStart-1);
 old.rows.get('users/member').createdAt=welcomeStart+100;
 assert.equal((await read(old)).state,'none');
 assert.equal((await read(newcomer(welcomeStart+90000))).state,'none');
 const f=newcomer();
 assert.equal((await read(f)).amount,2000);
 const pass=await discountCode(f,welcomeStart);
 const offer=await read(f);
 assert.equal(offer.amount,2000);
 assert.equal(offer.codes[0].couponId,pass.couponId);
 const buy=payload=>dateReport.run(f.db,'member',{...prepareDate,nextReport:true,...payload},welcomeStart+60000);
 const quote=await buy({discountConfirmed:3000});
 assert.deepEqual(quote,{state:'next-discount',amount:2000,price:3900});
 await assert.rejects(buy({discountConfirmed:2000,discountPassId:pass.couponId}),{code:'REPORT_DISCOUNT_CHANGED'});
 const orders=await Promise.allSettled([buy({discountConfirmed:2000}),buy({discountConfirmed:2000})]);
 const success=orders.filter(r=>r.value?.state==='checkout');
 assert.equal(success.length,1);
 const buy1=success[0].value;
 assert.equal((await read(f)).state,'reserved');
 assert.equal((await read(f)).amount,2000);
 const cb={var1:buy1.orderId,goodname:buy1.name,mul_no:'8527346',price:3900};
 assert.equal((await f.notify(4,cb)).body,'SUCCESS');
 assert.equal((await read(f)).discountPassId,pass.couponId);
 assert.equal((await read(f)).automatic,'available');
});
test('signup discount follows all 8 checkout types through pending, approval, duplicate and full refund',async t=>{
 mockNewAccount(t);
 const cases=[[annualOrder.CONFIG,annualOrder.comparison],[dateReport.CONFIG,dateComparison],
   [require('../lib/relationship-report').CONFIG,{first:0,second:4}],[eunwol.CONFIG,eunwolInput],
   ...[...seohwa.reports.values()].map(service=>[service.CONFIG,seohwaComparison])];
 assert.equal(cases.length,8);
 for(const [config,comparison] of cases){
   const f=newcomer();
   await seohwaTransfer.manage(f.db,'member',{operation:'grant',noticeVersion:seohwaTransfer.NOTICE_VERSION,expectedRevision:0});
   const price=config.price-2000,now=welcomeStart+60000;
   const run=extra=>require('../lib/account-report').run(config,f.db,'member',
     {operation:'prepare',comparison,checkout:true,nextReport:true,expectedPrice:config.price,...extra},now);
   assert.deepEqual(await run({}),{state:'next-discount',amount:2000,price});
   const buy=await run({discountConfirmed:2000});
   assert.equal(buy.price,price);
   const cb={var1:buy.orderId,goodname:buy.name,price,mul_no:'329134',payurl:'https://payapp.kr/test'};
   assert.equal((await f.notify(1,cb)).body,'SUCCESS');
   const pending=await run({allowResume:true});
   assert.equal(pending.discount,2000);
   assert.equal(pending.price,price);
   assert.equal((await f.notify(4,{...cb,price:price+1000})).body,'INVALID_PRICE');
   for(let i=0;i<2;i++)assert.equal((await f.notify(4,cb)).body,'SUCCESS');
   assert.equal(f.rows.get('stats/counters').revenue,price);
   assert.equal((await benefit.status(f.db,'member',null,null,now)).amount,1000);
   assert.equal((await f.notify(9,cb)).body,'SUCCESS');
   assert.equal((await benefit.status(f.db,'member',null,null,now)).amount,2000);
 }
});
test('verified account evidence prevents repeat signup claims across providers, profile restoration and rejoining',async t=>{
 const f=newcomer(),now=welcomeStart+30000;
 const google={metadata:{creationTime:new Date(welcomeStart).toISOString()},email:'Member@Example.invalid',emailVerified:true,providerData:[{providerId:'google.com',uid:'stable-id'}]};
 const account=mockNewAccount(t);
 account.mock.mockImplementation(async uid=>uid==='member'?google:{metadata:google.metadata});
 const other=uid=>signup.check(f.db,uid,null,{exists:true,createTime:welcomeStart},now,order=>['pending','paid'].includes(order.status));
 const buy=extra=>dateReport.run(f.db,'member',{...prepareDate,nextReport:true,...extra},now);
 const first=await buy({discountConfirmed:2000});
 const row=f.rows.get('paymentOrders/'+first.orderId);
 assert.equal(row.signupCouponKeys.length,3);
 assert.doesNotMatch(JSON.stringify(row),/stable-id|example.invalid/i);
 assert.equal([...f.rows.keys()].filter(k=>k.startsWith('signupCouponGuards/')).length,new Set(row.signupCouponKeys.map(k=>k.slice(0,3))).size);
 const uid='kakao_123';
 f.rows.set('users/'+uid,{email:google.email});
 await signup.rememberKakao(f.db,uid,{email:google.email,is_email_verified:false});
 assert.ok(await other(uid));
 await signup.rememberKakao(f.db,uid,{email:google.email.toLowerCase(),is_email_verified:true});
 assert.equal(await other(uid),undefined);
 assert.equal((await f.notify(4,{var1:first.orderId,goodname:first.name,price:3900,mul_no:'807755'})).body,'SUCCESS');
 assert.equal(await other(uid),undefined);
 account.mock.mockImplementation(async()=>({...google,email:'different@example.invalid'}));
 assert.equal(await other('new-uid'),undefined);
 account.mock.mockImplementation(async()=>({metadata:{creationTime:new Date(welcomeStart-1).toISOString()}}));
 assert.equal(await other('restored'),undefined);
});
test('catalogue migration protects checkout, coupon reservations, callbacks and historical refunds',async()=>{
 const cases=[[annualOrder.CONFIG,annualOrder.comparison,6900,9900],[dateReport.CONFIG,dateComparison,3900,5900],
   [require('../lib/relationship-report').CONFIG,{first:0,second:4},4900,7900],[eunwol.CONFIG,eunwolInput,5900,6900],
   ...[...seohwa.reports.entries()].map(([id,service])=>[service.CONFIG,seohwaComparison,5900,id==='dogyeom'?9900:8900])];
 assert.equal(cases.length,8);
 for(const [config,comparison,oldPrice,currentPrice] of cases){
   const f=returning();
   await seohwaTransfer.manage(f.db,'member',{operation:'grant',noticeVersion:seohwaTransfer.NOTICE_VERSION,expectedRevision:0});
   const existingOrders=[...f.rows.keys()].filter(key=>key.startsWith('paymentOrders/'));
   const prepare=expectedPrice=>require('../lib/account-report').run(config,f.db,'member',
     {operation:'prepare',comparison,checkout:true,expectedPrice,nextReport:true});
   for(const price of [undefined,oldPrice,currentPrice-1000])
     await assert.rejects(prepare(price),{code:'REPORT_PRICE_CHANGED'});
   assert.deepEqual(await prepare(currentPrice),{state:'next-discount',price:currentPrice-1000,amount:1000});
   const code=await discountCode(f);
   assert.equal((await prepare(currentPrice)).discountPassId,code.couponId);
   assert.deepEqual([...f.rows.keys()].filter(key=>key.startsWith('paymentOrders/')),existingOrders);
   const issued=await require('../lib/account-report').run(config,f.db,'member',
     {operation:'prepare',comparison,checkout:true,expectedPrice:currentPrice,nextReport:true,discountPassId:code.couponId,discountConfirmed:1000});
   assert.equal(issued.price,currentPrice-1000);
   assert.equal(f.rows.get('paymentOrders/'+issued.orderId).discountPassId,code.couponId);
   for(const discount of [0,1000]){
     const saved=await switchFixture(config,comparison,discount?{nextReport:true,discountConfirmed:1000}:{});
     assert.equal(saved.buy.price,currentPrice-discount);
     const order=saved.order();
     order.amount=oldPrice-discount;
     if(discount){
       assert.equal(benefit.accepts(config,order),false);
       order.listPrice=oldPrice;
     }
     const event={...saved.event,price:order.amount};
     assert.equal((await saved.notify(1,event)).body,'SUCCESS');
     const previous=await saved.run({operation:'prepare',checkout:true,expectedPrice:currentPrice,allowResume:true});
     assert.equal(previous.state,'resume');
     assert.equal(previous.price,oldPrice-discount);
     assert.equal((await saved.notify(4,saved.event)).body,'INVALID_PRICE');
     assert.equal((await saved.notify(4,event)).body,'SUCCESS');
     assert.equal((await saved.notify(4,event)).body,'SUCCESS');
     assert.equal(saved.rows.get('stats/counters').revenue,oldPrice-discount);
     assert.equal((await saved.notify(9,event)).body,'SUCCESS');
     assert.equal(saved.rows.get('stats/counters').revenue,0);
   }
 }
});
function simulateCancellation(t,respond){
 for(const name of ['PAYAPP_CANCEL_LINKKEY','PAYAPP_CANCEL_REQUESTKEY']){
   const value=process.env[name];
   t.after(()=>{if(value===undefined)delete process.env[name];else process.env[name]=value;});
   if(respond)process.env[name]='fixture';else delete process.env[name];
 }
 return t.mock.method(globalThis,'fetch',async(_,init)=>{
   assert.equal(init.body.get('cancelmode'),'ready');
   assert.equal(init.body.get('mul_no'),'12345');
   return respond();
 });
}
test('a valid coupon opens each report immediately on an outstanding request or deposit, even without cancel keys',async t=>{
 const net=simulateCancellation(t);
 for(const [config,comparison] of [[annualOrder.CONFIG,annualOrder.comparison],[dateReport.CONFIG,dateComparison],
   [require('../lib/relationship-report').CONFIG,{first:0,second:4}],[eunwol.CONFIG,eunwolInput],
   ...[...seohwa.reports.values()].map(x=>[x.CONFIG,seohwaComparison])]){
  for(const state of [1,10]){
   const f=await switchFixture(config,comparison);
   assert.equal((await f.notify(state,f.event)).body,'SUCCESS');
   await assert.rejects(f.use({switchToPass:false}));
   assert.equal(f.pass().state,'available');
   const calls=await Promise.all([f.use(),f.use()]);
   assert.ok(calls.every(x=>x.state==='ready'&&x.id===f.buy.id));
   assert.equal(f.order().couponSwitchId,f.passId);
   assert.equal(f.order().resumeUrl,null);
   assert.equal(f.pass().state,'used');
   assert.equal(f.report().replacesOrderId,f.buy.orderId);
   assert.equal((await f.run({operation:'prepare',checkout:true,allowResume:true})).state,'ready');
   assert.notEqual((await f.notify(1,f.event)).body,'SUCCESS');
   assert.equal((await f.notify(state===1?8:32,f.event)).body,'SUCCESS');
   assert.equal((await f.run({operation:'open',id:f.buy.id})).state,'ready');
   assert.equal(f.pass().state,'used');
   assert.equal(f.rows.has('stats/counters'),false);
  }
 }
 assert.equal(net.mock.callCount(),0);
});
test('a verified late payment restores the exact pass once and preserves the report and chat history',async t=>{
 simulateCancellation(t,async()=>({ok:true,text:async()=>'state=0'}));
 for(const [config,comparison] of [[annualOrder.CONFIG,annualOrder.comparison],[dateReport.CONFIG,dateComparison],
  [require('../lib/relationship-report').CONFIG,{first:0,second:4}],[seohwa.reports.get('dogyeom').CONFIG,seohwaComparison]]){
  const f=await switchFixture(config,comparison);
  await f.notify(10,f.event);
  await f.use();
  const original=f.pass().reportExpiresAt;
  const annualKey='newyearReports/'+require('../lib/newyear-report').reportId('member');
  const initialGrant=await annualOrder.grant(f.db,'member');
  if(initialGrant)f.rows.set(annualKey,{ownerUid:'member',standalonePurchase:true,couponGrantId:f.passId,reportExpiresAt:original,status:'ready',report:{title:'preserved'}});
  f.report().questionsUsed=2;
  const before=JSON.stringify(f.report().report);
  for(const patch of [{price:1},{linkval:'invalid'},{mul_no:'55556'}]){
   assert.notEqual((await f.notify(4,{...f.event,...patch})).body,'SUCCESS');
   assert.equal(f.pass().state,'used');
  }
  assert.equal((await f.notify(4,f.event)).body,'SUCCESS');
  assert.equal(f.order().entitlementGranted,true);
  assert.equal(f.report().paidOrderId,f.buy.orderId);
  assert.equal(f.report().questionsUsed,2);
  assert.equal(JSON.stringify(f.report().report),before);
  assert.equal(f.pass().state,'available');
  assert.equal(f.pass().reportId,null);
  assert.equal(+f.pass().reportExpiresAt,+original);
  if(initialGrant){
   const updated=await annualOrder.grant(f.db,'member');
   assert(annualOrder.sameGrant(updated,initialGrant));
   assert.equal(f.rows.get(annualKey).purchaseOrderId,f.buy.orderId);
   assert.equal(+f.rows.get(annualKey).reportExpiresAt,updated.expiresAtMs);
   assert.equal(f.rows.get(annualKey).report.title,'preserved');
  }
  f.pass().state='used';f.pass().reportId='another';
  await f.notify(4,f.event);
  assert.equal(f.pass().reportId,'another');
  assert.equal(f.rows.get('stats/counters').purchases,1);
  assert.equal(f.rows.get('stats/counters').revenue,f.buy.price);
 }
});
test('payment approved during an unpaid cancellation wins, invalid passes cannot affect payment',async t=>{
 const f=await switchFixture();
 const net=simulateCancellation(t,async()=>{
  await f.notify(4,f.event);
  return {ok:true,text:async()=>'state=0'};
 });
 await f.notify(1,f.event);
 for(const patch of [{state:'used'},{product:'other'},{reportExpiresAt:new Date(1)}]){
  const valid=f.pass();
  f.rows.set(f.key,{...valid,...patch});
  await assert.rejects(f.use(),{code:'REPORT_COUPON_UNAVAILABLE'});
  f.rows.set(f.key,valid);
 }
 assert.equal(net.mock.callCount(),0);
 assert.equal((await f.use()).state,'ready');
 assert.equal(net.mock.callCount(),1);
 assert.equal(f.pass().state,'available');
 assert.equal(f.order().status,'paid');
 assert.equal(f.report().paidOrderId,f.buy.orderId);
});
test('a late hosted checkout response cannot restore a link or discount after a switch',async t=>{
 simulateCancellation(t);
 const f=await switchFixture(annualOrder.CONFIG,annualOrder.comparison,{hostedCheckout:true,nextReport:true,discountConfirmed:1000});
 await f.use();
 const result=await require('../lib/annual-hosted-checkout')(f.db,'member',f.buy,async()=>({ok:true,text:async()=>'state=1&mul_no=12345&payurl=https://payapp.kr/test'}));
 assert.equal(result.state,'owned');
 assert.equal(f.order().mul_no,'12345');
 assert.equal(f.order().resumeUrl,null);
 assert.equal((await benefit.status(f.db,'member')).state,'reserved');
 const other=extra=>dateReport.run(f.db,'member',{...prepareDate,nextReport:true,allowHeldPrice:true,...extra});
 const quote=await other();
 assert.deepEqual(quote,{state:'discount-held',heldOrderId:f.buy.orderId,price:5900});
 const consent={heldOrderId:quote.heldOrderId,confirmedPrice:quote.price};
 await assert.rejects(other({...consent,confirmedPrice:2900}),{code:'REPORT_DISCOUNT_CHANGED'});
 await assert.rejects(other({...consent,heldOrderId:'other'}),{code:'REPORT_DISCOUNT_CHANGED'});
 const bought=await other(consent);
 assert.equal(bought.state,'checkout');
 assert.equal(bought.price,5900);
 assert.equal((await benefit.status(f.db,'member')).orderId,f.buy.orderId);
 assert.equal((await f.notify(8,f.event)).body,'SUCCESS');
 assert.equal((await benefit.status(f.db,'member')).state,'available');
});
