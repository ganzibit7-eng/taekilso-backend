'use strict';
const { Solar } = require('lunar-javascript');
const accountReport = require('./account-report');
const { failure } = accountReport;

const PRODUCT = 'taekilso_date_report';
const PRICE = 5900;
const NAME = '정밀 택일 1건권';
const COLLECTION = 'dateReports';
const ALGORITHM = 'taekil-day-1';
const DAY = 86400000;
const BASE = Date.UTC(1984, 1, 2);
const STEMS = ['갑','을','병','정','무','기','경','신','임','계'];
const BRANCHES = ['자','축','인','묘','진','사','오','미','신','유','술','해'];
const STEM_HANJA = '甲乙丙丁戊己庚辛壬癸';
const BRANCH_HANJA = '子丑寅卯辰巳午未申酉戌亥';
const ELEMENTS = ['목','화','토','금','수'];
const EVENTS = {
  결혼식: { elements: ['화','목'], checklist: ['예식장 확정 가능 시간과 보증 인원을 확인해요.', '양가와 주요 하객의 이동 시간, 대관료 차이를 비교해요.'] },
  이사: { elements: ['토','금'], checklist: ['입주·퇴거와 잔금 일정이 맞는지 확인해요.', '이사업체 견적, 엘리베이터 예약, 주차 시간을 비교해요.'] },
  개업: { elements: ['화','목'], checklist: ['공사와 인허가가 마무리되는 시간을 확인해요.', '인력 배치와 초도 물량, 고객이 방문하기 편한 시간을 비교해요.'] },
  계약체결: { elements: ['금','토'], checklist: ['양측 서류 준비와 서명권자의 일정을 확인해요.', '확정된 조건과 납부 일정을 서명 전에 대조해요.'] }
};

const decisions={
  결혼식:['두 집안에서 꼭 와야 할 분이 예식 시작 전에 도착할 수 있는 날을 남겨요.','보증 인원을 바꿀 수 있는 마지막 날과 예상 손님 수를 대조하세요.','예식 시작 시각에서 이동 시간을 거꾸로 빼 보세요. 한쪽만 새벽 출발을 해야 한다면 다음 후보도 보세요.'],
  이사:['짐차가 도착했을 때 바로 들어갈 수 있는 날을 남겨요.','잔금이 늦어지면 열쇠를 몇 시까지 받을 수 있는지 물어보세요.','두 분의 시간을 나란히 적어 보세요. 한 분이 열쇠를 받을 때 다른 분은 짐을 보낼 수 있어야 해요.'],
  개업:['첫 손님을 받기 전에 주문부터 결제까지 한 번 돌려 볼 여유가 있는 날을 남겨요.','물건이 늦게 오면 무엇을 빼고도 첫날 문을 열 수 있는지 정하세요.','혼자서 주문과 결제까지 해 보세요. 그동안 다른 분이 문의와 물건 인수를 맡을 수 있는 날이 좋아요.'],
  계약체결:['두 쪽 모두 최종 문서를 읽고 변경 사항을 다시 확인할 여유가 있는 날을 남겨요.','서명 전에 마지막으로 고친 금액과 날짜를 서로 같은 문서에서 짚어 보세요.','한 분이 서명할 때 다른 분에게도 수정된 문서가 전달될 수 있는지 확인하세요.']
};
function choiceAdvice(event,candidates,tied){
  const [best,next]=candidates;
  const [priority,check,shared]=decisions[event];
  const mixed=best.people.some(p=>p.weight<0)&&best.people.some(p=>p.weight>0);
  const folk=best.folkWeight>next.folkWeight;
  const sameBasis=best.eventWeight===next.eventWeight&&best.folkWeight===next.folkWeight&&best.people.every((p,i)=>p.weight===next.people[i].weight);
  const condition=tied>1?'동점이라면 '+priority
    :sameBasis?'두 후보의 오행과 가점은 같아요. 작은 점수 차이로 무리하게 일정을 바꾸지 마세요.'
    :mixed?'두 분의 오행이 엇갈려요. '+shared
    :folk?'손없는 날 가점이 있어도 일정이 빠듯하면 '+priority
    :priority;
  const backup={결혼식:'필수 참석자가 식 시작 전에 도착할 수 없다면',계약체결:'최종본 확인과 서명, 지급 일정을 맞출 수 없다면',이사:'짐차 시간을 옮겨도 열쇠 인도와 반입 시간이 어긋난다면',개업:'가오픈에서 고친 사항을 다시 확인할 시간이 모자라면'}[event];
  const fallback=event==='개업'?candidates.find(c=>c.day>best.day):next;
  const alternative=tied>1?'':fallback?' '+backup+' '+fallback.day.replaceAll('-', '.')+' 후보의 일정도 확인하세요.':' '+backup+' 준비를 마친 뒤로 새 날짜를 잡으세요.';
  return {condition:condition+alternative,check:mixed&&(tied>1||sameBasis)?shared:check};
}

