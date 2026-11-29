'use strict';
const admin=require('firebase-admin');
const {FIRST_PAGE_TOPICS}=require('../lib/visitor-events');

module.exports=async (req,res)=>{
  if(req.method!=='GET')return res.status(405).end();
  res.setHeader('Access-Control-Allow-Origin','*');
  try{
    const doc=await admin.firestore().collection('stats').doc('reportFirstPages').get();
    const counts={};
    for(const topic of FIRST_PAGE_TOPICS){
      const value=doc.get(topic)??0;
      if(!Number.isSafeInteger(value)||value<0)throw Error('Invalid count');
      counts[topic]=value;
    }
    res.setHeader('Cache-Control','public, max-age=30');
    return res.json(counts);
  }catch{
    return res.status(503).json({error:'COUNTS_UNAVAILABLE'});
  }
};
