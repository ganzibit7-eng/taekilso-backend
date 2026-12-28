'use strict';
const {history}=require('./reading-patterns');
const {scene}=require('./brief-scenes');
const practice=require('./reading-practice');
const choiceChecks={
 seohwa:['답이 늦어 불안하면 안부와 약속을 구분하세요. “내일 만날 수 있는지만 오늘 알려줄래?”처럼 필요한 답 하나만 물어봐요.','화해를 서두르기 전에 “지금 이야기해도 괜찮아?”부터 물으세요. 쉬고 싶다는 답도 받아들여요.','묵힌 이야기를 한꺼번에 꺼내기 전에 가장 최근에 서운했던 말 하나와 바라는 행동 하나만 전해요.'],
 dogyeom:['새 일은 준비와 수정까지 합쳐서 평소보다 남는지 따져 보세요.','입금 전에 내 돈이 먼저 나간다면 지급일을 확인한 뒤 다음 일을 잡으세요.','반씩 내기로 해도 취소 비용이 누구 몫인지 정해지지 않았다면 예약을 미뤄요.'],
 ijun:['다시 말하고 싶은 이유부터 적어 보세요. 거절이나 차단, 무응답 뒤에는 다른 경로로도 연락하지 마세요.','답이 없으면 더 연락하지 말고 비워 뒀던 일정을 내 계획으로 채우세요.'],
 mujin:['혼자 초안을 잡을 때와 여럿이 의견을 모을 때 중 언제 더 빨리 결과가 나오는지 비교해 보세요.','새 역할을 맡기 전에 “제가 바로 결정할 수 있는 일은 어디까지인가요?”라고 물으세요.','평가 직전에는 한 일의 개수보다 내가 바꾼 결과가 남은 자료를 먼저 보여 주세요.']
};
const checkpoints={
 seohwa:{open:'먼저 만나고 싶다면 가능한 날을 제안하세요. 그날이 어렵다는 답이 오면 상대도 다른 날을 제안하는지 보세요.',change:'약속이 틀어졌을 때 누가 매번 양보하는지 짚어 보세요. 다음 일정까지 혼자 책임지지 마세요.'},
 dogyeom:{open:'반복해서 부탁받는 일이 있다면 이번에는 어디까지 얼마에 해 줄지 먼저 말하세요.',change:'첫 비용만 보지 말고 한 번 시작하면 매달 나가는 돈까지 적어 보세요.'},
 ijun:{open:'그리운 장면과 다시 겪고 싶지 않은 장면을 하나씩 적으세요. 이 시기가 상대의 연락을 예고하지는 않아요.',fresh:'새로 알게 된 사람이 있다면 예전 사람과 닮은 점 대신 작은 약속을 지키는 모습부터 보세요.',change:'서로 대화를 원할 때만 지난 갈등을 꺼내세요. 답장이 왔다는 사실만으로 재회에 합의한 건 아니에요.'},
 mujin:{open:'잘한 일을 하나 골라 바꾸기 전과 후를 보여 주세요. 다음 역할을 논의할 근거가 돼요.',change:'일을 바꾸고 싶다면 먼저 현재 자리에서 바꿀 수 있는 조건과 옮겨야만 달라지는 조건을 구분하세요.',pressure:'새 마감을 받기 전에 기존 일 중 무엇을 늦춰도 되는지 승인자에게 물어보세요.'}
};
const next={
 seohwa:{peer:'각자 보내는 시간을 존중해 주는지 보세요.',expression:'농담이 불편했다고 말했을 때 그 표현을 줄여 주는지 보세요.',practical:'다음 약속의 준비를 나눠 맡아 보세요.',trust:'작은 부탁을 거절했을 때도 편하게 대할 수 있는 사람인지 보세요.',support:'내가 힘든 날에도 이야기를 끝까지 들어 주는지 보세요.'},
 dogyeom:{peer:'함께 번 돈을 나누기 전에 각자 들인 시간도 맞춰 보세요.',expression:'이미 완성한 결과를 보여 준 뒤 추가 작업의 값을 따로 정하세요.',practical:'한 건을 마쳤을 때 실제로 남는 몫부터 기록하세요.',trust:'돈을 지급하는 사람과 일을 승인하는 사람이 같은지 물어보세요.',support:'새로 배우기 전에 지금 가진 기술을 필요로 하는 사람부터 찾으세요.'}
};
function featured(id,seed,periods,calendar,birth){
  const checks=choiceChecks[id], first=seed.context.readings[0],second=seed.context.readings[1];
  if(!checks?.[seed.choice]||!first||!seed.context.pillars?.day)return null;
  const rows=[{label:'반복하기 쉬운 선택',text:seed.first.highlight,basis:[first.location,first.term].filter(Boolean).join(' · ')},
    {label:'지금 고민의 답',text:checks[seed.choice]}];
  const groups=calendar?['opportunity','expense'].map((name,i)=>{
    const month=calendar.ranking[name][0],item=calendar.rows.find(r=>r.month===month);
    return {key:i?'change':'open',label:i?'지출 주의':'수입 기회',month,term:item?.basis?.split('·')[0],basis:[item?.ganZhi,item?.basis].filter(Boolean).join(' · ')};
  }):(periods?.highlights||[]).map(({key,label,rows:list})=>{
    const row=list[0];
    return {key,label,month:row?.month,term:row?.top,basis:[row?.top,row?.assessment.axes[key].fact].filter(Boolean).join(' · ')};
  });
  const timed=groups.filter(g=>g.month&&checkpoints[id][g.key]);
  for(const {key,label,month,basis,term} of timed){
    rows.push({label:month+'월 · '+label,text:scene(id,key,term)||checkpoints[id][key],basis:basis||''});
  }
  const extra=next[id]?.[(second||first).family];
  if(extra)rows.push({label:'내가 놓치기 쉬운 조건',text:extra,basis:[(second||first).location,(second||first).term].filter(Boolean).join(' · ')});
  const repeated=[...new Set(timed.map(r=>r.month))].filter(m=>timed.filter(r=>r.month===m).length>1);
  const note=repeated.length?repeated.map(m=>m+'월').join('·')+'에는 판단이 겹쳐요. '+{
    seohwa:'만남을 먼저 제안해도 다음 약속까지 혼자 정하지 마세요.',dogyeom:'일이 늘어도 비용이 함께 늘면 남는 돈은 줄어들어요.',
    ijun:'지난 마음을 돌아보더라도 상대의 선택까지 짐작하지 마세요.',mujin:'성장이나 변화를 살필 때 맡는 책임과 결정권도 함께 확인하세요.'
  }[id]:'각 달의 대표 절기 구간을 기준으로 골랐어요.';
  return {rows,practice:practice.topic(id,seed.choice,first),history:history(seed.context.pillars,id,2027,birth),note};
}

