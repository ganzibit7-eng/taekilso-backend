'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {createTrial,selectMonth}=require('../lib/newyear-trial');
const {NOTICE_VERSION}=require('../lib/ai-transfer-consent');

const profile={name:'Fixture name',y:1990,m:1,d:1,hourValue:'unknown'};
const start=Date.parse('2026-12-01T13:00:00+09:00');
const generate={operation:'generate',profile,topic:'수입·자산'};

test('trial selection uses computed birth pillars and omits unknown hour and raw profile',()=>{
  const a=selectMonth(profile,generate.topic,start);
  const b=selectMonth({...profile,y:1994,m:6,d:15},generate.topic,start);
  assert.notEqual(a.month,b.month);
  assert.equal(a.pillars.hour,undefined);
  assert.ok(!JSON.stringify(a).includes('Fixture name'));
  assert.ok(!JSON.stringify(a).includes('1990'));
  assert.equal(a.period.monthGanZhi,'庚戌');
});

function setup(){
  const records=new Map(),agreed={aiTransferConsent:{version:NOTICE_VERSION,state:'granted',revision:1}};
  records.set('users/a',agreed);
  records.set('users/b',agreed);
  records.set('users/c',{});
  const ref=path=>({path,collection:name=>({doc:id=>ref(path+'/'+name+'/'+id)}),
    get:async()=>({exists:records.has(path),data:()=>records.get(path)})});
  let transaction=Promise.resolve();
  const db={collection:name=>({doc:id=>ref(name+'/'+id)}),runTransaction(fn){
    const run=transaction.then(()=>fn({get:r=>r.get(),set:(r,data)=>records.set(r.path,data)}));
    transaction=run.catch(()=>{});return run;
  }};
  let now=start,calls=0,release;
  const waiting=new Promise(resolve=>{release=resolve;});
  const handler=createTrial({db,authenticate:async req=>req.uid?{uid:req.uid}:null,now:()=>now,
    generate:async()=>{calls++;await waiting;return {title:'제목',reading:'풀이',action:'실천'};}});
  async function request(uid,body){
    const response={setHeader(){},status(code){this.code=code;return this;},json(payload){return {code:this.code,...payload};}};
    return handler({uid,body},response);
  }
  return {request,records,release,calls:()=>calls,at:value=>{now=Date.parse(value);}};
}

test('account trial reserves once during concurrent requests and reopens without a provider call',async()=>{
  const qa=setup();
  assert.equal((await qa.request(null,generate)).code,401);
  assert.equal((await qa.request('c',generate)).error,'AI_TRANSFER_CONSENT_REQUIRED');
  const first=qa.request('a',generate);
  while(!qa.calls())await new Promise(resolve=>setImmediate(resolve));
  assert.equal((await qa.request('a',generate)).status,'pending');
  assert.equal((await qa.request('b',{operation:'status'})).status,'available');
  qa.release();
  const issued=await first;
  assert.equal(issued.status,'ready');
  assert.equal(qa.calls(),1);
  assert.equal(qa.records.get('newyearTrialCampaigns/2027-2026-12').attempts,1);
  assert.deepEqual(await qa.request('a',{...generate,topic:'연애·결혼'}),issued);
  qa.at('2026-12-10T00:00:00+09:00');
  assert.deepEqual(await qa.request('a',{operation:'status'}),issued);
  qa.records.set('newyearTrialCampaigns/2027-2026-12',{attempts:1000});
  assert.equal((await qa.request('b',generate)).status,'monthly-limit');
  qa.at('2027-01-01T00:00:00+09:00');
  assert.equal((await qa.request('b',generate)).status,'ready');
  assert.deepEqual(await qa.request('a',{operation:'status'}),issued);
  assert.equal(qa.calls(),2);
});
