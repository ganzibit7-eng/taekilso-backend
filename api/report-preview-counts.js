'use strict';
const {getFirestore,AggregateField}=require('firebase-admin/firestore');
const {FIRST_PAGE_TOPICS}=require('../lib/visitor-events');

let pending,expiresAt=0;
async function readCounts(){
  const days=getFirestore().collection('dailyFunnel');
  // Older daily records are sparse. Sum each topic independently so a day
  // with only one report request still contributes to that report.
  const entries=await Promise.all(FIRST_PAGE_TOPICS.map(async topic=>{
    const snapshot=await days.aggregate({requests:AggregateField.sum('preview_'+topic)}).get();
    const count=snapshot.data().requests;
    if(!Number.isSafeInteger(count)||count<0)throw Error('Invalid count');
    return [topic,count];
  }));
  return Object.fromEntries(entries);
}
module.exports=async(req,res)=>{
  if(req.method!=='GET')return res.status(405).end();
  res.setHeader('Access-Control-Allow-Origin','*');
  try{
    if(!pending||Date.now()>=expiresAt){
      expiresAt=Infinity;
      pending=readCounts().then(counts=>{
        expiresAt=Date.now()+30000;
        return counts;
      }).catch(error=>{pending=null;throw error;});
    }
    const counts=await pending;
    res.setHeader('Cache-Control','public, max-age=30');
    return res.json(counts);
  }catch{
    return res.status(503).json({error:'COUNTS_UNAVAILABLE'});
  }
};
