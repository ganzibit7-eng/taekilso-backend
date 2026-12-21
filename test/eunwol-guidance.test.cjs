'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {calculate}=require('../lib/eunwol-report');
test('Eunwol adapts the twelve prompts to the selected topic without moving the calendar',()=>{
 const reports=[0,1,2].map(topic=>calculate({ymd:'19930202',cal:0,time:'13:20',topic}).pages);
 const groups=reports.map(pages=>pages.slice(10,22));
 for(const group of groups){
  assert.deepEqual(group.map(page=>page.title),groups[0].map(page=>page.title));
  assert.equal(new Set(group.map(page=>page.html.split('스스로에게 물어볼 말</b>')[1])).size,12);
 }
 for(let i=0;i<12;i++){
  assert.equal(new Set(groups.map(g=>g[i].html.split('스스로에게 물어볼 말</b>')[1])).size,3);
  assert.equal(new Set(groups.map(g=>g[i].html.split('<small>')[1].split('</small>')[0])).size,1);
 }
});
