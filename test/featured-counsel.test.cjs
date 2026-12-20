'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {reports}=require('../lib/seohwa-report');
const {all}=require('../lib/featured-report-core');
const {consultationPlan,unsupportedAdvice,readerVoice,instructions}=require('../lib/featured-counsel');
const {cases}=require('./reading-guidance.test.cjs');
const pair=require('../lib/relationship-report');
const dates=require('../lib/date-report');

test('only the chosen example varies for one chart, and the paid guide inherits verified clues',()=>{
  for(const reading of all){
    const leads=new Set(),plans=new Set();
    for(const profile of cases){
      const base=reports.get(reading.id).calculate({profile,choice:0});
      leads.add(base.first.highlight);
      const examples=new Set();
      for(let choice=0;choice<reading.stories.length;choice++){
        const item=reading.id==='dogyeom'?reading.first(base.context,choice):require('../lib/topic-report-content').first(reading,base.context,choice);
        const plan=consultationPlan(reading.id,{...base,choice});
        assert.equal(item.highlight,base.first.highlight);
        assert.equal(item.sections.length,2);
        assert.equal(item.basis[0].id,plan.clues[0]);
        assert.ok(plan.clues.every(id=>base.context.readings.some(r=>r.id===id)));
        assert.equal(new Set(plan.questions).size,5);
        assert.doesNotMatch(plan.questions.join(' '),/undefined|NaN/);
        assert.doesNotMatch(JSON.stringify(item),/undefined|NaN/);
        examples.add(item.sections.map(s=>s.text).join(' '));
        plans.add(plan.interest);
      }
      assert.equal(examples.size,reading.stories.length);
    }
    assert.equal(plans.size,reading.stories.length);
    assert.ok(leads.size>=7);
  }
});
test('same concern uses both first-chapter signals without changing the free conclusion',()=>{
  for(const [id,service] of reports){
    const plans=[cases[0],{...cases[8],gender:'male'},cases[2]].map(profile=>{
      const base=service.calculate({profile,choice:0});
      return consultationPlan(id,{...base,choice:0});
    });
    assert.equal(new Set(plans.map(p=>p.interest)).size,1);
    for(const index of [0,1,2,3,4])assert.equal(new Set(plans.map(p=>p.questions[index])).size,3,id);
  }
});
test('a narrator title cannot turn into the reader name in paid prose',()=>{
  for(const name of ['서화','도겸','이준','무진']){
    assert.equal(readerVoice(name+'님이 정한 범위'), '고객님이 정한 범위');
    assert.equal(readerVoice('무토 일간인 '+name+' 님은 제안을 엮어요.'),'무토 일간인 고객님은 제안을 엮어요.');
  }
  const facts='무진 대운과 무진년, 도겸의 재물운 리포트, 서화의 풀이';
  assert.equal(readerVoice(facts),facts);
  assert.match(instructions,/독자 이름은 주어지지/);
});
test('contact boundaries and ungrounded predictions are protected',()=>{
 for(const s of ['거절해도 한 번 더 연락하세요.','답이 없더라도 계속 보내세요.','상대는 아직 나를 그리워해요.','귀인운이 가장 강해요.','무조건 승진합니다.'])assert.ok(unsupportedAdvice(s,'ijun'),s);
 for(const s of ['답이 없다면 다시 보내지 마세요.','그날 바로 연락할 필요는 없어요.','면접에서는 맡을 일을 물어봐요.'])assert.ok(!unsupportedAdvice(s,'ijun'),s);
});
test('twelve couple actions use the indicated relation, including identical elements',()=>{
 const same=pair.calculate({first:0,second:0});
 const variations=Array.from({length:60},(_,second)=>pair.calculate({first:0,second}));
 for(const c of same.chapters){
  const actions=new Map();
  for(const item of variations){
   const action=item.chapters.find(ch=>ch.id===c.id).action,relation=item.evidence[c.basis].relation;
   if(actions.has(relation))assert.equal(action,actions.get(relation));
   actions.set(relation,action);
  }
  assert.equal(new Set(actions.values()).size,3);
 }
 assert.ok(!same.summary.includes('상대방은'));
 assert.equal(pair.present(same),same);
});
test('event priorities preserve score order and explain ties without choosing a winner',()=>{
 for(const event of ['결혼식','계약체결','이사','개업']){
  const options={mine:'화',partner:'수',event};
  const days=Array.from({length:28},(_,i)=>'2027-02-'+String(i+1).padStart(2,'0'));
  const rows=days.map(day=>dates.calculate({...options,days:[day,'2027-03-01']}).candidates.find(c=>c.day===day));
  const x=rows.find((row,i)=>rows.slice(i+1).some(r=>r.points===row.points));
  const y=rows.find(row=>row.day!==x.day&&row.points===x.points);
  const report=dates.calculate({...options,days:[y.day,x.day]});
  assert.match(report.summary,/동점/);
  assert.doesNotMatch(report.summary,/가장 높|undefined/);
  assert.equal(report.checklist.length,2);
  assert.deepEqual(report.candidates,[x,y]);
 }
});
