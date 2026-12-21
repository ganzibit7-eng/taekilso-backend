'use strict';

// The order matches chapters 2–6. These are questions to answer from the
// supplied evidence, never new scores, observed facts or customer history.
const prompts={
  seohwa:[
    '새 인연을 만날 때와 이미 가까운 사이에서 같은 장점이 어떻게 다르게 보이나',
    '다가가도 좋을 때와 오해부터 풀 때는 어떤 행동으로 구분하나',
    '처음 끌리는 사람과 오래 편한 사람은 서운함을 말했을 때 어떻게 다르게 반응하나',
    '관계의 속도를 바꾸기 전 서로 확인할 의사는 무엇인가',
    '시간이 지나도 양보하면 힘들어지는 관계의 조건은 무엇인가'
  ],
  ijun:[
    '그리운 것과 다시 만날 이유를 어떻게 가르나',
    '내 마음을 정리할 때와 서로 대화할 여지를 볼 때를 가르는 근거는 무엇인가',
    '지난 인연에서 되풀이하기 쉬운 갈등을 다음 관계에서는 어디서 끊을까',
    '서로 대화를 원하더라도 다시 만나기 전 무엇이 행동으로 달라져야 하나',
    '긴 안목에서 과거의 인연과 새 인연을 각각 어떤 기준으로 볼까'
  ],
  mujin:[
    '지금 잘하는 일을 더 맡는 것과 다른 역할에 도전하는 것 중 어디에 힘을 쓸까',
    '실력을 보여 줄 때와 책임만 커질 때는 어떻게 다른가',
    '실력이 드러나는 업무 한 가지와 같은 일을 해도 지치는 업무 환경의 차이는 무엇인가',
    '옮겨도 같은 불만이 반복될 조건을 어떤 질문으로 걸러낼까',
    '길게 봤을 때 직접 해내는 실력과 사람을 이끄는 힘 중 무엇이 언제 더 쓰이나'
  ],
  dogyeom:[
    '올해 내 재주가 돈으로 이어지려면 무엇이 바뀌어야 하나',
    '새 일에서 처음 버는 돈과 같은 재주로 다시 버는 돈의 차이가 드러나는가',
    '남이 값을 치를 만한 내 강점은 무엇이고 기회를 흘리는 버릇은 무엇인가',
    '수입이 늘어도 실제 남는 돈이 줄어드는 선택을 어디서 멈출까',
    '어떤 수입을 꾸준히 남겨 둘지 판단할 기준이 언제 달라지나'
  ]
};
const interests={
  seohwa:['답장의 빠르기와 약속을 지키는 태도','먼저 말 거는 부담과 화해를 서두르는 부담','서운함을 참다가 말이 세지는 순간'],
  ijun:['말하고 싶은 마음과 상대가 대화를 받아들일 여지','기다리는 동안 놓치기 쉬운 내 생활'],
  mujin:['집중이 잘되는 업무 순서','책임질 결과에 비해 부족한 결정권','내 기여가 평가에서 빠지는 대목'],
  dogyeom:['추가로 들이는 시간에 비해 남는 대가','돈을 받기 전에 내 돈이 묶이는 부담','함께 벌거나 쓸 때 한쪽만 떠안는 부담']
};
// Personalise the editorial questions using the two signals already shown in
// the first chapter. They do not assign a new score or a different month.
const decisions={
  seohwa:{
    peer:['혼자 쉴 시간과 함께할 시간이 겹칠 때 무엇을 먼저 말할까','서로 다른 생활 속도를 어떻게 맞출까'],
    expression:['호감을 표현할 때 어떤 말이 부담으로 바뀔까','서운함이 비꼬는 말이 되기 전에 뭐라고 말할까'],
    practical:['첫 만남에서 분위기를 이끄는 힘이 언제 부담이 될까','호의가 한 사람의 몫으로 굳어지기 전 무엇을 나눌까'],
    trust:['관계의 기준을 언제 먼저 꺼내는 게 좋을까','약속이 달라졌을 때 어떤 반응을 살필까'],
    support:['나를 이해해 주는 말에 마음이 갈 때 무엇을 더 볼까','상대의 사정을 들어주는 것과 내 바람을 접는 경계는 어디일까']
  },
  ijun:{
    peer:['다시 이야기한다면 이번에는 무엇을 양보하지 말아야 할까','다시 가까워져도 각자 정할 일은 무엇일까'],
    expression:['사과와 재회 요청을 한꺼번에 하면 어디서 꼬일까','해명부터 하고 싶을 때 어떤 말을 줄일까'],
    practical:['좋았던 순간과 함께 보낸 일상 중 어디를 다시 볼까','말로 한 약속이 행동으로 달라졌는지 무엇으로 볼까'],
    trust:['예전에 한 약속 때문에 지금도 마음이 묶여 있지는 않은가','서로 원할 때만 대화를 이어 갈 선은 무엇일까'],
    support:['지난 일을 이해한 것과 다시 감당할 수 있는 것은 어떻게 다를까','혼자 짐작한 이유와 직접 확인한 사실을 어떻게 가를까']
  },
  mujin:{
    peer:['내 방식대로 끝낼 일과 처음부터 역할을 나눌 일을 어떻게 가를까','내가 결정할 수 있어야 하는 일은 무엇일까'],
    expression:['낡은 절차를 바꾸고 싶을 때 무엇부터 보여 줄까','새 제안이 말로만 끝나지 않을 자리는 어디일까'],
    practical:['기회를 찾는 일과 끝까지 운영하는 일 중 어디에 힘을 쓸까','수고가 실제 성과로 인정되는지 무엇을 물을까'],
    trust:['책임이 분명할수록 실력이 나는 일은 무엇일까','일을 받기 전 어떤 평가 기준을 확인할까'],
    support:['배운 것을 혼자 익힐 때와 남에게 가르칠 때 어느 쪽에서 성과가 날까','배울 기회가 있는 자리인지 어떻게 가릴까']
  },
  dogyeom:{
    peer:['직접 맡을 몫을 어디까지 정해야 대가가 남을까','여럿이 함께 부담할 비용 중 무엇을 먼저 나눌까'],
    expression:['공들인 결과 중 어디까지가 돈을 받을 일일까','무심코 더 해 주는 일에서 무엇을 줄일까'],
    practical:['새 거래를 넓힐 때 돈이 묶이는 지점은 어디일까','받는 돈에 앞서 나갈 비용 중 무엇을 따져 볼까'],
    trust:['책임질 범위가 커질 때 제값을 받으려면 무엇을 합의할까','약속한 일에 포함되지 않은 부담은 무엇일까'],
    support:['배운 재주를 다시 찾게 만드는 수입으로 어떻게 연결할까','준비에 더 쓰기 전 무엇을 작게 시험할까']
  }
};
// Chapters 3, 4 and 6 need different decisions even with the same concern.
// Column order mirrors the prompts below. Only the selected phrases travel.
const lenses={
  seohwa:{
    peer:['혼자 쉴 시간을 말하기','서로 다른 취미를 대하는 태도','각자의 생활을 지키는 거리'],
    expression:['호감을 먼저 드러내기','농담이 엇갈렸을 때의 반응','표현의 솔직함'],
    practical:['둘이 할 일을 제안하기','만남을 준비할 때의 분담','만남에 쓰는 시간과 비용'],
    trust:['관계의 기준을 묻기','지킬 수 없는 약속을 거절하는 방식','늦어지는 결정의 기한'],
    support:['상대의 설명을 듣기','고민을 털어놓았을 때의 반응','돌봄을 주고받는 균형']
  },
  ijun:{
    peer:['내 의견을 꺼내기','한쪽만 양보하는 문제','각자 선택할 자유'],
    expression:['미처 못 한 말을 정리하기','해명이 말다툼으로 번지는 문제','솔직하게 말할 여지'],
    practical:['평범한 하루를 같이 보낼 여건 살피기','만남의 수고가 한쪽에 쏠리는 문제','생활을 맞추는 부담'],
    trust:['다시 합의할 기준 정하기','이미 한 약속에 매이는 문제','다시 믿어도 될 행동'],
    support:['지난 일을 다르게 이해하기','상대 사정을 내 책임으로 여기는 문제','서로 기대는 정도']
  },
  mujin:{
    peer:['일의 순서를 직접 바꾸기','독립적으로 완성할 업무','독립적으로 판단하는 범위'],
    expression:['개선안을 직접 시험하기','낡은 방식을 개선할 업무','새 방식을 시험할 기회'],
    practical:['새 일감을 제안하기','사람과 기회를 잇는 업무','제안과 운영의 비중'],
    trust:['내 기여를 평가받기','품질 기준을 책임지는 업무','평가와 보상의 기준'],
    support:['배운 기술을 적용하기','배운 것을 동료에게 전하는 업무','전문성을 쌓을 분야']
  },
  dogyeom:{
    peer:['내가 직접 맡을 일 고르기','협업에서 내 기여를 구별하는 힘','혼자 벌 때와 함께 벌 때의 내 몫'],
    expression:['작업 결과를 보여 주기','잘 만든 결과에 값을 붙이는 힘','들인 품과 보수의 균형'],
    practical:['새로운 수입원 찾기','서로 다른 수요를 연결하는 힘','새 거래와 꾸준한 수입의 비중'],
    trust:['보수 조건을 협의하기','책임진 범위를 보상으로 연결하는 힘','책임에 따른 보상 기준'],
    support:['배운 재주를 유료로 제공하기','익힌 기술을 다시 쓰는 힘','배움에 쓴 비용을 회수하는 방식']
  }
};
// Use the same ranked lists shown to the reader. A shared month is not a new score.
function sharedMonths(periods,calendar){
  const groups=calendar
    ? [['수입 기회',calendar.ranking.opportunity],['지출 주의',calendar.ranking.expense]]
    : (periods?.highlights||[]).map(({label,rows})=>[label,rows.map(row=>row.month)]);
  const byMonth=new Map();
  for(const [label,months] of groups){
    for(const month of new Set(months)){
      if(!byMonth.has(month))byMonth.set(month,[]);
      byMonth.get(month).push(label);
    }
  }
  return [...byMonth].filter(([,labels])=>labels.length>1);
}
function consultationPlan(id,seed){
  const interest=interests[id]?.[seed.choice];
  if(!interest)return {};
  const clues=seed.context.readings.slice(0,2).map(a=>a.id);
  const [first,second]=seed.context.readings;
  const questions=prompts[id].slice();
  questions[0]=decisions[id][first?.family]?.[0]||questions[0];
  questions[3]=decisions[id][second?.family]?.[1]||questions[3];
  const primary=lenses[id][first?.family],secondary=lenses[id][second?.family];
  if(primary){
    questions[1]='‘'+primary[0]+'’에 관한 판단은 제공된 달을 비교하면 어떻게 달라지나';
    questions[4]='장기 흐름에서 ‘'+primary[2]+'’에 대한 판단이 달라질 근거가 있나';
  }
  if(secondary){
    const subject='‘'+secondary[1]+'’';
    questions[2]={
      seohwa:subject+'에서 처음 끌리는 사람과 오래 편한 사람은 어떻게 다를까',
      ijun:subject+'가 반복될 조짐은 무엇이고 어디서 멈출까',
      mujin:subject+'를 구체적으로 하나 고르면 어떤 환경에서 빛나고 언제 지치나',
      dogyeom:subject+'을 살리려면 어떤 제안을 고르고 어떤 조건을 거절할까'
    }[id];
  }
  return {interest,clues,questions};
}
const instructions='consultation의 clues는 무료 첫 장의 근거 ID예요. 두 단서가 함께 작용할 때 잘하는 선택이 어디서 손해로 바뀌는지 requiredBasis와 연결해요. interest는 고민의 초점일 뿐 결론이나 사실이 아니에요. 2장 핵심 한 줄은 첫 장의 개인차가 올해 어느 선택을 바꾸는지 구체적인 행동으로 시작해요. 5장은 다른 단서를 살려 그 달에 멈추거나 나설 기준을 짚어요. questions는 2~6장 순서의 집필 질문이에요. 질문은 관점일 뿐 근거가 없으면 빼고 옮겨 적지 마세요. 3장은 지정된 달만 비교하고 6장은 변화가 약하면 지킬 기준을 말해요. 상품명 속 이름은 상담사예요. 독자 이름은 주어지지 않으니 호칭을 생략해요. 같은 처방을 반복하지 마세요.';
// Product titles identify the narrator. A customer name is never sent here.
// Restrict the rewrite to an explicit honorific: 무진 can denote a cycle.
function readerVoice(text){
  return text.replace(/(^|[^\p{L}\p{N}])(?:서화|도겸|이준|무진)[ \t]*님/gu,'$1고객님');
}
function unsupportedAdvice(text,id){
  const sentences=String(text).split(/[.!?\n]/);
  return sentences.some(s=>{
    if(/(?:귀인(?:운)?|구설수?)(?:은|는|이|가)?\s*(?:가장|최고|찾아옵니다|찾아와요|생겨요|터집니다)|(?:천을|천덕|월덕)귀인/.test(s))return true;
    if((id==='ijun'||id==='seohwa')&&/(?:거절|차단|답(?:장|변)?이\s*없|무응답|답하지\s*않|읽씹).{0,45}(?:연락|부탁|보내|찾아가|전해|물어|전화|시도|전달|남겨|건네)(?:을|를|해|하|해\s*보|\s*보|해\s*주)?\s*(?:하세요|세요|봐요|해요|보세요|봅시다|도 돼요)/.test(s))return true;
    if(/(?:단정|보장|확정|예측|장담).{0,8}(?:않|없|어렵)/.test(s))return false;
    if(id==='ijun'||id==='seohwa'){
      if(/상대(?:방)?(?:는|가|도)\s*(?:아직|여전히|분명|사실은)?\s*(?:당신을|나를|본인을)?\s*(?:그리워해요|사랑해요|기다리고 있어요|미련이 있어요|연락해 와요)/.test(s))return true;
      if(/(?:거절|답이 없|답장이 없|무응답|차단).{0,18}(?:계속|다시|한 번 더)\s*(?:연락|보내|찾아가)\s*(?:해 보세요|하세요|세요|보세요|봐요)/.test(s))return true;
    }
    return /(?:반드시|무조건|틀림없이|확실히)\s*.{0,12}(?:취업|이직|연락|결혼|재회|승진|합격|수익)(?:이|을|에)?\s*(?:해요|돼요|와요|납니다|합니다|성공)/.test(s);
  });
}
module.exports={consultationPlan,sharedMonths,instructions,unsupportedAdvice,readerVoice};
