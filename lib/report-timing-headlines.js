'use strict';

function chapterTiming(topic,index,periods,calendar){
  if(calendar && (index===2||index===3)){
    const opportunity=index===2;
    const month=calendar.ranking[opportunity?'opportunity':'expense'][0];
    const row=calendar.rows.find(item=>item.month===month);
    if(!row)return;
    const spending=row.clash?'조건이 바뀌면서 예상한 것보다 돈이 더 들 수 있는 달이에요.'
      :['겁재','비견'].includes(row.term)?'함께 쓰기로 한 돈에서 내 몫이 커지기 쉬운 달이에요.'
      :row.components?.risk>0?'부탁이나 책임을 받아들이기 전에 내가 부담할 비용을 살펴요.'
      :'다른 달과 비교해 지출을 먼저 살펴보지만, 뚜렷한 손실 신호는 약해요.';
    return {month,question:opportunity?'수입 기회를 먼저 살필 달':'돈이 새기 쉬운 달',basis:row.basis,
      detail:`${month}월 대표 월운을 짚은 이유예요. ${row.description}${opportunity?'':' '+row.caution}`,
      summary:opportunity?`${month}월에는 ‘${row.label}’에 주목해요. 올해 수입 기회를 살필 첫 달로 꼽혀요.`
        :`${month}월은 ${spending}`};
  }
  if(!periods?.currentRanking || (index!==1&&index!==3))return;
  const axis=index===1?'open':'change';
  const group=periods.highlights.find(item=>item.key===axis);
  const row=group?.rows[0];
  if(!row)return;
  const lines={
    seohwa:['마음을 표현한 뒤 다음 만남으로 이어갈 계기를 살펴요.','가까워진 사이에서 기대가 어긋나는 지점을 짚어봐요.'],
    ijun:['지난 인연을 다시 돌아볼 때 무엇을 확인할지 살펴요.','다시 연락하더라도 예전과 다른 방식으로 만날 수 있을지 짚어봐요.'],
    mujin:['지금까지 해온 일이 새 역할로 이어질 기회를 살펴요.','일을 옮기거나 역할이 달라질 때 내가 맡을 범위를 짚어봐요.']
  };
  return {month:row.month,question:group.label,basis:row.assessment.axes[axis].fact,
    detail:`${row.month}월 대표 월운은 ${row.pair}예요. ${row.insight.basis} ${axis==='open'?row.insight.opportunity:row.insight.caution}`.replace(row.top+'은 ',row.top+'의 뜻은 '),
    summary:`${row.month}월에는 ${lines[topic][index===1?0:1]}`};
}

function headline(text,title,timing){
  let clean=text.trim();
  if(clean.startsWith(title)){
    const rest=clean.slice(title.length);
    if(/^\s*[—–\-:：·|]/.test(rest))clean=rest.replace(/^\s*[—–\-:：·|]\s*/,'').trim()||clean;
  }
  if(!timing)return clean;
  // Also recognize a month list such as “3·9·6월”. Do not read 11월 as 1월.
  const months=Array.from(clean.matchAll(/((?:\d{1,2}\s*[·,、~∼～]\s*)*\d{1,2})\s*월/g))
    .flatMap(match=>match[1].match(/\d+/g).map(Number));
  return months.includes(timing.month)&&months.every(month=>month===timing.month)&&!/[\u3400-\u9fff]/u.test(clean)
    ?clean:timing.summary;
}
function hasAnchorMonth(paragraphs,month){
  const pattern=new RegExp('(?:^|[^0-9])'+month+'월');
  return paragraphs.some(paragraph=>pattern.test(paragraph));
}
module.exports={chapterTiming,headline,hasAnchorMonth};
