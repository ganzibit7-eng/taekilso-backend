'use strict';
const accountReport = require('./account-report');
const {buildDepth} = require('./relationship-depth');
const PRODUCT = 'taekilso_relationship_report';
const PRICE = 7900;
const NAME = '두 사람 관계 리포트';
const COLLECTION = 'relationshipReports';
const STEMS = '갑을병정무기경신임계';
const BRANCHES = '자축인묘진사오미신유술해';
const STEM_HANJA = '甲乙丙丁戊己庚辛壬癸';
const BRANCH_HANJA = '子丑寅卯辰巳午未申酉戌亥';
const STEM_ELEMENTS = '목목화화토토금금수수';
const BRANCH_ELEMENTS = '수토목목토화화토금금토수';
const NEXT = {목:'화',화:'토',토:'금',금:'수',수:'목'};
const STYLE = {
  목: { asset:'새로운 가능성을 찾아 제안하는 힘', line:'새로운 방법을 한 번만 시험해 보고, 다음 주에 계속할지 같이 정해요.' },
  화: { asset:'관심이나 마음을 말로 먼저 표현하는 힘', line:'이 얘기가 내게 왜 중요했는지 먼저 2분만 들어줄래요? 그다음 방법을 같이 고르고 싶어요.' },
  토: { asset:'일상에서 서로 지킬 수 있는 약속을 만드는 힘', line:'이번 주에 실제로 지킬 수 있는 약속 하나만 골라요. 어려운 점은 미리 말해 줘요.' },
  금: { asset:'여러 선택을 정리해 합의할 기준을 세우는 힘', line:'꼭 지켰으면 하는 기준 하나와 서로 양보할 수 있는 조건 하나씩만 말해 봐요.' },
  수: { asset:'상대의 사정을 듣고 계획을 유연하게 고치는 힘', line:'내가 놓친 사정이 있는지 듣고 싶어요. 오늘 저녁에는 둘이 고른 선택지를 하나로 좁혀 봐요.' }
};

function validate(input) {
  const { first, second } = input || {};
  if (![first,second].every(i=>Number.isInteger(i)&&i>=0&&i<60)) {
    throw accountReport.failure(400,'INVALID_RELATIONSHIP','두 분의 생년월일과 달력 기준을 다시 확인해 주세요.');
  }
  return { first,second };
}

function person(index) {
  const stem=index%10, branch=index%12;
  return {
    day:STEMS[stem]+BRANCHES[branch], hanja:STEM_HANJA[stem]+BRANCH_HANJA[branch],
    stem:STEM_ELEMENTS[stem], branch:BRANCH_ELEMENTS[branch]
  };
}

function relation(a,b) {
  if (a===b) return { kind:'same', label:'같은 오행', text:`두 분 모두 ${a} 기운을 공유해요.` };
  const toward = element => element + (['목','금'].includes(element) ? '으로' : '로');
  if (NEXT[a]===b) return { kind:'support', label:'상생', text:`본인의 ${a}에서 상대방의 ${toward(b)} 이어지는 조합이에요.` };
  if (NEXT[b]===a) return { kind:'support', label:'상생', text:`상대방의 ${b}에서 본인의 ${toward(a)} 이어지는 조합이에요.` };
  return { kind:'tension', label:'상이한 오행·상극', text:`본인의 ${a} 기운과 상대방의 ${b} 기운은 전통 오행에서 서로 조율이 필요한 조합으로 봐요.` };
}

function present(report) {
  if (report?.version !== 'relationship-day-pillar-1' || report.edition >= 3 || report.people?.length !== 2) return report;
  const [mine,partner] = report.people;
  if (![mine.stem,mine.branch,partner.stem,partner.branch].every(element=>Object.hasOwn(NEXT,element))) return report;
  const stem=relation(mine.stem,partner.stem), branch=relation(mine.branch,partner.branch);
  const comparisons=[stem,branch];
  return {...report,
    evidence:report.evidence.map((item,index)=>({...item,detail:comparisons[index]?.text || item.detail})),
    ...buildDepth(stem.kind,branch.kind)
  };
}

