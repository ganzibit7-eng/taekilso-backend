'use strict';
const safeLogCode = require('../lib/safe-log-code');
const admin=require('firebase-admin');
const {AggregateField}=require('firebase-admin/firestore');
const {FIRST_PAGE_TOPICS,REPORT_TOPICS}=require('../lib/visitor-events');
const legacyVisitTopics=[...FIRST_PAGE_TOPICS,'newyear'];
let history;
let historyExpiresAt=0;

function verifiedCount(value){
  if(!Number.isSafeInteger(value)||value<0)throw Error('Invalid count');
  return value;
}

function historicalVisits(db){
  if(history&&Date.now()<historyExpiresAt)return history;
  historyExpiresAt=Date.now()+300000;
  const fields=legacyVisitTopics.map(topic=>'card_'+topic);
  history=db.collection('dailyFunnel').select(...fields).get().then(snapshot=>{
    const totals={};
    for(const topic of legacyVisitTopics){
      totals[topic]=snapshot.docs.reduce((sum,doc)=>sum+verifiedCount(doc.get('card_'+topic)??0),0);
    }
    return totals;
  }).catch(error=>{
    historyExpiresAt=0;
    throw error;
  });
  return history;
}

async function reportVisits(db){
  const [past,current]=await Promise.all([
    historicalVisits(db),db.collection('stats').doc('reportPageVisits').get()
  ]);
  return Object.fromEntries(REPORT_TOPICS.map(topic=>[
    topic,verifiedCount((past[topic]??0)+verifiedCount(current.get(topic)??0))
  ]));
}

async function annualPreviewCount(db){
  // The public sample has always recorded this field after its contents rendered.
  // Sum that existing event directly so concurrent previews and old days count once.
  const result=await db.collection('dailyFunnel').aggregate({total:AggregateField.sum('preview_newyear')}).get();
  const value=result.data().total;
  if(!Number.isSafeInteger(value)||value<0)throw Error('Invalid annual count');
  return value;
}

module.exports=async (req,res)=>{
  if(req.method!=='GET')return res.status(405).end();
  res.setHeader('Access-Control-Allow-Origin','*');
  try{
    const db=admin.firestore();
    if(req.query?.metric==='visits'){
      const counts=await reportVisits(db);
      res.setHeader('Cache-Control','public, max-age=30');
      return res.json(counts);
    }
    const [doc,annual]=await Promise.all([
      db.collection('stats').doc('reportFirstPages').get(),
      annualPreviewCount(db).catch(error=>{
        console.warn('ANNUAL_PREVIEW_COUNT_UNAVAILABLE',safeLogCode(error));
        return null;
      })
    ]);
    const counts={};
    for(const topic of FIRST_PAGE_TOPICS){
      const value=doc.get(topic)??0;
      if(!Number.isSafeInteger(value)||value<0)throw Error('Invalid count');
      counts[topic]=value;
    }
    if(annual!==null)counts.newyear=annual;
    res.setHeader('Cache-Control',annual===null?'no-store':'public, max-age=30');
    return res.json(counts);
  }catch{
    return res.status(503).json({error:'COUNTS_UNAVAILABLE'});
  }
};
