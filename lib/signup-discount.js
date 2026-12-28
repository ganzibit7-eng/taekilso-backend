'use strict';
const {createHash}=require('node:crypto');
const {restrictionIdentifiers}=require('./restriction-identities');
const {ms}=require('./payment-entitlements');
const START=Date.parse('2026-12-28T21:33:00+09:00');
const digest=value=>createHash('sha256').update('report-welcome-v1:'+value).digest('hex');
const kakaoProof=(db,uid)=>db.collection('users').doc(uid).collection('reportBenefits').doc('verified-kakao');
const lookups=new WeakMap();
async function rememberKakao(db,uid,account){
  if(!/^kakao_\d+$/.test(uid)||!account?.email||account.is_email_verified!==true||account.is_email_valid===false)return;
  const email=String(account.email).trim().toLowerCase();
  if(!email)return;
  // Only the authenticated Kakao response supplies this. Never use profile.email.
  await kakaoProof(db,uid).set({key:digest('email:'+email)});
}
async function check(db,uid,tx,member,now,blocks){
  const joined=ms(member.createTime);
  if(!member.exists||!(joined>=START&&joined<=now))return;
  const get=ref=>tx?tx.get(ref):ref.get();
  const record=await module.exports.lookup(uid);
  if(!(Date.parse(record.metadata?.creationTime)>=START))return;
  const keys=restrictionIdentifiers(uid,{},record).map(digest);
  if(/^kakao_\d+$/.test(uid)){
    const key=(await get(kakaoProof(db,uid))).data()?.key;
    if(/^[a-f0-9]{64}$/.test(key)&&!keys.includes(key))keys.push(key);
  }
  // Conflicting checkouts must contend even when both see an empty query.
  // Buckets contain only a timestamp. Identity hashes live with the order.
  const guards=[...new Set(keys.map(key=>key.slice(0,3)))].sort().map(id=>db.collection('signupCouponGuards').doc(id));
  if(tx)for(const guard of guards)await get(guard);
  const history=await get(db.collection('paymentOrders').where('signupCouponKeys','array-contains-any',keys)
    .select('uid','nextReportOffer','status','hostedCheckout','entitlementReviewRequired','lateApprovalAtMs'));
  if(history.docs.some(doc=>blocks(doc.data(),doc.id)))return;
  return {keys,guards};
}
function bind(benefit,claim){
  // Don't serialize even pseudonymous identity information in wallet responses.
  lookups.set(benefit,claim);
  return benefit;
}
function reservation(benefit){
  const claim=lookups.get(benefit);
  if(!claim)throw Error('Signup discount requires a verified account');
  return {keys:claim.keys,reserve(tx,now){for(const guard of claim.guards)tx.set(guard,{updatedAtMs:now})}};
}
module.exports={check,bind,reservation,rememberKakao,lookup:uid=>require('firebase-admin').auth().getUser(uid)};
