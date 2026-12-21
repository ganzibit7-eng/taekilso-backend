'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {Solar,LunarUtil}=require('lunar-javascript');
const {buildDecisionGuide,savedDecisionGuide}=require('../lib/newyear-decision-guide');
const {calculate}=require('../lib/newyear-calculation');
const {reports}=require('../lib/seohwa-report');
const {calc}=require('../lib/relationship-report-periods');
const {featured}=require('../lib/paid-brief');
const {scene}=require('../lib/brief-scenes');
const {contacts}=require('../lib/reading-patterns');
const profile={y:1990,m:1,d:1,gender:'female',hourValue:'unknown',calType:'solar'};
function check(brief,past=true){
  assert.equal(brief.rows.length,5);
  assert.ok(brief.rows.every(row=>row.label&&row.text));
  assert.doesNotMatch(JSON.stringify(brief),/undefined|NaN|목와|화이 |토이 |수이 /);
  if(past)assert.deepEqual(brief.history.map(v=>v.label),['2024년','2025년','2026년']);
  else assert.ok(!brief.history);
}
test('new annual edition uses known pillars only and never changes the archived monthly guide',()=>{
 const input=calculate(profile);
 const get=n=>savedDecisionGuide({calculation:input,generationMetrics:{promptVersion:'x-annual.'+n}});
 assert.deepEqual(get(28),buildDecisionGuide(input,{linked:false}));
 assert.deepEqual(get(29),get(30));
 const guide=get(30);
 check(guide.brief);
 assert.equal(guide.areas[1].windows[0].month,1);
 assert.equal(get(28).areas[1].windows[0].month,10);
 assert.doesNotMatch(JSON.stringify(guide),/시지 |시간 [甲乙丙丁戊己庚辛壬癸]/);
 for(const area of guide.areas)for(const row of area.windows){
   const terms=input.months[row.month-1].segments.find(s=>s.from.startsWith(row.from));
   assert.deepEqual(row.links||[],contacts(input.pillars,terms.monthGanZhi).flatMap(x=>x.facts));
 }
});
test('all four paid topics inherit the order of the displayed calendar and the selected concern',()=>{
 for(const [id,svc] of reports){
   const seed=svc.calculate({profile,choice:0});
   assert.equal(seed.brief,undefined);
   const date=calculate(profile).profile.date;
   const p=seed.calendar?null:calc(Solar,LunarUtil,seed.context.pillars,date,profile,id);
   const b=featured(id,seed,p,seed.calendar,date);
   check(b);
   const expected=p?p.highlights.map(h=>h.rows[0].month):[seed.calendar.ranking.opportunity[0],seed.calendar.ranking.expense[0]];
   assert.deepEqual(b.rows.filter(r=>r.label.includes('월 ·')).map(r=>parseInt(r.label)),expected);
   assert.notEqual(b.rows[1].text,featured(id,{...seed,choice:1},p,seed.calendar,date).rows[1].text);
   assert.notEqual(scene(id,'open','정재'),scene(id,'open','식신'));
   assert.ok(!b.rows.some(r=>r.text.includes('undefined')));
 }
});
test('relationship questions follow the order of the supplied day pillars',()=>{
 const pair=require('../lib/relationship-report');
 const a=pair.calculate({first:4,second:1}).brief,b=pair.calculate({first:1,second:4}).brief;
 check(a);
 assert.notDeepEqual(a.history,b.history);
 assert.notEqual(a.rows[0].text,b.rows[0].text);
});
test('date reports use only submitted dates and omit invented birth history',()=>{
 const dates=require('../lib/date-report');
 for(const event of ['결혼식','이사','개업','계약체결']){
   const r=dates.calculate({event,days:['2027-03-04','2027-04-10','2027-04-19'],mine:'금',partner:'화'});
   check(r.brief,false);
   assert.ok(r.brief.rows[0].text.includes(r.candidates[0].day.replaceAll('-','.')));
   assert.ok(r.brief.rows[0].text.includes(r.candidates[0].points+'점'));
 }
});
