'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {reports}=require('../lib/seohwa-report');
const {names,symbolism,annualSymbols,monthlySymbols,repairStoredWording}=require('../lib/wealth-calendar-wording');
const service=reports.get('dogyeom');
const profile={y:1990,m:1,d:1,calType:'solar',hourValue:'unknown',gender:'female'};
const meanings=Object.fromEntries(Object.keys(names).map(key=>[names[key],symbolism[key]]));
const termsOf=basis=>basis.split(' · ')[0].split('·');

test('the two interpreted positions take Korean particles matching each noun and combine repeated symbols',()=>{
  assert.equal(annualSymbols('반복해서 얻는 대가','새로운 관점과 준비'),'천간에는 반복해서 얻는 대가가, 지지의 주된 기운에는 새로운 관점과 준비가 나타나요.');
  assert.equal(annualSymbols('안정된 기준과 책임','빠른 결단과 부담'),'천간에는 안정된 기준과 책임이, 지지의 주된 기운에는 빠른 결단과 부담이 나타나요.');
  assert.equal(annualSymbols('반복해서 얻는 대가','반복해서 얻는 대가'),'반복해서 얻는 대가가 천간과 지지의 주된 기운에 함께 나타나요.');
  assert.equal(monthlySymbols('정재','정재'),'천간과 지지의 주된 기운에 정재가 함께 나타나요. 두 자리 모두 반복해서 얻는 대가를 뜻해요.');
  assert.equal(monthlySymbols('편관','정재'),'천간의 편관에서는 빠른 결단과 부담을, 지지의 주된 기운인 정재에서는 반복해서 얻는 대가를 읽어요.');
  const {calendar}=service.calculate({profile,choice:1});
  for(const row of [calendar.prior,...calendar.outlook.years]){
    const [top,hidden]=termsOf(row.basis).map(term=>meanings[term]);
    assert(row.talk.endsWith(annualSymbols(top,hidden)));
  }
  for(const row of calendar.rows)assert(row.description.includes(monthlySymbols(...termsOf(row.basis))));
  for(const focus of calendar.focuses)assert.doesNotMatch(focus.reason,/정재이|편재이|겁재이/);
});

test('opening a legacy paid report corrects calendar and quoted lines without writing, regenerating or changing rankings',async()=>{
  const report=service.calculate({profile,choice:1});
  const {prior,outlook,rows,focuses}=report.calendar;
  const captured=structuredClone(report.calendar);
  for(const row of [prior,...outlook.years]){
    const [a,b]=termsOf(row.basis).map(term=>meanings[term]);
    row.talk=row.talk.replace(annualSymbols(a,b),a+'과 '+b+'이 함께 나타나요.');
  }
  for(const row of rows){
    const [a,b]=termsOf(row.basis);
    row.description=row.description.replace(monthlySymbols(a,b),a+'('+meanings[a]+')이 겉에, '+b+'('+meanings[b]+')이 지지의 중심에 있어요.');
  }
  for(const focus of focuses)focus.reason=focus.reason.replace(/(정재|편재|겁재)가 확인돼/,'$1이 확인돼');
  report.body=[{title:'기존 장',highlight:'기존 요약',paragraphs:['기존 문단',rows[0].description]}];
  const before=structuredClone(report);
  const uid='reader',id='1'.repeat(64),orderId='paid';
  const docs=new Map([
    ['users/'+uid+'/'+service.CONFIG.collection+'/'+id,{ready:true,paidOrderId:orderId,report}],
    ['paymentOrders/'+orderId,{uid,product:service.CONFIG.product,amount:service.CONFIG.price,[service.CONFIG.orderKey]:id,status:'paid',pay_state:4,mul_no:'fixture',entitlementGranted:true}]
  ]);
  const ref=key=>({get:async()=>({data:()=>docs.get(key)}),collection:name=>({doc:sub=>ref(key+'/'+name+'/'+sub)})});
  const data=await service.generate({collection:name=>({doc:key=>ref(name+'/'+key)})},uid,id,{fetchImpl:()=>assert.fail('unexpected AI call')});
  assert.equal(data.state,'ready');
  for(const key of ['prior','outlook','rows','focuses','ranking'])assert.deepEqual(data.report.calendar[key],captured[key]);
  assert.deepEqual(data.report.body[0].paragraphs,['기존 문단',captured.rows[0].description]);
  assert.deepEqual(report,before);
  const repaired=repairStoredWording(report);
  assert.strictEqual(repairStoredWording(repaired),repaired);
});
