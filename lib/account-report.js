'use strict';
const crypto = require('node:crypto');
const { ms } = require('./payment-entitlements');
const { hasPass } = require('./newyear-access');
const retention = require('./report-retention');
const reportCoupon = require('./report-coupon-grant');
const transferConsent = require('./ai-transfer-consent');
const RETRY_AFTER = 30 * 60 * 1000;

function failure(status, code, message) {
  return Object.assign(new Error(message), { status, code });
}

function record(snap, present) {
  const data = snap.data();
  return { id:snap.id, report:present ? present(data.report) : data.report, createdAtMs:data.createdAtMs,
    ...(data.adminGrant===true&&{adminPreview:true}), ...retention.display(data) };
}

function validateReportId(id) {
  if (typeof id !== 'string' || !/^[a-f0-9]{64}$/.test(id)) {
    throw failure(400,'INVALID_REPORT','리포트가 올바르지 않아요.');
  }
  return id;
}

function pendingState(prior, id, uid, config, allowResume) {
  if (!prior || prior.uid!==uid || prior.product!==config.product || !require('./next-report-discount').accepts(config,prior) ||
      prior[config.orderKey]!==id || prior.status!=='pending') return null;
  const state=Number(prior.lastPayState??prior.pay_state);
  if (allowResume && state===1 && prior.resumeUrl && !prior.couponSwitchId) {
    return {state:'resume',id,resumeUrl:prior.resumeUrl,
      ...(prior.amount!==config.price ? {price:prior.amount} : {}),...(prior.nextReportOffer?{discount:prior.listPrice-prior.amount}:{})};
  }
  if (prior.couponSwitchId) return {state:'pending',id};
  if (state===1 || state===10) return allowResume ? {state:'pending',id,waiting:state===10?'deposit':'provider'} : {state:'pending',id};
  return null;
}

