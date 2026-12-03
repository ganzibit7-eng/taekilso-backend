'use strict';
const admin=require('firebase-admin');
const {AggregateField}=require('firebase-admin/firestore');
const {FIRST_PAGE_TOPICS}=require('../lib/visitor-events');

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
    const [doc,annual]=await Promise.all([
      db.collection('stats').doc('reportFirstPages').get(),
      annualPreviewCount(db).catch(error=>{
        console.warn('ANNUAL_PREVIEW_COUNT_UNAVAILABLE',error.code||error.name);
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