const jointStyle={
  목:['새 방법을 먼저 제안해요','한 가지를 시험할 기회','아이디어만 늘고 첫 시도가 늦어져요. 함께 바로 해 볼 것 하나를 고르세요.'],
  화:['표정과 말투에서 마음을 읽어요','마음을 알아주는 말','감정이 올라오면 서로 말이 빨라져요. 상대가 말을 끝낼 때까지 내 해명은 잠시 미뤄요.'],
  토:['앞으로 지킬 일정을 먼저 그려요','실제로 지킬 수 있는 약속','챙겨야 할 일을 서로 말없이 맡기 쉬워요. 한 사람이 빠져도 되는 날을 미리 정해요.'],
  금:['무엇을 지킬지부터 분명히 해요','둘 다 납득할 기준','원칙을 따지다 보면 마음이 상한 이유가 밀려나요. 이번만 예외로 두고 싶은 일을 먼저 물어요.'],
  수:['상대의 사정을 들은 뒤 움직여요','충분히 생각하고 답할 여유','서로 기다리다 둘 다 대답을 미루기 쉬워요. 결론을 못 내더라도 다음에 이야기할 때를 정해요.']
};
const asks={
  목:'어떤 것부터 한번 해 보고 싶어?',화:'지금 어떤 마음인지 먼저 들려줄래?',토:'언제까지 뭘 정해 두면 마음이 편할까?',금:'이건 꼭 지켰으면 하는 조건이 있어?',수:'조금 더 생각해 보고 얘기할까?'
};
const weekend={목:'새로운 곳을 가 보자는 제안',화:'함께하고 싶다는 반가운 표현',토:'비워 둘 시간까지 정한 약속',금:'어디까지 맞출지 정하는 대화',수:'각자 생각해 보고 답할 여유'};
const rhythmAdvice={
  same:'일상에서는 말하지 않아도 통한다고 여기기 쉬워요. 쉬는 날 각자 바라는 걸 따로 적고 답을 맞춰 봐요.',
  support:'일상에서는 제안한 쪽과 맞춰 주는 쪽이 굳어지기 쉬워요. 다음 약속은 평소 맞춰 주던 사람이 먼저 골라요.',
  tension:'일상의 속도가 다를 때는 모든 걸 함께 정하지 마세요. 꼭 지킬 시간만 맞추고 그 전후는 각자 편한 대로 써요.'
};
function pairAdvice(mine,partner,branch){
  const [a,want,shared]=jointStyle[mine.stem], [b,other]=jointStyle[partner.stem];
  const same=mine.stem===partner.stem;
  return {
    summary:(mine.branch===partner.branch?'주말 약속을 잡을 때 두 분 모두 '+weekend[mine.branch]+'에 마음이 놓이기 쉬워요. ':'“주말에 볼까?”라는 말에서 본인이 기대하는 건 ‘'+weekend[mine.branch]+'’, 상대가 바라는 건 ‘'+weekend[partner.branch]+'’일 수 있어요. ')+(same?'두 분 다 '+a:'본인은 '+a+'. 상대방은 '+b)+'. '+rhythmAdvice[branch],
    gift:same?'두 사람에게 공통으로 보이는 장점은 '+STYLE[mine.stem].asset+'이에요. 두 사람이 같은 일을 잘할수록 아무도 맡지 않은 일이 무엇인지도 짚어 보세요.':null,
    friction:same?shared:'본인이 바라는 건 ‘'+want+'’, 상대방에게 먼저 필요할 수 있는 건 ‘'+other+'’예요. 서로 어느 쪽을 먼저 챙길지 묻지 않으면 배려한 일도 엇갈려요.',
    nextStep:same?'다음에 “나도 그래”라는 답이 나오면, 각자 그 이유까지 말해 보세요. 같은 선택을 해도 마음에 걸리는 조건은 다를 수 있어요.':'다음에 결정을 앞두면 내 결론을 꺼내기 전에 “'+asks[partner.stem]+'” 하고 물어보세요. 짐작과 다른 답이 오면 그 답부터 들어요.'
  };
}

