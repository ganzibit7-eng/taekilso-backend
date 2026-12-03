'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const admin=require('firebase-admin');
const {AggregateField}=require('firebase-admin/firestore');
const handle=require('../api/report-read-counts');

const firstPages={love:2,wealth:5,reunion:1,career:4};
function returns(t,annual){
  const db={collection(name){
    if(name==='stats')return {doc(id){
      assert.equal(id,'reportFirstPages');
      return {get:async()=>({get:key=>firstPages[key]})};
    }};
    assert.equal(name,'dailyFunnel');
    return {aggregate({total}){
      assert(total.isEqual(AggregateField.sum('preview_newyear')));
      return {get:async()=>({data:()=>({total:annual})})};
    }};
  }};
  t.mock.getter(Object.getPrototypeOf(admin),'firestore',()=>()=>db);
}
async function read(){
  const res={headers:{},setHeader(k,v){this.headers[k]=v;},json(v){this.body=v;},status(n){this.code=n;return this;}};
  await handle({method:'GET'},res);return res;
}
test('annual rendered public sample joins existing totals without replaying or incrementing events',async t=>{
  returns(t,16);
  const [a,b]=await Promise.all([read(),read()]);
  assert.deepEqual(a.body,{...firstPages,newyear:16});assert.deepEqual(b.body,a.body);
});
test('empty annual history returns zero',async t=>{
  returns(t,0);assert.deepEqual((await read()).body,{...firstPages,newyear:0});
});
test('broken annual data preserves available counts without caching a false zero',async t=>{
  returns(t,-1);t.mock.method(console,'warn',()=>{});
  const res=await read();assert.deepEqual(res.body,firstPages);assert.equal(res.headers['Cache-Control'],'no-store');
});
