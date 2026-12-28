'use strict';

const provider=require('./consultation-provider');
const {guidance}=require('./reading-guidance');
const {monthsIn,predicts,unsupportedTiming}=require('./reading-evidence');

const version=1;
const tool='write_eunwol_reading';
const text={type:'string'};
const schema={type:'object',additionalProperties:false,required:['pages'],properties:{
  pages:{type:'array',items:{type:'object',additionalProperties:false,
    required:['page','basis','reading','judgment','action'],properties:{
      page:{type:'integer'},basis:{type:'array',items:text},reading:text,judgment:text,action:text
    }}}
}};
const anchors=[
  ['도움을 받을 때 반복하는 습관과 그 때문에 손해 보는 장면','month-stem','day-branch'],
  ['겹치는 글자와 확인한 자리를 읽되, 해당 인연을 어떤 행동으로 알아볼지 설명','helper','month-stem'],
  ['바깥에서 처음 말을 건넬 사람과 처음부터 부탁하지 않을 것','month-stem','month-branch'],
  ['곁에 오래 둘 사람을 가려낼 작은 약속과 관찰할 반응','day-branch','month-stem'],
  ['선택한 고민에서 가장 곤란한 순간에 먼저 갈라야 할 선택','month-branch','day-branch'],
  ['소개받을 때 소개하는 사람에게 전달할 구체적인 정보와 피해야 할 소개','month-stem','month-branch'],
  ['호의가 반복되는 일이나 비용 부담으로 넘어갈 때의 경계','month-branch','day-branch'],
  ['거절한 다음에도 이어 가도 좋을 관계와 다시 떠맡지 않을 일','day-branch','month-stem'],
  ['도움을 받은 뒤에 다시 연락할 이유와 내가 건넬 수 있는 도움','giving','day-branch']
];
const instructions=[
  '택일소 은월의 귀인운 유료 리포트예요. 한국어 해요체로 써요. 보이는 행동과 선택을 짚는 차분하고 직설적인 상담가예요.',
  '각 지면의 page와 basis 배열을 순서까지 그대로 되돌려요. reading에는 이 사람에게 먼저 권하는 쪽 한 가지와 두 지정 근거가 어떻게 연결되는지, judgment에는 실제로 일어날 법한 짧은 장면을 두고 상대의 반응에 따라 무엇을 더 하거나 멈출지 써요. action은 그대로 사용할 말 한 마디 또는 확인할 행동 하나예요.',
  '공백 포함 reading 80~125자, judgment 80~125자, action 24~65자. 어떤 사람인지, 무엇을 보여주거나 물어볼지, 어느 반응에서 판단을 바꿀지를 장마다 구체적으로 정해요. 굵은 글씨, Markdown, HTML, 인사말은 쓰지 않아요.',
  '고민은 관심사예요. 직업, 사업 여부, 친구의 마음, 과거 사건을 맞힌 것처럼 쓰지 않아요. 무료 첫 장에서 소개한 도움의 유형과 가까운 사이의 기준을 유지하면서 실제로 써먹을 말을 새로 제시해요. 소개·분담·비용·경계·보답은 서로 다른 장면으로 읽어요. 처음엔 작은 부탁을, 다음엔 상대가 지킨 약속을, 끝에는 내가 돌려줄 도움을 연결해요. 호의가 부담으로 바뀌는 순간을 말이나 행동으로 보여줘요.',
  '월별 지면은 해당 절기 구간의 두 근거와 월지 겹침 여부만 사용해요. 겹치면 먼저 안부를 물어볼 참고 시기, 겹치지 않는 달도 관계를 돌볼 수 있는 시기예요. 달·날짜·간지와 십성 이름은 서버가 지면에 붙이니 새 본문에 쓰지 않아요. 만날 사람, 사건, 순위, 점수, 확률, 주차와 대운을 만들지 않아요.',
  '주식, 대출, 법률, 치료에 관한 개인 지시를 쓰지 않아요. 띠·성별·나이로 사람의 됨됨이를 판단하지 않아요. 상대의 거절이나 무응답을 존중해요.',
  guidance('featured','people')
].join('\n');

function plan(chart,topic,first,pages){
  const match=chart.chapters.flatMap((pillar,index)=>chart.pair.includes(pillar[1])?[['연지','월지','일지','시지'][index]]:[]);
  const cue=([,role,,meaning,risk])=>({role,meaning,risk});
  const evidence={
    'month-stem':{place:'태어난 달의 첫 글자 · 바깥에서 도움을 구하는 방식',...cue(chart.a)},
    'day-branch':{place:'태어난 날의 두 번째 글자 · 가까운 사람을 보는 기준',...cue(chart.z)},
    'month-branch':{place:'태어난 달의 두 번째 글자 · 고민이 생겼을 때 먼저 찾을 도움',...cue(chart.outer)},
    giving:{place:(chart.time?'태어난 시각':'태어난 해')+'의 첫 글자 · 내가 돌려줄 수 있는 도움',...cue(chart.later)},
    helper:{place:'천을귀인 두 글자와 겹치는 원국의 자리',match}
  };
  const writingPages=anchors.map(([aim,...basis],i)=>({page:i+3,title:pages[i].title,aim,basis}));
  for(const [i,row] of chart.months.entries()){
    const basis=['monthly-stem-'+(i+1),'monthly-branch-'+(i+1)];
    evidence[basis[0]]={place:'이달에 어떤 방식으로 도움을 구할지',...cue(row.a)};
    evidence[basis[1]]={place:'받은 도움의 조건에서 무엇을 살필지',...cue(row.z)};
    writingPages.push({page:i+13,title:pages[i+10].title,basis,
      aim:'이번 절기 구간의 도움을 구할 장면과 먼저 살필 조건을 구분',month:i+1,matchingHelper:row.match});
  }
  writingPages.push({page:25,title:pages[22].title,aim:'첫 장에서 골랐던 도움을 다시 떠올려 한 사람에게 구체적으로 고마움을 전하는 마무리',
    basis:['month-stem','giving']});
  return {version,topic,first,evidence,writingPages};
}