const pace={목:'새로운 일을 한 번 시험하기',화:'먼저 반가움을 표현하기',토:'약속을 정해 두기',금:'지킬 기준을 고르기',수:'생각할 시간을 갖기'};
const paceQuestion={목:'이번엔 어떤 걸 해 보고 싶어?',화:'지금 어떤 말이 가장 듣고 싶어?',토:'언제까지 정하면 마음이 놓이겠어?',금:'어디까지는 꼭 지켰으면 해?',수:'조금 더 생각해 보고 정할까?'};
function couple(mine,partner,stem,branch,asks){
  const same=mine.branch===partner.branch;
  const rows=[
    {label:'내가 말을 꺼낼 때',text:'상대가 대답하기 편한 질문부터 건네세요. “'+asks[partner.stem]+'”',basis:'상대 일간 · '+partner.stem},
    {label:'상대가 내게 물어본다면',text:mine.stem===partner.stem?'서로 답이 비슷해도 이유를 따로 들어보세요. “어떤 점 때문에 그렇게 생각했어?”':'“'+asks[mine.stem]+'”라는 질문에 내가 먼저 원하는 것 하나를 말해 보세요.',basis:'본인 일간 · '+mine.stem},
    {label:'쉬는 날을 정할 때',text:same?'두 분 모두 ‘'+pace[mine.branch]+'’에 마음이 놓이기 쉬워요. 같은 날을 원한다는 뜻인지도 물어봐요.':'내가 원하는 건 ‘'+pace[mine.branch]+'’, 상대가 편한 건 ‘'+pace[partner.branch]+'’일 수 있어요.',basis:'일지 · '+mine.branch+' / '+partner.branch},
    {label:'자꾸 엇갈린다면',text:{same:'좋다는 대답만 듣고 진행하기 쉬워요. 각자 원치 않는 것부터 말해 보세요.',support:'한 분이 제안하면 다른 분이 매번 뒷일을 맡게 되는지 보세요. 다음번에는 역할을 바꿔 보세요.',tension:'조건을 따지기 전에 상대의 제안에서 마음에 드는 점 하나를 먼저 말하세요.'}[stem.kind],basis:'일간 · '+stem.label},
    {label:'다음 약속에서 해 볼 일',text:'“'+paceQuestion[partner.branch]+'”라고 묻고 둘 중 한 명이라도 내키지 않으면 결정을 미루세요.',basis:'일지 · '+branch.label}
  ];
  const a=history({day:mine.hanja},'seohwa',2027);
  const b=history({day:partner.hanja},'seohwa',2027);
  return {rows,practice:practice.couple(stem.kind,same),history:a.map((r,i)=>({label:r.label,
    text:r.text===b[i].text?'각자 떠올려 보세요. '+r.text:'본인에게 묻고 싶어요. '+r.text+' 상대방에게는 이렇게 물어보세요. '+b[i].text,
    basis:'본인 '+r.basis+' / 상대방 '+b[i].basis})),
    note:'두 분의 일주를 기준으로 풀었어요. 지난 시간은 두 분이 만나기 전이라도 각자 경험한 관계를 떠올려 보세요.'};
}

