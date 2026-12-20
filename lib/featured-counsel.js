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
function consultationPlan(id,seed){
  const interest=interests[id]?.[seed.choice];
  if(!interest)return {};
  const clues=seed.context.readings.slice(0,2).map(a=>a.id);
  return {interest,clues,questions:prompts[id]};
}
const instructions='consultation의 clues는 무료 첫 장의 근거 ID예요. 두 단서가 함께 작용할 때 잘하는 선택이 어디서 손해로 바뀌는지 requiredBasis와 연결해요. interest는 고민의 초점이며 사실이 아니에요. questions는 2~6장 순서의 집필 질문이에요. 근거에 맞는 경우만 본문에 녹이고 질문을 옮겨 적지 마세요. 근거와 무관한 상반된 성격, 장마다 같은 처방, 낯선 한자 나열은 빼요.';
function unsupportedAdvice(text,id){
  const sentences=String(text).split(/[.!?\n]/);
  return sentences.some(s=>{
    if(/(?:귀인(?:운)?|구설수?)(?:은|는|이|가)?\s*(?:가장|최고|찾아옵니다|찾아와요|생겨요|터집니다)|(?:천을|천덕|월덕)귀인/.test(s))return true;
    if(/(?:단정|보장|확정|예측|장담).{0,8}(?:않|없|어렵)/.test(s))return false;
    if(id==='ijun'||id==='seohwa'){
      if(/상대(?:방)?(?:는|가|도)\s*(?:아직|여전히|분명|사실은)?\s*(?:당신을|나를|본인을)?\s*(?:그리워해요|사랑해요|기다리고 있어요|미련이 있어요|연락해 와요)/.test(s))return true;
      if(/(?:거절|답이 없|답장이 없|무응답|차단).{0,18}(?:계속|다시|한 번 더)\s*(?:연락|보내|찾아가)\s*(?:해 보세요|하세요|세요|보세요|봐요)/.test(s))return true;
    }
    return /(?:반드시|무조건|틀림없이|확실히)\s*.{0,12}(?:취업|이직|연락|결혼|재회|승진|합격|수익)(?:이|을|에)?\s*(?:해요|돼요|와요|납니다|합니다|성공)/.test(s);
  });
}
module.exports={consultationPlan,instructions,unsupportedAdvice};