function validate(output,writingPlan){
  const provided=output?.pages;
  const expected=writingPlan.writingPages;
  if(!Array.isArray(provided)||provided.length!==expected.length)throw Error('EUNWOL_PAGE_COUNT');
  const seen=new Set();
  const plain=(value,min,max)=>{
    const clean=typeof value==='string'?value.trim().replace(/\s+/g,' '):'';
    if(clean.length<min||clean.length>max||/[<>#*`]/.test(clean)||monthsIn(clean).length||predicts(clean)||
      unsupportedTiming(clean)||
      /[甲乙丙丁戊己庚辛壬癸子丑寅卯辰巳午未申酉戌亥]|\d+\s*(?:일|년|시|점|%|퍼센트|위)|용신|신강|신약|격국|대운|재물운\s*상위/.test(clean)||
      /(?:반드시|틀림없이|무조건|확실히)[^.!?]{0,26}(?:나타나|다가와|만나게|도와줍|연락이|성공)/.test(clean)){
      throw Error('EUNWOL_UNSUPPORTED_PROSE');
    }
    for(const sentence of clean.split(/(?<=[.!?])\s+/).filter(line=>line.length>=22)){
      const key=sentence.replace(/[^\p{Letter}\p{Number}]/gu,'');
      if(seen.has(key))throw Error('EUNWOL_REPEATED_PROSE');
      seen.add(key);
    }
    return clean;
  };
  return expected.map(({page,basis},index)=>{
    const entry=provided[index];
    if(entry?.page!==page||!Array.isArray(entry.basis)||entry.basis.length!==basis.length||
      basis.some((id,i)=>id!==entry.basis[i]))throw Error('EUNWOL_PAGE_BASIS');
    return {page,reading:plain(entry.reading,60,162),judgment:plain(entry.judgment,60,162),action:plain(entry.action,16,78)};
  });
}

const escape=text=>text.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;");
function compose(legacyPages,prose){
  const pages=legacyPages.slice();
  for(const {page,reading,judgment,action} of prose){
    const original=pages[page-3];
    // Preserve the chart, section art and calculated calendar notes. Replace only
    // the authored interpretation, prior dialogue and actions in this edition.
    const layout=original.html.replace(/<(p|blockquote)>(.*?)<\/\1>/g,(markup,tag,body)=>
      tag==='p'&&/^(나를 나타내는 글자는|앞장의 사주표에서|확인한 기둥에는)/.test(body)?markup:'')
      .replace(/<div class="line"><b>(.*?)<\/b>.*?<\/div>/g,(markup,label)=>
        ['이 책의 기준','2027년, 먼저 안부를 건넬 달'].includes(label)?markup:'');
    pages[page-3]={...original,html:layout+'<p>'+escape(reading)+'</p><p>'+escape(judgment)+'</p>'+
      '<div class="line"><b>은월의 조언</b>'+escape(action)+'</div>'};
  }
  return {edition:1,pages};
}

async function write(seed,{fetchImpl=fetch,env=process.env}={}){
  if(env.AI_PRIMARY_PROVIDER!=='openai'&&!env.ANTHROPIC_API_KEY)throw Error('EUNWOL_PROVIDER_UNAVAILABLE');
  const routed=provider.create({env,fetchImpl,kind:'annual'});
  const payload={
    model:env.ANTHROPIC_MODEL||'claude-haiku-4-5-20251001',max_tokens:10000,temperature:.5,
    system:instructions,messages:[{role:'user',content:JSON.stringify(seed.writingPlan)}],
    tools:[{name:tool,description:'은월의 귀인운 본편 지면',input_schema:schema}],
    tool_choice:{type:'tool',name:tool}
  };
  const response=await routed.fetch('https://api.anthropic.com/v1/messages',{
    method:'POST',headers:{'Content-Type':'application/json','x-api-key':env.ANTHROPIC_API_KEY||'','anthropic-version':'2023-06-01'},
    body:JSON.stringify(payload),signal:AbortSignal.timeout(140000)
  });
  if(!response.ok)throw Error('EUNWOL_PROVIDER_ERROR');
  const received=await response.json();
  const results=received.content?.filter(block=>block.type==='tool_use')||[];
  if(received.stop_reason!=='tool_use'||results.length!==1||results[0].name!==tool)throw Error('EUNWOL_INCOMPLETE_PROSE');
  const report=compose(seed.pages,validate(results[0].input,seed.writingPlan));
  const usage=received.usage||{};
  const generation=routed.summarize({selected_provider:'anthropic',provider_calls:1,model:received.model||payload.model,
    usage,estimated_usd:provider.estimate('anthropic',usage)});
  return {report,generation:{...generation,promptVersion:version}};
}

module.exports={plan,write};