function validate(input) {
  const { event, days, mine, partner } = input || {};
  if (typeof event !== 'string' || !Object.hasOwn(EVENTS,event) || !ELEMENTS.includes(mine) ||
      (partner != null && !ELEMENTS.includes(partner)) || !Array.isArray(days) ||
      days.length < 2 || days.length > 5 || new Set(days).size !== days.length) {
    throw failure(400,'INVALID_COMPARISON','서로 다른 후보일 2~5개와 사주 정보를 확인해 주세요.');
  }
  for (const day of days) {
    if (typeof day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(day)) {
      throw failure(400,'INVALID_COMPARISON','후보일은 양력 날짜로 입력해 주세요.');
    }
    const utc = new Date(day + 'T00:00:00Z');
    if (!Number.isFinite(+utc) || utc.toISOString().slice(0,10) !== day ||
        utc.getUTCFullYear() < 1900 || utc.getUTCFullYear() > 2100) {
      throw failure(400,'INVALID_COMPARISON','1900년부터 2100년 사이의 유효한 날짜를 골라 주세요.');
    }
  }
  return { event, days: [...days].sort(), mine, partner: partner ?? null };
}

// Same day stem, event weights, folk calendar and display scale as the free tool.
function calculate({event,days,mine,partner}) {
  const {elements, checklist} = EVENTS[event];
  const candidates = days.map(day => {
    const date = new Date(day + 'T00:00:00Z');
    const index = ((+date - BASE) / DAY + 2 + 6000000) % 60;
    const element = ELEMENTS[Math.floor((index % 10) / 2)];
    const people = (partner ? [mine,partner] : [mine]).map((person,i) => {
      const distance = Math.abs(ELEMENTS.indexOf(person) - ELEMENTS.indexOf(element));
      const relation = distance === 0 ? '같은 기운' : distance === 1 || distance === 4 ? '상생' : '상극';
      const weight = relation === '같은 기운' ? 1 : relation === '상생' ? 2 : -2;
      return { label: i ? '상대방' : '본인', relation, weight };
    });
    const eventWeight = elements.includes(element) ? 1.5 : 0;
    const lunarDay = Solar.fromYmd(...day.split('-').map(Number)).getLunar().getDay();
    const folkWeight = lunarDay % 10 === 9 || lunarDay % 10 === 0 ? (event === '이사' ? 2 : 0.8) : 0;
    const adjustment = ((index * 7 + date.getUTCDay() * 3) % 11) / 11 * 0.3 - 0.15;
    const raw = people.reduce((sum,person)=>sum+person.weight,0)/people.length + eventWeight + folkWeight + adjustment;
    return {
      day, element, people, eventWeight, lunarDay, folkWeight,
      ganji: STEMS[index % 10] + BRANCHES[index % 12],
      hanja: STEM_HANJA[index % 10] + BRANCH_HANJA[index % 12],
      points: Math.round(Math.max(0,Math.min(1,(raw+2)/6.3))*100)
    };
  }).sort((a,b)=>b.points-a.points || a.day.localeCompare(b.day));
  const first = candidates[0];
  const tied = candidates.filter(candidate => candidate.points === first.points).length;
  const advice=choiceAdvice(event,candidates,tied);
  return {
    brief:require('./paid-brief').dates(event,candidates),
    version: ALGORITHM, event, withPartner: Boolean(partner), candidates, checklist:[checklist[0],advice.check],
    summary: tied > 1
      ? `상위 ${tied}개 후보는 모두 ${first.points}점이에요. 표시 순서에 우열은 없어요. ${advice.condition}`
      : `${first.day.replaceAll('-', '.')} 후보가 ${first.points}점으로 이 비교에서 가장 높아요. 다음 후보와는 ${first.points-candidates[1].points}점 차이예요. ${advice.condition}`,
    note: '입력한 생년월일의 일간 오행과 후보일의 일진을 비교했어요. 손없는 날은 별도의 민속 기준으로 더했어요. 두 명이면 각자의 오행 반영값을 평균 내고, 행사 가점과 손없는 날 가점, 작은 순위 보정을 반영해 표시 점수로 환산해요. 성공 확률을 뜻하지 않아요. 출생시간과 시간대별 길시는 계산하지 않으며 점수는 두 후보 이상을 비교하기 위한 참고값이에요.'
  };
}

const CONFIG = { product:PRODUCT, price:PRICE, acceptedPrices:[PRICE,3900], requirePriceConfirmation:true, name:NAME, collection:COLLECTION, orderKey:'dateReportId', validate, calculate, includePremium:true };
const run = (...args) => accountReport.run(CONFIG, ...args);

module.exports = { PRODUCT, PRICE, NAME, COLLECTION, CONFIG, validate, calculate, run };