async function run(config, db, uid, payload, now = Date.now(), adminAccess = false) {
  const { collection, product, price, name, orderKey, validate, calculate, includePremium, present } = config;
  const userRef = db.collection('users').doc(uid);
  const reports = userRef.collection(collection);
  function validCoupon(snap,get=ref=>ref.get()){
    const grant=snap.data()?.couponGrantId;
    return !grant || reportCoupon.verifyUsed(userRef,grant,product,snap.id,get,now);
  }
  function missingEntitlement(){
    return failure(409,'REPORT_COUPON_NOT_LINKED','쿠폰과 리포트의 연결을 확인하지 못했어요. 내 프로필에서 쿠폰 내역을 확인해 주세요.');
  }
  if (payload.operation === 'admin-open') {
    if (adminAccess !== true) throw failure(403,'REPORT_ADMIN_ONLY','관리자 계정으로만 열 수 있어요.');
    const comparison=validate(payload.comparison);
    const id=crypto.createHash('sha256').update(JSON.stringify(['admin-report-v1',uid,comparison])).digest('hex');
    const ref=reports.doc(id);
    return db.runTransaction(async tx=>{
      const [member,existing]=await Promise.all([tx.get(userRef),tx.get(ref)]);
      if(!member.exists)throw failure(409,'PROFILE_NOT_READY','로그인이 완료된 뒤 다시 시도해 주세요.');
      const saved=existing.data();
      if(saved?.adminGrant===true&&saved.ready&&!retention.expired(saved,now))return {state:'ready',...record(existing,present)};
      const report=calculate(comparison);
      const stored={report,ready:true,readyAtMs:now,state:'ready',createdAtMs:now,adminGrant:true,
        [retention.FIELD]:new Date(retention.anniversary(now))};
      tx.set(ref,stored);
      return {state:'ready',id,report:present?present(report):report,createdAtMs:now,adminPreview:true,...retention.display(stored)};
    });
  }
  if (payload.operation === 'list') {
    let query = reports.where('readyAtMs','>',0).orderBy('readyAtMs','desc');
    if (payload.before != null) {
      const cursor = await reports.doc(validateReportId(payload.before)).get();
      const stored=cursor.data();
      if (!stored?.ready || stored.adminGrant===true&&adminAccess!==true) throw failure(409,'LIST_CHANGED','리포트 목록이 바뀌었어요. 처음부터 다시 확인해 주세요.');
      query = query.startAfter(cursor);
    }
    const compact = payload.summaryOnly === true && typeof config.listSummary === 'function';
    if (compact) query=query.select('createdAtMs','report.people','readyAtMs','adminGrant','couponGrantId',retention.FIELD);
    const snap = await query.limit(31).get();
    const candidates=snap.docs.slice(0,30).filter(doc=>!retention.expired(doc.data(),now)&&
      (doc.data().adminGrant!==true||adminAccess===true));
    const verified=await Promise.all(candidates.map(doc=>validCoupon(doc)));
    const reportsPage=candidates.filter((doc,i)=>verified[i]).map(doc=>{
      if (!compact) return record(doc,present);
      const data=doc.data();
      return {id:doc.id,createdAtMs:data.createdAtMs,...(data.adminGrant===true&&{adminPreview:true}),
        ...retention.display(data),...config.listSummary(data.report)};
    });
    return {reports:reportsPage,next:snap.docs.length>30?snap.docs[29].id:null};
  }
  if (payload.operation === 'open') {
    const snap = await reports.doc(validateReportId(payload.id)).get();
    const stored=snap.data();
    if (!snap.exists || stored?.adminGrant===true&&adminAccess!==true) throw failure(404,'REPORT_NOT_FOUND','이 계정에서 리포트를 찾지 못했어요.');
    if(retention.expired(stored,now)) return {state:'expired',id:snap.id,...retention.display(stored)};
    if(stored.ready){
      if(!await validCoupon(snap))throw missingEntitlement();
      return {state:'ready', ...record(snap,present)};
    }
    if(payload.allowResume===true && stored.state==='pending' && stored.orderId) {
      const [order,setting]=await Promise.all([db.collection('paymentOrders').doc(stored.orderId).get(),db.collection('siteSettings').doc('checkout').get()]);
      if(setting.data()?.enabled===true){
        const pending=pendingState(order.data(),snap.id,uid,config,true);
        if(pending) return pending;
      }
    }
    return {state:stored.state};
  }
  const useCoupon=payload.operation==='coupon-open';
  if (!useCoupon && payload.operation !== 'prepare') throw failure(400,'INVALID_OPERATION','요청을 다시 확인해 주세요.');
  const request = validate(payload.comparison);
  const id = crypto.createHash('sha256').update(JSON.stringify(request)).digest('hex');
  const ref = reports.doc(id);
  const user = await userRef.get();
  if (!user.exists) throw failure(409,'PROFILE_NOT_READY','로그인이 완료된 뒤 다시 시도해 주세요.');
  const premium = includePremium && await hasPass(db,uid,user.data(),false,now);
  const started=Date.now();
  const transact = cancellation => db.runTransaction(async tx => {
    const checkedAt=now+Math.max(0,Date.now()-started);
    const [member, existing, setting] = await Promise.all([
      tx.get(userRef), tx.get(ref), tx.get(db.collection('siteSettings').doc('checkout'))
    ]);
    if (!member.exists) throw failure(409,'PROFILE_NOT_READY','로그인이 완료된 뒤 다시 시도해 주세요.');
    const stored = existing.data();
    if (stored?.ready && !retention.expired(stored,checkedAt)){
      if(!await validCoupon(existing,ref=>tx.get(ref)))throw missingEntitlement();
      return { state:'ready', ...record(existing,present) };
    }
    const included=premium && member.data().premium===true && ms(member.data().premiumUntil)>checkedAt;
    if(included || useCoupon){
      let grant={};
      if(useCoupon&&!included){
        if(config.storyReport && transferConsent.status(member.data()).state!=='granted'){
          throw failure(403,transferConsent.REQUIRED.error,transferConsent.REQUIRED.message);
        }
        const pass=await reportCoupon.availablePass(tx,userRef,payload.passId,product,checkedAt);
        const decision=await reportCoupon.checkOrder(db,tx,userRef,stored,config,id,checkedAt,cancellation,{allowSwitch:payload.switchToPass===true});
        if(decision?.cancel)return {cancelUnpaid:decision.cancel};
        if(decision?.close)tx.update(decision.close,{status:'cancelled',cancelledAtMs:now,cancelReason:'coupon_switch'});
        if(decision?.link){
          // The provider may still approve the previous request. Keep both
          // sides linked until its callback settles, without exposing a pay URL.
          tx.update(decision.link,{couponSwitchId:payload.passId,couponSwitchAtMs:checkedAt,resumeUrl:null});
          grant.replacesOrderId=stored.orderId;
        }
        tx.update(pass.ref,{state:'used',reportId:id,usedAtMs:checkedAt});
        Object.assign(grant,{couponGrantId:payload.passId,[retention.FIELD]:new Date(pass.expiresAt)});
      }else if(stored?.orderId){
        // A passive premium lookup must not send an external cancellation.
        const prior=(await tx.get(db.collection('paymentOrders').doc(stored.orderId))).data();
        if(prior?.status==='pending'){
          const decision=await reportCoupon.checkOrder(db,tx,userRef,stored,config,id,checkedAt,null);
          if(!decision?.close)return pendingState(prior,id,uid,config,false)||{state:'pending',id};
          tx.update(decision.close,{status:'cancelled',cancelledAtMs:checkedAt,cancelReason:'included'});
        }
      }
      const report=calculate(request);
      tx.set(ref,{report,ready:true,readyAtMs:now,state:'ready',createdAtMs:now,...grant});
      return {state:'ready',id,report:present?present(report):report,createdAtMs:now,...retention.display(grant)};
    }
    if (!setting.exists || setting.data()?.enabled !== true) return {state:'paused'};
    if (payload.checkout !== true && !(config.hostedCheckout && payload.allowResume===true)) return {state:'available'};
    let replacement,discountQuote;
    if (stored?.orderId) {
      const prior = (await tx.get(db.collection('paymentOrders').doc(stored.orderId))).data();
      // Only offer a replacement on an explicit checkout. Old, cheaper links
      // remain usable. Never open a second link until the first is cancelled.
      if(payload.canReplaceUnpaid===true && payload.checkout===true && payload.nextReport===true &&
         payload.expectedPrice===price && prior?.uid===uid && prior.product===product &&
         prior[orderKey]===id && prior.status==='pending' && !prior.nextReportOffer &&
         prior.amount===price && !prior.couponSwitchId && !prior.entitlementGranted &&
         !prior.entitlementReviewRequired && !prior.paidAtMs && !prior.paidAt && !prior.pay_date &&
         (prior.checkoutChannel==='notified-js'||[1,10].includes(Number(prior.lastPayState??prior.pay_state)))){
        const discount=require('./next-report-discount');
        const available=await discount.status(db,uid,tx,null,checkedAt,member);
        if(available.state==='available'){
          if(payload.replaceUnpaidId!==stored.orderId||payload.discountConfirmed!==available.amount){
            return {state:'next-discount',price:price-available.amount,amount:available.amount,replaceUnpaidId:stored.orderId,
              ...(available.discountPassId&&{discountPassId:available.discountPassId})};
          }
          if(payload.discountPassId!==available.discountPassId)
            throw failure(409,'REPORT_DISCOUNT_CHANGED','할인쿠폰이 바뀌었어요. 다시 확인해 주세요.');
          const decision=await reportCoupon.checkOrder(db,tx,userRef,stored,config,id,checkedAt,cancellation,{release:true});
          if(decision?.cancel)return {cancelUnpaid:decision.cancel};
          if(!decision?.close)throw failure(409,'REPORT_PAYMENT_IN_PROGRESS','기존 결제 요청을 확인 중이에요.');
          replacement=decision.close;
          discountQuote=await discount.quote(db,tx,uid,payload,config,id,checkedAt,available);
        }
      }
      if(!replacement){
        if(payload.replaceUnpaidId&&prior?.status==='pending')
          throw failure(409,'REPORT_DISCOUNT_CHANGED','기존 결제 상태가 달라졌어요. 다시 확인해 주세요.');
        const pending=pendingState(prior,id,uid,config,payload.allowResume===true);
        if(pending) return pending;
        if(prior?.status==='pending' && (prior.mul_no||prior.lastMulNo||prior.resumeUrl||prior.pay_state||prior.lastPayState)){
          return {state:'pending',id,waiting:'provider'};
        }
        if (prior?.status==='pending' && prior.hostedCheckout) {
          if (prior.hostedCheckout!=='declined') return {state:'pending',id,waiting:'provider'};
          if (now-ms(prior.createdAtMs)<30000) return {state:'pending',id,waiting:'declined'};
        }
        if (prior?.hostedCheckout!=='declined' && prior?.status === 'pending' &&
            (Number(prior.lastPayState) === 10 || now - ms(prior.createdAtMs) < RETRY_AFTER)) {
          return {state:'pending',id};
        }
      }
    }
    if (payload.checkout !== true) return {state:'available'};
    if (config.requirePriceConfirmation && payload.expectedPrice !== price) {
      throw failure(409,'REPORT_PRICE_CHANGED','리포트 가격이 바뀌었어요. 새로고침한 뒤 새 가격을 확인해 주세요.');
    }
    const offer=discountQuote??(payload.nextReport===true?await require('./next-report-discount').quote(db,tx,uid,payload,config,id,checkedAt,null,member):null);
    if(offer?.state)return offer;
    const amount=offer?.price??price;
    if(replacement)tx.update(replacement,{status:'cancelled',cancelReason:'apply_discount',cancelledAtMs:checkedAt});
    const orderId = 'TAK-' + now.toString(36).toUpperCase() + '-' + crypto.randomBytes(8).toString('hex').toUpperCase();
    tx.create(db.collection('paymentOrders').doc(orderId),{
      uid, product, amount, ...offer?.fields, status:'pending', createdAtMs:now, reportRetentionVersion:1, [orderKey]:id,
      ...(config.hostedCheckout && payload.hostedCheckout===true ? {hostedCheckout:'starting'} : {checkoutChannel:'notified-js'})
    });
    tx.set(ref,{report:calculate(request),orderId,ready:false,state:'pending',createdAtMs:now});
    offer?.reserve(orderId);
    return {state:'checkout',id,orderId,price:amount,name,...(offer&&{discount:price-amount})};
  });
  const result=await transact(null);
  if(!result.cancelUnpaid)return result;
  // External side effects stay outside retried Firestore transactions. Recheck the
  // member, coupon, exact provider request and entitlement before applying either result.
  const cancel=result.cancelUnpaid;
  const confirmed=await require('./payapp-unpaid-cancel')(cancel.number);
  return transact({...cancel,confirmed});
}


module.exports = { failure, run };
