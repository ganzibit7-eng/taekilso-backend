'use strict';

// Use the same ranked calendar that is displayed alongside the written chapters.
function recoveryChapters(topic, periods, plan, evidence) {
  const career = topic === 'mujin';
  const annual = periods.years[0];
  const opportunity = periods.opportunity[0];
  const attention = periods.attention[0];
  const monthReading = row => `${row.month}월 대표 월운은 ${row.pair}예요. ${row.insight.basis} ${row.insight.opportunity}`;
  const annualReading = row => `${row.year}년 ${row.pair} 세운에서는 ${row.insight.signal}에 무게를 둬요. ${row.insight.basis} ${row.insight.opportunity}`;
  const opportunities = opportunity ? `${opportunity.month}월을 기회의 시기로 읽는 단서는 ${opportunity.pair}의 ${opportunity.top}과 원국의 관계예요. ${opportunity.insight.basis} ${opportunity.insight.opportunity}`
    : '열두 달을 같은 기준으로 살폈을 때 기회가 뚜렷하게 앞서는 달은 잡히지 않아요. 한 달을 따로 고르기보다 달마다 달라지는 조건을 살펴봐요.';
  const cautions = attention ? `${attention.month}월 ${attention.pair}의 대표 흐름에서는 ${attention.insight.signal}을 눈여겨봐요. ${attention.insight.basis} ${attention.insight.caution}`
    : '올해의 대표 월운을 대조했을 때 변화가 한 달에 뚜렷하게 몰리지는 않아요. 주의할 시기는 따로 순위를 정하기보다 각 달에 나타나는 작용을 살펴봐요.';
  const sections = [
    [`올해의 중심은 ${annual.insight.signal}이에요.`, [
      annualReading(annual),
      `지난해 ${periods.prior.pair}의 ${periods.prior.top}에서는 ${periods.prior.reading}에 주목했어요. 올해 ${annual.pair}에서는 ${annual.reading}에 초점을 맞춰요. ${annual.insight.caution}`
    ]],
    [career?'일을 펼칠 때와 역할을 가다듬을 때를 구분해요.':'가까워지는 계기와 속도를 조절할 때를 구분해요.',
      [1,5,10].map(i=>monthReading(periods.calendar[i]))],
    [career?'내 실력을 알아보기 쉬운 환경을 살펴요.':'어떤 장면에서 마음을 열기 쉬운지 살펴요.', [
      career?'새 역할을 맡는다면 직함보다 어디까지 직접 판단할 수 있는지를 떠올려 보세요. 익숙한 일의 범위가 넓어지는 변화와 결정권이 생기는 변화는 다르게 체감될 수 있어요.':'가까워지는 방법을 떠올릴 때는 처음 편하게 말을 꺼낸 장면과 마음 놓고 다음 만남을 약속한 장면을 따로 짚어보세요. 호감이 가는 순간과 믿음이 쌓이는 순간은 다를 수 있어요.',
      `${annual.insight.basis} ${career?'이 단서가 작용하는 환경을 고를 때는 새 자리가 내 강점을 써볼 기회인지, 하던 일에 책임만 더해지는지를 가려보세요.':'이 단서가 드러나는 관계에서는 상대가 어떤 사람일지 짐작하기보다 내가 어떤 표현에 편안함을 느끼는지 먼저 확인해 보세요.'} ${annual.insight.opportunity}`
    ]],
    [opportunity?`${opportunity.month}월, ${career?'역할이 열리는 단서':'관계가 가까워질 단서'}를 먼저 살펴요.`:'한 해의 기회와 주의할 변화를 따로 읽어요.', [opportunities,cautions]],
    ['가까운 몇 해와 그 너머의 변곡점을 나누어 살펴요.', periods.horizons.map((span,i)=>{
      const year = span.opportunity.find(value=>value>(periods.horizons[i-1]?.through||0)) || span.opportunity[0];
      if(!year)return `${span.from}년부터 ${span.through}년까지는 기회가 두드러지는 해를 한 해로 좁힐 근거가 약해요. 각 해의 세운이 원국의 어느 자리에 닿는지를 함께 살펴봐요.`;
      return `${span.from}년부터 ${span.through}년까지 살펴보면 ${annualReading(periods.years.find(row=>row.year===year))}`;
    })]
  ];
  return sections.map(([highlight,details],i)=>{
    const basisId=plan[i].requiredBasis;
    const basis=evidence.find(item=>item.id===basisId);
    return {basisId,highlight,paragraphs:[`이 장에서는 ${basis.location}에서 확인한 ${basis.term}의 뜻을 먼저 살펴요. ${basis.meaning} 여기서 짚을 주제는 ‘${plan[i].aim}’예요.`, ...details]};
  });
}
module.exports={recoveryChapters};
