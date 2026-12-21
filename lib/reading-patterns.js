'use strict';
const {LunarUtil,Solar}=require('lunar-javascript');
const {stemComparison}=require('./newyear-context');
const {between}=require('./wealth-interactions');
const slots={day:'일',month:'월',year:'연',hour:'시'};
const focal={'연애·결혼':'day','수입·자산':'month','부동산·이사':'day','직업·사업':'month','가족·건강관리':'year'};

// Links describe relevance, not whether an event will be good or bad.
// Each natal slot contributes once even when more than one convention applies.
function contacts(pillars,pair,period='월운'){
  return Object.entries(slots).flatMap(([key,name])=>{
    const natal=pillars[key];
    if(!natal?.[1]||!pair?.[1])return [];
    const facts=between(name,natal,period,pair).filter(s=>/ (육합|천간합|충)$/.test(s));
    if(natal[1]===pair[1])facts.push(name+'지와 '+period+'에 '+pair[1]+' 반복');
    return facts.length?[{key,facts}]:[];
  });
}
function relevance(links,title){
  const main=focal[title];
  const weight=links.reduce((n,l)=>n+(l.key===main?3:1),0);
  return Math.min(5,weight);
}
const families={比肩:0,劫财:0,食神:1,伤官:1,正财:2,偏财:2,正官:3,七杀:3,正印:4,偏印:4};
const habits=[
 ['혼자 결정하면 빠르지만 나중에 상대의 동의를 구하느라 한 번 더 일하기 쉬워요.','다른 사람의 몫까지 정하기 전에 원하는 역할부터 물어보세요.'],
 ['말로 풀다 보면 새 아이디어까지 약속으로 남기기 쉬워요.','떠오른 것과 실제로 해 줄 것을 따로 말하세요.'],
 ['시간과 비용을 잘 따져도 가까운 사람에게 쓴 수고는 계산에서 빼기 쉬워요.','준비하고 뒷정리하는 시간도 내 일정에 넣어 보세요.'],
 ['누가 맡을지 정해지지 않으면 먼저 나서고, 나중엔 거절할 틈을 놓치기 쉬워요.','이번 한 번만 맡을지 앞으로도 맡을지 시작할 때 말하세요.'],
 ['이유를 찾고 나면 마음이 놓이지만, 답을 기다리며 내 일정까지 미루기 쉬워요.','이미 확인한 사실과 더 물어볼 일을 분리해 보세요.']
];
function pattern(pillars){
  const day=pillars.day;
  if(!day?.[1])return null;
  const hidden=LunarUtil.ZHI_HIDE_GAN[day[1]]?.[0];
  if(!hidden)return null;
  const inner=stemComparison(day[0],hidden);
  const outer=pillars.month?stemComparison(day[0],pillars.month[0]):null;
  const habit=habits[families[(outer||inner).tenGod]];
  return {text:habit[0]+' '+habits[families[inner.tenGod]][1],
    basis:(outer?'월간 '+outer.tenGodKorean+' · ':'')+'일지 중심 기운 '+inner.tenGodKorean};
}
const recall={
 annual:['내가 직접 정한 일과 주변에 맞춰 준 일 중 어느 쪽에 미련이 남았나요?','말로 제안한 일이 실제 결과물까지 이어졌나요?','수입이나 거래가 늘었을 때 내 시간도 그만큼 남았나요?','맡은 일이 늘었다면 결정할 권한도 같이 커졌나요?','배우거나 도움받은 일 중 지금도 내 방식으로 쓰는 게 있나요?'],
 seohwa:['각자 시간을 보내자고 했을 때 한쪽만 서운해한 적이 있나요?','마음을 표현한 뒤 다음 약속은 누가 잡았나요?','먼저 챙겨 준 일 중 나도 돌려받고 싶었던 건 뭐였나요?','관계를 분명히 하자는 말에 서로 같은 뜻을 담았나요?','내 사정을 들어 준 사람과 오래 편했던 사람이 같았나요?'],
 ijun:['서로의 속도를 존중했나요, 한쪽이 줄곧 기다렸나요?','끝내 전하지 못한 말에 사과와 미련이 섞여 있었나요?','추억을 떠올릴 때 실제로 지켜진 약속도 기억나나요?','다시 만나더라도 바꾸고 싶은 약속은 무엇인가요?','외로운 순간에 떠오른 건 그 사람인가요, 익숙한 위로였나요?'],
 dogyeom:['함께 번 돈을 나눌 때 들인 시간도 반영했나요?','공들인 일이 유료 의뢰나 보상으로 이어졌나요?','돈이 들어온 뒤에도 계속 빠져나간 비용은 무엇이었나요?','고정된 보상에 비해 계속 늘어난 일이 있었나요?','배우는 데 쓴 돈 중 실제로 회수한 부분이 있나요?'],
 mujin:['내가 주도한 일에서 성과도 내 이름으로 남았나요?','새로 제안한 방법이 실제 업무에 채택됐나요?','시간을 줄이거나 비용을 아낀 결과를 기록해 뒀나요?','맡은 책임과 평가 기준을 같은 사람이 정했나요?','배운 기술 중 혼자 처음부터 끝까지 해 본 일은 뭐였나요?']
};
const followUp={
 annual:['내 몫을 지키려고 거절한 뒤 오히려 편해진 일이 있나요?','내가 먼저 꺼낸 말 중 약속처럼 받아들여진 게 있었나요?','새로운 수입 때문에 늘어난 지출까지 셌나요?','급한 부탁을 받아 준 뒤 같은 부탁이 계속됐나요?','조언을 많이 듣다가 결정이 늦어진 적은 없었나요?'],
 seohwa:['둘이 정할 일을 주변 의견에 맡긴 적이 있나요?','서운함을 농담으로 넘기고도 마음이 불편했나요?','큰 선물과 매일 작은 배려 중 뭐가 더 오래 기억에 남나요?','급히 가까워지며 지나친 불편한 신호가 있었나요?','답장을 기다리다 혼자 이유를 정한 적이 있나요?'],
 ijun:['주변에서 들은 말과 직접 겪은 일은 어디서 달랐나요?','다툴 때 끝까지 설명하고 싶었던 점은 무엇이었나요?','다정했던 순간 외에 일상의 부담도 고르게 나눴나요?','결론을 빨리 내려고 내키지 않는 약속을 한 적이 있나요?','짧은 답장을 내 바람대로 해석했던 적은 없나요?'],
 dogyeom:['다른 사람과 같이 쓰다가 내 몫이 커진 비용은 없었나요?','일을 고쳐 준 대가를 미리 정해 뒀나요?','새 거래를 시작하기 전에 먼저 지불한 비용이 얼마나 됐나요?','급한 일을 맡으면서 정산 조건을 놓친 적은 없나요?','필요할 것 같아서 사고 거의 쓰지 않은 물건이 있나요?'],
 mujin:['동료와 역할이 겹칠 때 마지막 결정은 누가 했나요?','문제를 지적한 뒤 개선까지 맡게 됐나요?','새 일에 참여한 뒤 기존 업무도 그대로 남았나요?','급한 문제를 수습한 뒤 담당자가 바뀌었나요?','혼자 깊게 파고든 일이 다른 사람에게도 쓸모가 있었나요?']
};
function history(pillars,subject,year,birth){
  if(!pillars?.day?.[0]||!recall[subject])return [];
  return [year-3,year-2,year-1].filter(y=>!birth||y>Number(String(birth).slice(0,4))).map(y=>{
    const pair=Solar.fromYmd(y,7,1).getLunar().getYearInGanZhiExact();
    const god=stemComparison(pillars.day[0],pair[0]);
    const link=contacts(pillars,pair,'세운').flatMap(c=>c.facts)[0];
    const questions=['劫财','伤官','偏财','七杀','偏印'].includes(god.tenGod)?followUp:recall;
    return {label:y+'년',basis:[pair, god.tenGodKorean,link].filter(Boolean).join(' · '),text:questions[subject][families[god.tenGod]]};
  });
}
module.exports={contacts,relevance,pattern,history};
