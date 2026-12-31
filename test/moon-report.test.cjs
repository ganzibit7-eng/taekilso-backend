const {test}=require('node:test'),assert=require('node:assert/strict');
const {valid,create}=require('../lib/visitor-events');
test('anonymous screen counts never accept order data or payment totals',()=>{
 const view={kind:'activity',field:'moonPaidView',eventId:'a'.repeat(32)};
 for(const field of ['moonLanding','moonStart','moonPreview','moonLogin','moonBuy','moonCheckout','moonPaidView'])assert(valid({...view,field}));
 for(const key of ['uid','orderId','amount','revenue','campaign'])assert(!valid({...view,[key]:'data'}));
 for(const field of ['purchases','moonSignup','moonTrial'])assert(!valid({...view,field}));
});
test('signup and trial require a signed-in member',async()=>{
 for(const field of ['moonSignup','moonTrial']){
 const res={setHeader(){},status(n){this.n=n;return this},json(v){this.v=v}};
 await create({db:{},secret:'test'})({method:'POST',headers:{origin:'https://taekilso.com'},body:{kind:'funnel',field,session:'a'.repeat(32)}},res);
 assert.equal(res.n,401);assert.equal(res.v.error,'MEMBER_REQUIRED');
 }
});
