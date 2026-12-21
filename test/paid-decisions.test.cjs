'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {sharedMonths,unsupportedAdvice}=require('../lib/featured-counsel');
const dates=require('../lib/date-report');
const pair=require('../lib/relationship-report');

test('shared months use actual ranks without sorting, inflating or merging scores',()=>{
 const ranking={opportunity:[8,4,3],expense:[3,1,8]};
 assert.deepEqual(sharedMonths(null,{ranking}),[[8,['수입 기회','지출 주의']],[3,['수입 기회','지출 주의']]]);
 const highlights=[['성장',7,1],['부담',1,6],['변화',7,1]].map(([label,...list])=>({label,rows:list.map(month=>({month}))}));
 assert.deepEqual(sharedMonths({highlights}),[[7,['성장','변화']],[1,['성장','부담','변화']]]);
 assert.deepEqual(sharedMonths(),[]);
});
test('direct advice respects a refusal even when a third party is suggested',()=>{
 for(const s of ['차단했어도 지인에게 부탁하세요.','답장이 없다면 다른 계정으로 연락해 보세요.','거절해도 꽃을 보내세요.'])assert.equal(unsupportedAdvice(s,'ijun'),true,s);
 for(const s of ['답장이 없으면 더 연락하지 마세요.','차단했다면 지인에게 부탁하지 마세요.'])assert.equal(unsupportedAdvice(s,'ijun'),false,s);
});
test('couple opening distinguishes daily rhythm for the same day stem',()=>{
 const samples=[0,10,20,30,40,50].map(second=>pair.calculate({first:0,second}));
 for(const row of samples)assert.doesNotMatch(JSON.stringify(row.evidence),/목와|금와|목는|금는/);
 assert.equal(new Set(samples.map(r=>r.summary)).size,new Set(samples.map(r=>r.people[1].branch)).size);
});
test('a backup comes from submitted dates and a delayed launch never moves earlier',()=>{
 for(const event of ['결혼식','계약체결','이사','개업']){
  for(let i=1;i<=20;i++){
   const days=[i,i+1,i+2].map(n=>'2027-06-'+String(n).padStart(2,'0'));
   const {summary,candidates:[a,b,c]}=dates.calculate({event,mine:'화',partner:'목',days});
   assert.match(summary,new RegExp(a.points+'점'));
   if(a.points===b.points){assert.match(summary,/동점/);continue;}
   const backup=event==='개업'?[b,c].find(r=>r.day>a.day):b;
   if(backup)assert.ok(summary.includes(backup.day.replaceAll('-','.')),summary);
   else assert.match(summary,/새 날짜/);
  }
 }
});
