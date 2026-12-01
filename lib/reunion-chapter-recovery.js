'use strict';

// Use the same computed calendar and natal evidence as the generated reading.
function recoveryChapters(periods,plan,evidence){
  const [annual]=periods.years;
  const [early,mid,late]=[periods.calendar[1],periods.calendar[5],periods.calendar[10]];
  const current=periods.opportunity[0]||early;
  const careful=periods.attention.find(row=>row.month!==current.month)||late;
  const annualReading=row=>{
    const link=row.links.find(value=>value.startsWith('일지'))||row.links[0];
    return `${row.year}년 ${row.pair} 세운은 ${row.top}의 상징을 따라 ${row.reading}으로 봐요. ${link?`계산에 잡힌 ${link}도 함께 살펴요.`:'일지와 세운 사이에 직접 작용이 확인되지 않아 관계가 크게 달라진다고 단정하기 어려워요.'}`;
  };
  const monthly=row=>`${row.month}월의 대표 월운은 ${row.pair}예요. ${row.insight.basis} ${row.insight.opportunity}`;
  const horizon=(span,index)=>{
    const row=periods.years.find(y=>y.year===(span.opportunity.find(year=>year>(periods.horizons[index-1]?.through||0))||span.through));
    return `${span.from}년부터 ${span.through}년까지 비교할 때는 아래 시기에 눈여겨볼 점이 있어요. ${annualReading(row)}`;
  };
  const sections=[
    {highlight:`2027년 ${annual.pair} 세운에서 지난 인연을 다시 돌아보게 되는 계기를 살펴봐요.`,
      details:[annualReading(annual),`${periods.prior.pair}였던 지난해에는 ${periods.prior.reading}이 중심이었어요. 올해 다시 가까워질 계기가 생긴다면, 그때의 기대와 지금 서로 지킬 수 있는 약속에 어떤 차이가 있는지 살펴볼 만해요.`]},
    {highlight:`${early.month}월과 ${late.month}월은 가까운 인연을 다시 바라보게 되는 계기가 달라요.`,
      details:[monthly(early),monthly(mid),monthly(late)]},
    {highlight:'지난 인연을 통해 오래 남은 기준을 확인하고, 새 인연에 바라는 점을 짚어요.',
      details:[`지난 인연에서는 함께했던 장면과 그때 지킬 수 있었던 약속을 떠올려요. ${annualReading(annual)} 기억이 되살아날 때는 그리움이 커진 이유와 지금 이야기해 보고 싶은 이유를 나눠 봐요.`,
        `새 인연을 살피는 구간에는 ${current.pair}에 드러나는 ${current.top}의 상징을 참고해요. ${current.insight.basis} 서로에 대한 확신을 서두르기보다 대화 뒤에 어떤 행동이 이어지는지 살피면 관계의 기준이 조금 더 또렷해져요.`]},
    {highlight:`${current.month}월엔 가까워질 계기를, ${careful.month}월엔 반복하고 싶지 않은 갈등을 살펴요.`,
      details:[monthly(current)+` 이 시기를 고른 단서는 ${current.insight.signal}이에요.`,
        `${careful.month}월이 속한 대표 월운 ${careful.pair}에는 ${careful.top}과 ${careful.hidden}의 성격을 함께 봐요. ${careful.insight.caution} 가까워지기 전에 지킬 수 있는 약속 한 가지를 떠올려 보세요.`]},
    {highlight:'가까운 몇 해와 긴 흐름에서 인연의 기준이 언제 달라지는지 살펴요.',
      details:periods.horizons.map(horizon)}
  ];
  return sections.map(({highlight,details},index)=>{
    const basisId=plan[index].requiredBasis;
    const basis=evidence.find(item=>item.id===basisId);
    return {highlight,basisId,paragraphs:[`${basis.location}의 ${basis.term}은 ${plan[index].aim}을 읽는 출발점이에요. ${basis.meaning}`,...details]};
  });
}

module.exports={recoveryChapters};