function calculate({first,second}) {
  const mine=person(first), partner=person(second);
  const stem=relation(mine.stem,partner.stem), branch=relation(mine.branch,partner.branch);
  const advice=pairAdvice(mine,partner,branch.kind);
  const myStyle=STYLE[mine.stem], theirStyle=STYLE[partner.stem];
  const strengths={
    same:'서로 비슷한 말에 마음이 놓이기 쉬워요. 그럴수록 “내 마음 알지?” 하고 넘어가기보다 “그때 내 편을 들어 줘서 든든했어”처럼 좋았던 순간을 콕 집어 말해 주세요.',
    support:'한 분이 꺼낸 생각에 다른 분이 살을 붙일 때 호흡이 잘 맞아요. 여행을 준비한다면 가고 싶은 곳을 고른 분과 실제로 예약하는 분이 비용까지 같이 정하는 게 좋아요.',
    tension:'두 분은 큰일을 앞두고 서로 놓친 조건을 짚어 주기 좋아요. 다만 기대에 차서 꺼낸 말에 걱정부터 보태면 반대로 들릴 수 있어요. 마음에 드는 점을 먼저 말한 뒤 걱정되는 부분을 물어보세요.'
  };
  const rhythm={
    same:'쉬는 날에 비슷한 속도를 원할 수 있어요. 다만 둘 다 같은 마음일 거라 넘겨짚지 말고, 함께할 시간과 각자 쉴 시간을 따로 정해 보세요.',
    support:'한 사람의 제안을 다른 사람이 일정에 맞춰주는 장면을 떠올려 볼 수 있어요. 한 번은 먼저 제안한 사람이 시간까지 조정해 보세요.',
    tension:'특히 조심할 건 갑자기 약속을 바꿔야 할 때예요. 취소한다는 말만 남기면 기다린 쪽이 다시 날짜까지 잡아야 해요. 사정이 생긴 분이 다음에 가능한 시간까지 먼저 건네세요.'
  };
  return {
    version:'relationship-day-pillar-1',
    people:[mine,partner],
    brief:require('./paid-brief').couple(mine,partner,stem,branch,asks),
    evidence:[
      { title:'일간 오행 · 의견을 꺼내는 방식', relation:stem.label, detail:stem.text },
      { title:'일지 오행 · 일상에서 맞추는 속도', relation:branch.label, detail:branch.text }
    ],
    summary:advice.summary,
    strengths:[
      { title:'대화가 잘 풀릴 때', detail:strengths[stem.kind] },
      { title:'서로에게서 빌려 쓸 강점', detail:advice.gift||`본인의 강점은 ${myStyle.asset}, 상대방의 강점은 ${theirStyle.asset}이에요. 이번에 함께 결정할 일에서 각자 더 편하게 맡을 수 있는 역할을 하나씩 골라 보세요.` }
    ],
    friction:[
      { title:'답장이나 약속이 달라졌을 때', detail:rhythm[branch.kind] },
      { title:'중요한 결정을 한자리에서 내려야 할 때', detail:advice.friction }
    ],
    conversations:[
      { title:'답장이 늦어 마음이 쓰일 때', ...{
        same:{first:'바쁠 때 둘 다 조용해지는 편인지 궁금해요. 늦게 답해도 서로 불편하지 않은 시간대를 맞춰볼까요?',second:'평일 저녁까지는 답이 늦어도 괜찮아요. 그날 약속에 영향이 있으면 한 줄 먼저 남기기로 해요.'},
        support:{first:'다음 약속은 내가 먼저 제안할게요. 시간 정하기가 어려우면 언제 다시 얘기할지 알려줄래요?',second:'오늘 9시쯤 가능한 시간을 두 개 보낼게요. 다음번에는 내가 먼저 날짜를 제안해 볼게요.'},
        tension:{first:'오늘 답장이 없어서 일정이 바뀐 건지 궁금했어요. 바쁠 때는 늦게 답한다고 한 줄만 남길 수 있을까요?',second:'길게 답할 여유가 없을 때는 한 줄 남길게요. 오늘은 저녁 9시쯤 이야기할 수 있어요.'}
      }[branch.kind] },
      { title:'서로 다른 선택지를 밀고 있을 때', first:myStyle.line, second:mine.stem===partner.stem
        ?'좋아요. 나는 이 결정에서 한 가지 더 바라는 점이 있어요. 먼저 서로의 우선순위를 말하고 같이 정해요.'
        :theirStyle.line },
      { title:'말이 격해져 다시 이야기하고 싶을 때', first:'아까 내 말이 어떻게 들렸는지 먼저 듣고 싶어요. 지금 힘들면 20분 쉬고 8시에 다시 이야기할까요?', second:stem.kind==='same'
        ?'지금은 어려우면 멈춰도 돼요. 비슷하게 생각할 거라고 넘겨짚은 부분부터 서로 확인해요.'
        :stem.kind==='support'?'좋아요. 이번에는 내가 먼저 들을게요. 그다음 역할을 바꿔서 2분씩 말해봐요.'
        :'좋아요. 다시 이야기할 때는 누가 맞는지보다 다음번에 다르게 할 행동을 하나씩 말해요.' }
    ],
    nextStep:advice.nextStep,
    note:'두 사람이 태어난 날을 기준으로, 의견을 꺼내는 방식과 일상의 속도를 각각 비교했어요. 태어난 시간이나 관계의 미래까지 판단하는 풀이는 아니에요. 본문에서 떠올린 장면이 실제로 있었는지 확인하고, 둘에게 맞는 제안만 골라 써보세요.',
    ...buildDepth(stem.kind,branch.kind)
  };
}

const CONFIG = {product:PRODUCT,price:PRICE,name:NAME,collection:COLLECTION,orderKey:'relationshipReportId',validate,calculate,present,
  acceptedPrices:[PRICE,4900,3900,5900],requirePriceConfirmation:true,
  listSummary:report=>({days:report.people.map(person=>person.day)})};
const run = (...args) => accountReport.run(CONFIG, ...args);
module.exports = {CONFIG,validate,calculate,run,present};
