const test=require('node:test');
const assert=require('node:assert/strict');
const {reports}=require('../lib/seohwa-report');
const {repairStoredClashes}=require('../lib/wealth-report-calendar');
const service=reports.get('dogyeom');
const profile={y:1990,m:1,d:1,calType:'solar',hourValue:'14',gender:'female'};

test('monthly spending cautions identify only the natal pillars in a verified clash',()=>{
  const seen=new Set();
  for(let i=0;i<48;i++){
    const input={...profile,y:profile.y-i%31,m:1+i%12,d:1+i%28,hourValue:i%2?'unknown':'14'};
    const {calendar}=service.calculate({profile:input,choice:1});
    for(const row of calendar.rows){
      const hits=row.relations.filter(link=>/^(월지|일지) .·월운지 . 충$/.test(link));
      const labels=hits.map(link=>link.slice(0,2));
      seen.add(labels.join(','));
      assert.equal(row.caution.includes('충으로 작용해요'),Boolean(hits.length));
      if(!hits.length)continue;
      for(const label of ['월지','일지']){
        const slot=label==='월지'?'month':'day';
        assert.equal(row.caution.includes(label+'('+calendar.pillars[slot]?.[1]+')'),labels.includes(label));
      }
      assert(row.caution.includes('월운 지지('+row.ganZhi[1]+')'));
    }
  }
  assert(seen.has('월지')&&seen.has('일지')&&[...seen].some(label=>label.includes(',')));
});

test('a paid saved report repairs the known June error on reopen without a write or AI request',async()=>{
  const report=service.calculate({profile,choice:1});
  const row=report.calendar.rows[5], old='태어난 날과 월운의 지지(寅·午)가 서로 맞서는 충이에요.';
  assert(row.relations.includes('월지 子·월운지 午 충'));
  const corrected=row.caution;
  assert(corrected.includes('월지(子)에 월운 지지(午)가 충으로 작용해요.'));
  row.caution=old+' 이달의 다른 내용은 그대로예요.';
  report.body=[{title:'돈이 새기 쉬운 시기',highlight:old,paragraphs:['6월을 보면 '+old,'기존 문장도 보관해요.']}];
  const uid='fixture',id='7'.repeat(64),orderId='paid-test';
  const records=new Map([
    ['users/'+uid+'/'+service.CONFIG.collection+'/'+id,{ready:true,paidOrderId:orderId,report}],
    ['paymentOrders/'+orderId,{uid,product:service.CONFIG.product,amount:service.CONFIG.price,[service.CONFIG.orderKey]:id,status:'paid',pay_state:4,mul_no:'fixture',entitlementGranted:true}]
  ]);
  const ref=key=>({get:async()=>({data:()=>records.get(key)}),collection:name=>({doc:sub=>ref(key+'/'+name+'/'+sub)})});
  const db={collection:name=>({doc:sub=>ref(name+'/'+sub)})};
  const result=await service.generate(db,uid,id,{fetchImpl:()=>assert.fail('unnecessary generation')});
  assert.equal(result.state,'ready');
  assert.deepEqual(result.report.calendar.ranking,report.calendar.ranking);
  assert.match(result.report.body[0].highlight,/월지\(子\)에 월운 지지\(午\)/);
  assert(!JSON.stringify(result.report).includes(old));
  assert.equal(result.report.body[0].paragraphs[1],'기존 문장도 보관해요.');
  assert(row.caution.includes(old)&&report.body[0].highlight===old);
  const repaired=repairStoredClashes(report);
  assert.strictEqual(repairStoredClashes(repaired),repaired);
});
