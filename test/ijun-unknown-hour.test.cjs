'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {reports}=require('../lib/seohwa-report');
const {Solar,LunarUtil}=require('lunar-javascript');
const {calc}=require('../lib/relationship-report-periods');
const {recoveryChapters}=require('../lib/reunion-chapter-recovery');
const {recover}=require('../lib/wealth-chapter-recovery');
const {topics}=require('../lib/topic-report-content');

const service=reports.get('ijun');
const profile={y:1985,m:2,d:4,calType:'solar',hourValue:'unknown',gender:'male'};
const seed=service.calculate(service.validate({profile,choice:1}));
const periods=calc(Solar,LunarUtil,seed.context.pillars,'1985-02-04',profile,'ijun');
const evidence=seed.context.readings;
const plan=Array.from({length:5},(_,i)=>({title:'이준 인연운 '+i,requiredBasis:evidence[i%evidence.length].id}));

function check(note){
  const chapters=plan.map(({requiredBasis},i)=>{
    const term=evidence.find(item=>item.id===requiredBasis).term;
    return {
      basisId:requiredBasis,highlight:'이 인연을 돌아볼 때 점검할 서로 다른 이유 '+i,
      paragraphs:[
        term+'의 흐름을 살피는 '+i+'장에서는 관계를 이어가던 때의 행동을 돌아봐요. 태어난 날의 근거에서 내가 오래 기억할 단서를 찾아요. 무엇이 바뀌었을 때 마음이 가벼워지는지도 생각해 볼 수 있어요.',
        i+'장의 다른 관점에서는 함께했던 장면이 실제로 무엇을 뜻했는지 떠올려 봐요. 관계에 대한 기대와 서로 지켰던 약속 사이의 차이를 비교해요. 다시 이야기를 나눌 계기가 생긴다면 같은 차이가 남아 있는지 살펴요.',
        i+'장을 마무리할 때는 상대의 생각을 미리 추측하지 말고, 내가 중요하게 보는 약속을 살펴봐요. 지난 인연에서 얻은 기준은 앞으로도 활용할 수 있어요. 먼저 확인하고 싶은 한 가지를 골라 두면 대화의 초점이 선명해져요.',
        ...(i===4?[note]:[])
      ]
    };
  });
  return service.checked({chapters},evidence,plan,null,periods);
}

test('calendar boundary birth with unknown hour accepts truthful limits on long-term timing',()=>{
  assert.deepEqual(seed.context.pillars,{day:'甲戌'});
  assert(periods.years.every(year=>!year.cycles.length));
  const notes=[
    '대운 전환 시점은 확인할 수 없어 원국과 세운만 비교해요. 가까운 관계에서 무엇을 지킬지부터 살펴봐요.',
    '세 범위 모두 확인된 대운 배열이 없어 대운의 전환 시점을 덧붙이지 않고, 원국과 세운에서 확인되는 차이만 읽어요.',
    '대운 배열은 비어 있어 대운 전환 시점이나 세운과의 중첩은 확인할 수 없고, 세운과 원국의 관계만으로 범위를 나눠요.',
    '출생시간을 알 수 없어 대운 전환 시점은 확인할 수 없어요. 관계의 변화는 원국과 해당 연도의 세운으로 살펴봐요.',
    '2027~2036년에는 원국과 세운이 만나는 부분으로 넓게 읽어요. 대운 전환 자료는 없어 세운 범위에서 읽어요.',
    '대운 배열이 비어 있어 대운의 전환 시점이나 세운과의 겹침은 판단하지 않아요. 관계를 대하는 태도는 일지에 확인된 근거로 읽어요.'
  ];
  for(const note of notes)assert(check(note).at(-1).paragraphs.includes(note));
});

test('unknown birth hour still rejects invented cycle changes and exact dates',()=>{
  for(const note of [
    '대운 전환 시점은 확인할 수 없어 원국만 살펴봐요. 하지만 2028년에 대운이 바뀌어요.',
    '출생시간이 없어도 2028년에는 대운이 바뀌어요. 그 해 새로운 관계가 자리를 잡을 가능성에 무게를 둬요.',
    '대운 전환 시점은 확인할 수 없지만 2028년에는 대운이 바뀌어요. 그때가 관계의 전환기로 읽혀요.',
    '이 해의 대운은 辛亥로 확인되며, 평소에 관계를 바라보던 시선이 그때부터 바뀔 것으로 읽혀요.',
    '대운 전환 시점은 확인할 수 없어요. 대신 2월 4일에 관계에 새로운 국면이 시작되는 흐름으로 읽혀요.'
  ])assert.throws(()=>check(note),{message:'SEOHWA_PARAGRAPH_FORMAT'});
});

test('a second rejected draft can restore only the failing chapter from the calculated calendar',()=>{
  const {chapters,guide}=topics.ijun;
  for(let i=0;i<72;i++){
    const input={...profile,y:1970+i%32,m:i%12+1,d:i%28+1};
    const seed=service.calculate(service.validate({profile:input,choice:1}));
    const periods=calc(Solar,LunarUtil,seed.context.pillars,
      [input.y,String(input.m).padStart(2,'0'),String(input.d).padStart(2,'0')].join('-'),input,'ijun');
    const evidence=[...seed.context.readings,...seed.context.supportingReadings||[]];
    const plan=chapters.map((title,n)=>({title,aim:guide[n],requiredBasis:evidence[n%evidence.length].id}));
    const replacements=recoveryChapters(periods,plan,evidence);
    const validate=value=>service.checked(value,evidence,plan,null,periods);
    const body=validate({chapters:replacements});
    const broken={chapters:structuredClone(replacements)};
    broken.chapters[4].paragraphs[1]='대운은 辛亥라고 단정하며 이때 관계가 바뀐다는 근거로 사용해요.';
    let issue;
    try{validate(broken);}catch(error){issue=error;}
    assert.equal(issue?.chapterIndex,4);
    const fixed=recover(broken,issue,()=>replacements,validate);
    assert.deepEqual(fixed.recoveredChapters,[6]);
    assert.deepEqual(fixed.body,body);
  }
});