const fallbacks={
 결혼식:['예식 시간','필수 참석자의 도착 시각부터 확인하세요.','보증 인원을 마지막으로 바꿀 수 있는 날을 물어보세요.','식 시작 시각을 바꿔도 도착이 어렵다면'],
 계약체결:['서명 준비','서명할 두 문서의 최종 수정 내용이 같은지 대조하세요.','서명권자와 지급 담당자가 각각 가능한 시간을 확인하세요.','최종본이 다르거나 서명권자가 참석할 수 없다면'],
 이사:['열쇠와 짐차','잔금 확인 뒤 열쇠를 받을 때까지 짐차가 기다려야 하는지 물어보세요.','나가는 집의 반출과 새집 반입 사이에 이동 시간을 넣고 두 집의 예약을 확인하세요.','짐차 시각을 조정해도 두 집의 예약이 어긋난다면'],
 개업:['첫 주문','공간을 쓰기 시작하는 날부터 가오픈까지 준비할 수 있는 날을 세어 보세요.','주문 변경과 환불이 막혔다면 고친 뒤 다시 시험하고 개업일을 공지하세요.','아직 점검이 끝나지 않았다면']
};
function dates(event,candidates){
  const [best,second]=candidates;
  const [label,check,stop,when]=fallbacks[event];
  const tied=candidates.filter(c=>c.points===best.points);
  const date=c=>c.day.replaceAll('-','.');
  const gap=best.points-second.points;
  const alternate=event==='개업'?candidates.find(c=>c.day>best.day):second;
  const mixed=best.people.some(p=>p.weight<0)&&best.people.some(p=>p.weight>0);
  const people=best.people.map(p=>p.label+' · '+p.relation).join(' / ');
  const bonuses=[best.eventWeight>0?'행사 가점':'',best.folkWeight>0?'손없는 날 가점':''].filter(Boolean);
  const rows=[
    {label:gap?'먼저 볼 날':'공동 1위',text:gap?date(best)+' · '+best.points+'점. '+date(second)+' 후보와 '+gap+'점 차이예요.':tied.map(date).join(' / ')+' 모두 '+best.points+'점이에요. 표시 순서에 우열은 없어요.'},
    {label:date(best)+' · '+best.element+' 기운',text:people+'. '+(bonuses.length?bonuses.join('과 ')+'이 붙었어요.':'행사·손없는 날 가점은 없어요. 감점된 건 아니에요.')},
    {label:label,text:check},
    {label:mixed?'두 분의 기준이 다를 때':'예약하기 전에',text:(mixed?'두 분이 각자 바꿀 수 없는 조건을 하나씩 말해 보세요. ':'')+stop},
    {label:gap?'다른 날을 볼 조건':'동점을 가를 기준',text:gap?when+(alternate?' '+date(alternate)+' 후보를 확인하세요.':' 제출한 날짜 중 더 늦은 날이 없어요. 준비가 끝나는 날을 새로 잡으세요.'):({결혼식:'양가가 무리 없이 도착할 수 있는 예식 시간을 우선하세요.',계약체결:'수정 사항을 읽고 양쪽이 다시 확인할 시간이 긴 날을 남기세요.',개업:'점검이 늦어진 경우에는 준비를 마칠 수 있는 쪽을 고르세요. 날짜를 앞당기지 마세요.',이사:'반출이 늦어져도 새집 예약을 지킬 수 있는 날을 고르세요.'})[event]}
  ];
  return {rows,practice:practice.dates(event,candidates),note:'입력한 후보 안에서만 비교했어요. 점수는 행사 성공 확률을 뜻하지 않아요.'};
}
module.exports={featured,couple,dates};
