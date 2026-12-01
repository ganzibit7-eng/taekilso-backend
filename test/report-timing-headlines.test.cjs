'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {chapterTiming,headline}=require('../lib/report-timing-headlines');

test('the calculated month is explicit even when generated prose lists several months or only names a branch',()=>{
  const pick={month:1,summary:'1월에 새 역할을 제안할 접점이 생기는지 살펴요.'};
  for(const text of ['卯에는 제안할 계기를 살펴요.','11월을 먼저 살펴요.','1·3·5월에 움직여요.','5·1월에 움직여요.','2월과 1월에 움직여요.']){
    assert.equal(headline(text,'월별 직업운',pick),pick.summary);
  }
  const personal='1월은 익숙한 강점을 새 역할로 옮기기 좋은 달이에요.';
  assert.equal(headline('월별 직업운 — '+personal,'월별 직업운',pick),personal);
  assert.equal(headline('월별 직업운을 살펴요.','월별 직업운'), '월별 직업운을 살펴요.');
});

test('separate chapters follow the displayed rankings, retaining a shared month if its signals differ',()=>{
  const row={month:3,pair:'癸卯',top:'정인',insight:{basis:'일지와 월운을 함께 봐요.',opportunity:'함께 일할 접점이 보여요.',caution:'역할 범위의 변화를 짚어요.'},
    assessment:{axes:{open:{fact:'천간합'},change:{fact:'일지와 월운지의 충'}}}};
  const periods={currentRanking:true,highlights:['open','change'].map(key=>({key,label:key,rows:[row]}))};
  const open=chapterTiming('mujin',1,periods),change=chapterTiming('mujin',3,periods);
  assert.equal(open.month,3);
  assert.equal(change.month,3);
  assert.notEqual(open.basis,change.basis);
  assert.notEqual(open.summary,change.summary);
  assert.equal(chapterTiming('mujin',1,{currentRanking:false}),undefined);
  assert.equal(chapterTiming('mujin',3,{currentRanking:true,highlights:[]}),undefined);
});
