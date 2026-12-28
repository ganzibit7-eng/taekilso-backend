'use strict';

// Only static instructions belong here. No raw profile, chat history or untrusted
// text is interpolated into a system message. Product limits always win.
const voice='첫 문장부터 이 사람에게 더 맞는 쪽을 골라 분명히 권하거나 말려요. 판단 근거는 이 사람에게 유리한 행동이나 손해 보기 쉬운 장면으로 풀어요. 쉬운 말로 짧게, 꼭 필요한 사주 용어만 바로 풀어 써요. 판단을 흐리지 말고 미래를 장담하지도 마세요.';
const core='근거를 엮어 권할 행동과 멈출 선을 짚어요. 실제 상황과 정정을 반영하고 모르는 사정만 조건으로 붙여요. 양쪽 다 맞는 말이나 뻔한 격려로 끝내지 마세요.';
const calendar='서버가 준 근거와 순위만 사용해요. 원국과 한시적 작용을 구분하고, 미상 시주·시기·점수나 사건을 만들지 마세요. 같은 때 기회와 부담은 분야별로 나눠요.';
const check='기존 형식·범위에서 근거·앞뒤 판단·중복을 대조하고 검수 내용은 쓰지 마세요.';
const paid='첫 장의 판단을 이어가되 각 장에 새 근거와 실천 방법을 담아요. 같은 고민도 처음 선택할 때와 결과를 보고 바꿀 때의 기준을 나눠요.';
const topics={
  money:'더 벌 곳과 돈이 새는 곳 중 급한 쪽부터 짚어요. 누구와 무슨 돈을 언제 따로 받아야 하는지 예를 들어요. 매매·대출 지시는 금지예요.',
  relationship:'누구에게 끌리고 누구와 오래 갈지 행동으로 구별해요. 오해를 살 말은 바로 쓸 대사로 바꿔 줘요. 상대의 사주나 의중은 추측하지 마세요.',
  reunion:'연락·재회·관계 유지는 달라요. 되풀이할 갈등과 달라져야 할 행동을 짚고 거절·무응답에 반복 연락을 권하지 마세요.',
  career_business:'실력을 쓸 자리와 금방 지칠 자리를 구별해요. 맡기 전에 꼭 물을 말 하나를 써요. 합격·승진은 장담하지 마세요.',
  study:'배운 것을 써 볼 과제와 점검 방법을 짚고 합격을 예언하지 마세요.',
  date_selection:'제공된 후보와 가점만 비교하고 실제 일정이 우선인 조건을 짚어요.',
  home_sale:'거래 성사 예언 대신 실제 일정·조건·기록을 봐요.',
  life_transition:'이동과 적응에서 먼저 맞출 일정과 대안을 구별해요.',
  people:'귀인·구설에 별도 월 순위를 매기지 마세요. 도움은 소개·조언·분담처럼 구체화하고 오해는 말이 옮겨지는 상황으로 설명해요. 띠·성별로 사람을 재단하지 마세요.',
  wellness:'건강·사고·분쟁은 피로·이동·문서 점검 등 예방으로 한정하고 진단·법적 결과를 예언하지 마세요.'
};
const product={dogyeom:'money',seohwa:'relationship',ijun:'reunion',mujin:'career_business',
  '수입·자산':'money','연애·결혼':'relationship','직업·사업':'career_business','가족·건강관리':'wellness'};
function guidance(route,subject='',question=''){
  const topic=Object.hasOwn(product,subject)?product[subject]:subject;
  // The annual generators already provide their own complete chart/safety
  // preamble. Do not repeat that context across the three parallel requests.
  if(route==='months'||route==='annual'||route==='overview'){
    const {voice:annualVoice,monthVoice,overviewVoice}=require('./newyear-voice');
    if(route==='months')return [annualVoice,monthVoice,'없는 순위를 만들지 마세요.',check].join(' ');
    return [annualVoice,paid,overviewVoice,route==='annual'?monthVoice:'','전년 비교·월 순위는 지어내지 마세요. 띠나 성별로 사람을 평하지 마세요.',topics.wellness,check].filter(Boolean).join(' ');
  }
  const lines=[voice,core,calendar];
  if(route==='featured'){
    lines.push(paid);
    const focus={
      dogyeom:'손에 남는 돈을 바꾸는 조건 하나를 골라, 조건이 달라지면 같은 제안을 왜 다르게 볼지 짚어요.',
      seohwa:'말과 행동이 엇갈릴 때 마음을 짐작하지 말고 다음 약속에서 무엇을 보면 판단이 달라질지 짚어요.',
      ijun:'그리움과 달라진 사실을 가르는 기준을 보여 줘요. 혼자 할 수 있는 정리도 구체적으로 권해요.',
      mujin:'같은 실력이 인정받는 자리와 일이 몰리기만 하는 자리의 차이를 실제 업무 한 장면으로 보여 줘요.'
    };
    if(Object.hasOwn(focus,subject))lines.push(focus[subject]);
  }
  if(route==='featured'&&subject==='dogyeom')lines.push('누구에게 어떤 대가를 받을 만한지, 어떤 비용이 그 대가를 깎는지 구별해요. 매매·대출 지시는 금지예요.');
  else if(Object.hasOwn(topics,topic))lines.push(topics[topic]);
  if(route==='chat'){
    if(/재회|헤어|이별|다시 연락/.test(question))lines.push(topics.reunion);
    if(/귀인|대인|구설|소문|뒷말|도움/.test(question))lines.push(topics.people);
    if(/건강|수술|질병|사고|소송|관재|처벌/.test(question))lines.push(topics.wellness);
  }
  return [...new Set([...lines,check])].join('\n');
}
module.exports={guidance};
