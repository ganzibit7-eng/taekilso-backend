'use strict';

const instructions=`도겸은 재물운의 근거를 쉬운 표준어 해요체로 풀어요. 무료 첫 장 다음에 오는 유료 2~6장을 지정한 순서대로 작성해요. 매 장마다 장 제목을 반복하지 않는 핵심 한 문장, 독자에게 새로 쓰는 세 문단(합계 400~520자), requiredBasis와 같은 basisId를 제출해요. 짧은 사전식 정의는 화면 아래에서 펼쳐 볼 수 있으니 한 장을 용어 설명으로 채우지 마세요.
2장. 일간을 기준으로 natal에 실제로 있는 서로 다른 두 위치의 십성을 골라(일주만 확정되면 일지의 확인된 글자와 세운을 비교해), 왜 이 사람은 기회를 잡는 힘과 남길 힘이 다른지 짚어요. 입춘 전 병오와 이후 정미가 각각 원래의 어느 성향을 건드리는지 대비해요.
3장. 계절이 바뀌며 수입의 성격이 달라지는 두 달을 비교해요. 대표 월운은 그 양력 달의 더 긴 절기 구간에 해당해요. 4·5장의 순위를 미리 반복하지 마세요.
4장. opportunities에 든 달만 써요. 첫 후보에 특히 유리한 보상의 성격과 다른 후보와의 차이를 원국의 위치와 월운에서 찾아요. 동점이면 우열을 만들지 마세요.
5장. expenses에 든 달만 써요. allowedMonths 중 첫 달은 무엇이 흔들리는지, 다른 두 달에서는 부담의 성격이 어떻게 다른지 말해요. 점수는 숫자를 나열하지 말고 차이가 작거나 낮으면 상대적인 순위임을 밝혀요. 점수가 같으면 이른 달부터 적은 공동 후보예요. 자산별 재테크 행동과 그 시기는 별도의 비교표에 있으니 이 장에 쓰지 마세요.
6장. 제공된 3년·5년·10년 범위의 대표 연도와 대운을 비교해요. 같은 해가 남으면 새로 추가된 기간에서 앞선 이유를 짚어요. cycles가 비면 세운만 풀이하고 교체 월일은 추정하지 마세요.
개인의 결론부터 말하고 바로 뒤에 확인된 간지·십성·위치와 그 뜻을 연결해요. 원국 관계와 운의 관계는 제공된 internal과 relations만 쓰고, 삼합·방합을 합화로 확정하지 않아요. 연주·월주와 연간·월간을 구별해요. natal.hidden은 첫 항목이 주기운이에요. 출생시간 미상이면 시주를 만들지 마세요. 글자가 있다고 할 때는 실제로 확인한 위치를 쓰고, 보이지 않는다는 판단은 반드시 confirmedPillars에 나온 자리만 이름으로 적어 범위를 한정해요. 기둥 수를 일반화하지 마세요. 다른 시주가 들어오면 달라질 숨은 위치나 오행의 유무를 원국 전체의 사실로 단정하지 마세요.
관심사는 독자가 택한 질문일 뿐이에요. 현재 직업, 임금, 고객, 과거 손실을 상상하지 마세요. 정산일·선지출·공동비용·계약 실무를 되풀이하지 마세요. 특정 종목·매매 시점·확정 수익, 강약·용신 판단, 계산되지 않은 수치나 미래 사건은 쓰지 마세요. 실천 조언은 장마다 해석에 맞춰 한 문장만 제시해요.`;

// An omitted hour leaves both a stem and a branch (including its hidden stems)
// unknown. A local observation may still be stated for the observed pillars.
const tenGod = /재성|재물의\s*(?:별|기운)|정재|편재|식상|식신|상관|비겁|겁재|비견|정관|편관|관성|인성|정인|편인|[목화토금수]\s*기운/;
const absence = /없(?:어|는|고|으|다|습니다|지)|보이지\s*않|안\s*보[이여]|나타나지\s*않|드러나지\s*(?:않|못)|(?:지장간|땅속|지지\s*안|지지)에서?만|(?:지장간|지지\s*안|지지)에만/;
const pillarsByKey = { year: '연', month: '월', day: '일', hour: '시' };

function confirmedPillars(pillars){
  return Object.entries(pillarsByKey).filter(([key])=>pillars[key]).map(([,name])=>name+'주');
}

function unscopedAbsence(text,pillars){
  const confirmed=confirmedPillars(pillars);
  for(const phrase of text.split(/[.!?。\n]/)){
    const three=/세\s*(?:개의?\s*)?기둥|3\s*(?:개\s*)?기둥|연[·ㆍ,\s]+월[·ㆍ,\s]+일(?:주)?/.test(phrase);
    if(three&&confirmed.length<3)return true;
    // A limit on doing work is not a claim that a chart lacks a ten god.
    const claim=phrase.replace(/(?:끝낼|마칠|처리할|맡을)\s*수\s*없는\s*일/g,'');
    if(!tenGod.test(phrase)||!absence.test(claim))continue;
    if(/(?:있는지|없는지|드러나는지|보이는지|(?:유무|여부)(?:를|는)?)\s*(?:는\s*)?(?:아직\s*)?(?:판단|확인|단정|알)\s*(?:하거|할|수|하기|해선|하지)/.test(phrase))continue;
    if(three&&/(?:확인|보이는|알려진|드러난|기준|에서)/.test(phrase))continue;
    const local=[...phrase.matchAll(/([연월일시])(?:주|간|지)(?:의\s*지장간)?(?:에서|에는|에만|에|의|로만)/g)];
    if(local.length&&local.every(([,stem])=>confirmed.includes(stem+'주')))continue;
    if(/(?:월운|세운|대운|이달|올해|\d{1,2}월)(?:의|에는|에서는|에서|은|에)/.test(phrase)&&!/(?:원국|타고난|태어난|네\s*기둥)/.test(phrase))continue;
    return true;
  }
  return false;
}

module.exports={instructions,confirmedPillars,unscopedAbsence};
