'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {Solar,LunarUtil}=require('lunar-javascript');
const {reports}=require('../lib/seohwa-report');
const {calc}=require('../lib/relationship-report-periods');
const {chapterTiming}=require('../lib/report-timing-headlines');
const {calculate}=require('../lib/newyear-calculation');
const {build}=require('../lib/consultation-calculation');
const {buildContext}=require('../lib/newyear-context');
const {buildDecisionGuide}=require('../lib/newyear-decision-guide');
const {selectMonth,generateReading}=require('../lib/newyear-trial');
const {MODEL,normalize}=require('../lib/consultation-provider');
const {guidance}=require('../lib/reading-guidance');
const {monthsIn,predicts,trialInvalid,wrongRank}=require('../lib/reading-evidence');
const now=new Date('2026-12-01T00:00:00+09:00');
const cases=[
 [1990,1,1,'unknown'],[1972,8,19,9],[1983,11,6,17],[1997,7,21,3],[2001,5,14,11],
 [2006,2,27,15],[1989,9,4,21],[1964,10,24,19],[1993,2,2,7],[2003,3,15,'unknown'],
 [1998,12,23,13],[1980,6,13,5]
].map(([y,m,d,h],i)=>({y,m,d,hourValue:String(h),calType:'solar',gender:i%2?'male':'female'}));
const instant=s=>Date.parse(s.slice(0,19).replace(' ','T')+'+09:00');
function verify(profile){
 const year=calculate(profile);
 const bundle=build({sajuProfile:profile,message:'2027 신년 리포트'},now,true);
 const ctx=buildContext(bundle);
 const common=Object.fromEntries(Object.entries(ctx.natal.commonPillars).map(([k,v])=>[k,v.ganZhi]));
 assert.deepEqual(common,year.pillars);
 if(profile.hourValue==='unknown')assert.ok(!common.hour);
 const guide=buildDecisionGuide({...year,pillars:common});
 const axes={}, first={};
 for(const area of guide.areas){
   if(area.title==='부동산·이사')continue;
   const seed=selectMonth(profile,area.title,now);
   assert.equal(seed.month,area.windows[0].month);
   assert.equal(seed.evidence,area.windows[0].basis);
   assert.deepEqual(seed.pillars,common);
   assert.equal(seed.period.from.slice(0,16),area.windows[0].from);
 }
 for(const [key,service] of reports){
   const record=service.calculate({profile,choice:0});
   assert.deepEqual(record.context.pillars,common);
   first[key]=record.first.highlight;
   const wealth=record.calendar;
   if(wealth){
     for(const [axis,field,index] of [['opportunity','score',2],['expense','expenseScore',3]]){
       const sorted=[...wealth.rows].sort((a,b)=>b[field]-a[field]||a.month-b.month);
       const expected=sorted.slice(0,3).map(r=>r.month);
       assert.deepEqual(wealth.ranking[axis],expected);
       assert.equal(chapterTiming(key,index,null,wealth).month,expected[0]);
       axes[axis]=expected[0];
     }
     for(const row of wealth.rows){
       const segments=year.months[row.month-1].segments;
       assert.deepEqual(row.segments.map(s=>s.monthGanZhi),segments.map(s=>s.monthGanZhi));
       assert.deepEqual(row.segments.map(s=>s.from),segments.map(s=>s.from));
     }
   }else{
     const p=calc(Solar,LunarUtil,common,year.profile.date,profile,key,{rankVersion:8});
     for(const [axis,index] of [['open',1],['change',3]]){
       const order=p.calendar.filter(r=>r.assessment.axes[axis].score>0)
        .sort((a,b)=>b.assessment.axes[axis].score-a.assessment.axes[axis].score||a.month-b.month)
        .slice(0,3).map(r=>r.month);
       assert.deepEqual(p.highlights.find(h=>h.key===axis).rows.map(r=>r.month),order);
       assert.equal(chapterTiming(key,index,p,null)?.month,order[0]);
       axes[key+axis]=order[0]??null;
     }
     for(const row of p.calendar)assert.equal(row.pair,year.months[row.month-1].segments.reduce((a,b)=>instant(b.untilExclusive)-instant(b.from)>instant(a.untilExclusive)-instant(a.from)?b:a).monthGanZhi);
   }
 }
 const actions=guide.areas.map(x=>x.action);
 assert.equal(new Set(actions).size,5);
 assert.ok(actions.every(a=>!predicts(a)&&!a.includes('undefined')));
 const result={profile,day:common.day,annual:guide.areas.map(a=>a.windows[0].month),axes,first,actions};
 assert.deepEqual(JSON.parse(JSON.stringify(result)),result);
 return result;
}
if(require.main!==module)module.exports={cases,verify};
else {
test('same pillars, seasonal boundaries and independently ordered monthly signals across 12 local charts',()=>{
 const rows=cases.map(verify);
 for(const axis of Object.keys(rows[0].axes))assert.ok(new Set(rows.map(r=>r.axes[axis])).size>=3,axis);
});
test('reading tone is specific even for the same leading income theme',()=>{
 const rows=cases.map(verify);
 const tips=rows.map(r=>r.actions[1].split(/\d+월 · /)[1]);
 assert.ok(new Set(tips).size>=6);
 for(const r of rows)for(const text of r.actions){
   assert.ok(text.length<190 && !/undefined|NaN|긍정적인 에너지|신중한 판단이 요구|가능성이 있습니다/.test(text));
 }
 for(const route of ['chat','trial','annual','overview','months','featured']){
   const rule=guidance(route);
   assert.match(rule,/첫 문장/);
   assert.match(rule,/쉬운 말/);
 }
});
test('annual voice only expands supplied symbols and distinguishes a shared trait in a different chart',()=>{
 const {portrait}=require('../lib/newyear-voice');
 const data=(...terms)=>terms.map(ten_god=>({result:{ten_god}}));
 const year={tenGodKorean:'겁재'};
 assert.deepEqual(portrait([],year),{});
 assert.deepEqual(portrait(data('근거 없음'),year),{});
 const pair=portrait(data('비견','정관'),year);
 assert.equal(pair.natal.length,2);
 assert.notDeepEqual(pair.natal,portrait(data('편재','비견'),year).natal);
 assert.deepEqual(pair.natal,portrait(data('비견','정관','정관'),{}).natal);
 assert.ok(!portrait(data('정인'),{}).year);
 const rule=guidance('months');
 assert.match(rule,/기보다/);
 assert.match(rule,/지어내지|만들지/);
});
test('explicit unsupported timing, mismatched stem, wrong ranking and predictions',()=>{
 assert.deepEqual(monthsIn('3·9·11월, 십이월과 2개월'),[3,9,11,12]);
 assert.ok(wrongRank('11월이 가장 좋은 달이에요.',1));
 assert.ok(!wrongRank('11월에 비용을 확인해요.',1));
 assert.ok(!wrongRank('11월도 공동 1위예요.',1,[1,11]));
 assert.ok(wrongRank('11월이 1위예요.',1,[1,11]));
 assert.ok(predicts('올해 반드시 승진합니다.'));
 assert.ok(!predicts('반드시 승진한다고 단정할 수 없어요.'));
 const seed=selectMonth(cases[0],'수입·자산',now);
 for(const reading of ['1월이 귀인운이 가장 강한 달이에요.','1월 둘째 주에 승진해요.','10월 경술(庚戌)의 편재를 살펴봐요.','11월이 유리해요.','삼월을 보세요.','둘째가 아니라 4주차예요.','甲子의 기운','정관이 두드러져요.','시주에 있는 힘','재회 확률은 95%예요.','이 일을 맡기 전에 준비 비용을 따져 보세요. '.repeat(4)])
   assert.ok(trialInvalid(seed,{reading}),reading);
 assert.ok(!trialInvalid(seed,{reading:'1월 신축(辛丑)의 정재를 살펴봐요.'}));
});
test('trial adapter accepts exactly the requested function, rejects damaged JSON and wrong months without retry',async()=>{
 const seed=selectMonth(cases[0],'수입·자산',now);
 const valid={title:'먼저 맡아 보기 좋은 일',reading:'새 일이 들어온다면 준비 비용부터 따져 보세요. 1월 신축(辛丑)의 정재는 반복해서 맡는 일에 들어가는 돈을 챙기는 힘으로 읽어요. 다만 준비하는 데만 큰돈이 든다면 수입을 얻기 전에 쓸 돈이 많아져요. 지금 쓰는 도구로 한 번 맡아 볼 수 있는지 물어보세요. 새로운 장비는 그 일이 계속될지 보고 골라도 늦지 않아요.',action:'먼저 쓸 돈은 얼마인지 물어보세요.'};
 const env={AI_PRIMARY_PROVIDER:'openai',OPENAI_MODEL:MODEL,OPENAI_API_KEY:'fixture'};
 for(const mode of ['ok','malformed','wrong-month','unexpected-key','wrong-tool']){
  let calls=0;
  const fetchImpl=async(url,{body})=>{
   calls++;
   const wire=JSON.parse(body);
   assert.equal(wire.max_output_tokens,600);
   assert.ok(wire.instructions.includes(guidance('trial','수입·자산')));
   assert.equal(wire.store,false);
   const args=mode==='malformed'?'{"title":':JSON.stringify({...valid,...(mode==='wrong-month'?{action:'11월에만 하세요.'}:mode==='unexpected-key'?{extra:1}:{})});
   return {ok:true,status:200,json:async()=>({status:'completed',model:MODEL,output:[{type:'function_call',name:mode==='wrong-tool'?'wrong':'write_one_month',call_id:'c',arguments:args}]})};
  };
  const req=generateReading(seed,{env,fetchImpl});
  if(mode==='ok')assert.deepEqual(await req,valid);
  else await assert.rejects(req,/TRIAL_INVALID_RESULT/);
  assert.equal(calls,1);
 }
 assert.equal(normalize({status:'completed',output:[]},'x').stop_reason,'incomplete');
});
}
