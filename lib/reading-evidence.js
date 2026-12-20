'use strict';
// These checks cover explicit claims only. They never score, infer or recompute a chart.
function monthsIn(text){
  const value=String(text).normalize('NFKC').replace(/(?<![가-힣])(십이|십일|시|십|구|팔|칠|육|유|오|사|삼|이|일)월(?=[은는이가을를의에과만부까중초말\s,.!?]|$)/gu,
    (_,n)=>String(n==='시'?10:n==='유'?6:['','일','이','삼','사','오','육','칠','팔','구','십','십일','십이'].indexOf(n))+'월');
  const months=[];
  for(const m of value.matchAll(/(?<!\d)((?:\d{1,2}\s*[·,、~∼～]\s*)*\d{1,2})\s*월/g)){
    months.push(...m[1].match(/\d+/g).map(Number));
  }
  return months;
}
const prediction=/(?:반드시|무조건|틀림없이|확실히|꼭)\s*[^.!?\n]{0,20}(?:사망|사고가\s*(?:나|발생)|병에\s*걸|이혼하게|파산|재회(?:해요|하게|합니다)|합격(?:해요|하게|합니다)|승진(?:해요|하게|합니다)|돈을\s*벌게)|(?:합격|승진|재회|당첨|수익|임신)(?:할)?\s*(?:확률|가능성|성공률|보장)[^.!?\n]{0,12}\d+\s*%/u;
function predicts(text){
  return String(text).split(/[.!?\n]/).some(sentence=>prediction.test(sentence)&&!/(?:단정|보장|확신|확정|말할|예측|예언).{0,9}(?:않|없|못|어렵)/.test(sentence));
}
function unsupportedTiming(text){
  // The service has no computed weekly forecasts or ranked helper/gossip months.
  return /(?:\d+\s*주\s*차|(?:첫째|둘째|셋째|넷째|다섯째)\s*주(?=[에는가의로부까를말\s,.!?]|$))/.test(text)
    || String(text).split(/[.!?\n]/).some(s=>monthsIn(s).length && /귀인(?:운|이|\s*도움)|구설(?:수|이|에)/.test(s)
      && /(?:가장|최고|최악|1\s*위|유독|제일|확실히)/.test(s));
}
function trialInvalid(seed,result){
  const text=[result.title,result.reading,result.action].join('\n');
  const allowed=new Set([...Object.values(seed.pillars),seed.period.monthGanZhi,seed.period.yearGanZhi]);
  const sentences=text.split(/[.!?\n]/).map(s=>s.trim().replace(/\s+/g,' ')).filter(s=>s.length>=16);
  if(new Set(sentences).size!==sentences.length)return true;
  if(monthsIn(text).some(m=>m!==seed.month)||predicts(text))return true;
  if(unsupportedTiming(text)||/(?:\d+\s*(?:점|%|퍼센트)|용신|신강|신약|격국|신살)/.test(text))return true;
  // Only the start of this actual term may be quoted. It isn't a lucky day.
  if([...text.matchAll(/(\d{1,2})\s*일(?![간주진])/g)].some(m=>Number(m[1])!==Number(seed.period.from.slice(8,10))))return true;
  if([...text.matchAll(/(\d{4})년/g)].some(m=>Number(m[1])!==seed.year))return true;
  if((text.match(/[甲乙丙丁戊己庚辛壬癸][子丑寅卯辰巳午未申酉戌亥]/gu)||[]).some(pair=>!allowed.has(pair)))return true;
  const gods=text.match(/(?<![가-힣])(?:비견|겁재|식신|편재|정재|정인|편인|정관|편관|상관(?!\s*(?:없|있|없이)))(?=[은는이가을를의와과에(·\s,.]|$)/gu)||[];
  if(gods.some(term=>term!==seed.evidence&&term!==seed.stemRelation))return true;
  if(!seed.pillars.hour&&/시주(?:는|가|에서|의|에\s*있는)/.test(text))return true;
  return false;
}
function wrongRank(text,first,joint=[]){
  if(!first)return false;
  // Only explicit top-rank claims. A calendar mention alone is not a rank.
  for(const sentence of String(text).split(/[.!?\n]/)){
    const months=monthsIn(sentence);
    if(months.length===1 && /(?:1\s*위|가장\s*(?:유리한|좋은|강한|주의할|조심할)\s*달|첫\s*순위)/.test(sentence)&&months[0]!==first&&!(joint.includes(months[0])&&/공동|동점/.test(sentence)))return true;
  }
  return false;
}
module.exports={monthsIn,predicts,trialInvalid,wrongRank,unsupportedTiming};
