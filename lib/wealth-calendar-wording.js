'use strict';

const names={'正财':'정재','偏财':'편재','食神':'식신','伤官':'상관','比肩':'비견','劫财':'겁재','正官':'정관','七杀':'편관','正印':'정인','偏印':'편인'};
const symbolism={
  '正财':'반복해서 얻는 대가','偏财':'익숙한 범위 밖에서 만나는 기회','食神':'익힌 재능을 결과로 내는 힘',
  '伤官':'자기만의 표현이나 개선','正官':'안정된 기준과 책임','七杀':'빠른 결단과 부담',
  '比肩':'자기 몫을 결정하는 힘','劫财':'다른 사람과 나누거나 겨루는 힘','正印':'쌓아온 배움과 보호','偏印':'새로운 관점과 준비'
};
const meaning=Object.fromEntries(Object.entries(names).map(([key,name])=>[name,symbolism[key]]));

// Calendar labels end in a Hangul syllable. Its final consonant determines the particle.
function particle(word,closed,open){
  return word+((word.charCodeAt(word.length-1)-0xac00)%28 ? closed : open);
}
function annualSymbols(top,hidden){
  if(top===hidden)return particle(top,'이','가')+' 천간과 지지의 주된 기운에 함께 나타나요.';
  return '천간에는 '+particle(top,'이','가')+', 지지의 주된 기운에는 '+particle(hidden,'이','가')+' 나타나요.';
}
function monthlySymbols(top,hidden){
  if(top===hidden)return '천간과 지지의 주된 기운에 '+particle(top,'이','가')+' 함께 나타나요. 두 자리 모두 '+particle(meaning[top],'을','를')+' 뜻해요.';
  return '천간의 '+top+'에서는 '+particle(meaning[top],'을','를')+', 지지의 주된 기운인 '+hidden+'에서는 '+particle(meaning[hidden],'을','를')+' 읽어요.';
}

// Match only phrases produced by the former calendar templates. A stored annual
// line includes the chart-specific stem and year, which stay exactly as purchased.
const symbols=Object.values(symbolism).join('|');
const terms=Object.values(names).join('|');
const oldAnnual=new RegExp('('+symbols+')과 ('+symbols+')이 함께 나타나요\\.','g');
const oldFocus=new RegExp('('+terms+')이 확인돼,','g');
const oldMonth=new RegExp('('+terms+')\\(('+symbols+')\\)이 겉에, ('+terms+')\\(('+symbols+')\\)이 지지의 중심에 있어요\\.','g');
function repairText(text){
  if(typeof text!=='string')return text;
  return text.replace(oldAnnual,(_,a,b)=>annualSymbols(a,b))
    .replace(oldFocus,(_,term)=>particle(term,'이','가')+' 확인돼,')
    .replace(oldMonth,(old,top,a,hidden,b)=>meaning[top]===a&&meaning[hidden]===b?monthlySymbols(top,hidden):old);
}
function field(row,key){
  if(!row)return row;
  const text=repairText(row[key]);
  return text===row[key]?row:{...row,[key]:text};
}
function update(items,transform){
  if(!Array.isArray(items))return items;
  const next=items.map(transform);
  return next.some((item,i)=>item!==items[i])?next:items;
}
function repairStoredWording(report){
  const calendar=report.calendar;
  if(!calendar)return report;
  const prior=field(calendar.prior,'talk');
  const years=update(calendar.outlook?.years,r=>field(r,'talk'));
  const rows=update(calendar.rows,r=>field(r,'description'));
  const focuses=update(calendar.focuses,r=>field(r,'reason'));
  // Older saved fallback chapters sometimes quote the monthly sentence verbatim.
  const body=update(report.body,chapter=>{
    const paragraphs=update(chapter.paragraphs,repairText);
    return paragraphs===chapter.paragraphs?chapter:{...chapter,paragraphs};
  });
  if(prior===calendar.prior&&years===calendar.outlook?.years&&rows===calendar.rows&&focuses===calendar.focuses&&body===report.body)return report;
  return {...report,...(body!==report.body&&{body}),calendar:{...calendar,
    ...(prior!==calendar.prior&&{prior}),...(rows!==calendar.rows&&{rows}),...(focuses!==calendar.focuses&&{focuses}),
    ...(years!==calendar.outlook?.years&&{outlook:{...calendar.outlook,years}})}};
}

module.exports={names,symbolism,particle,annualSymbols,monthlySymbols,repairStoredWording};
