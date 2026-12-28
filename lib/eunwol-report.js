'use strict';
const accountReport=require('./account-report');
const generation=require('./eunwol-generation');
const {Solar,Lunar,LunarUtil}=require('lunar-javascript');
// Local reading. Use the same day stem, hidden stem and solar term convention as relationship-report-periods.
const stars={
 比肩:['비견','나란히 뛰는 동료','자기 몫을 끝까지 해내는 사람과 짝을 지으세요.','상대가 먼저 만든 초안을 보면 내 계획의 빈칸이 빨리 보입니다.','말없이 대신 끝내 주면 다음에도 그 몫이 남아요.','각자 한 장씩 써 와서 바꿔 읽을까요?','역할을 나누기','같은 일을 해 본 사람에게 걸린 시간을 물어보세요.'],
 劫财:['겁재','사람을 모으는 기획자','혼자 모으기 어려운 사람을 한자리에 불러 줄 이가 귀합니다.','판을 넓히는 힘은 좋지만 사람마다 기대하는 대가가 달라요.','소개 한 번과 계속 맡을 일을 섞지 마세요.','누구를 소개해 주실 수 있는지 먼저 알려 주실래요?','기여를 구분하기','둘이 함께 얻은 성과를 어떻게 나눌지 먼저 적으세요.'],
 食神:['식신','과정을 보여 주는 장인','손이 익을 때까지 곁에서 한 번 더 보여 줄 사람을 찾으세요.','완성품만 보면 중간에 들인 시간과 수고가 빠집니다.','익숙해졌다는 이유로 무료 부탁까지 떠안기 쉬워요.','처음부터 한 번만 천천히 보여 주실래요?','직접 해 보기','한 번에 하나씩 따라 해 보고 막히는 순서를 표시하세요.'],
 伤官:['상관','불편한 질문을 건네는 편집자','내 방식의 허점을 정확히 한 군데 짚는 말을 붙잡으세요.','다른 관점을 만나야 늘 하던 방식을 고칠 실마리가 생겨요.','공개된 자리에서 곧바로 반박하면 필요한 뒷말을 놓칩니다.','한 군데만 고친다면 어디부터 손대시겠어요?','다시 써 보기','초안을 고치기 전에 상대가 어디서 멈춰 읽었는지 물으세요.'],
 偏财:['편재','다른 길을 아는 연결자','늘 만나던 사람 밖에서 실제 일감을 연결해 줄 이를 찾으세요.','여러 선택지를 비교해야 제안의 값이 보입니다.','소개가 곧 보증이라고 믿고 비용부터 내지 마세요.','실제로 맡아 본 분과 직접 이야기해도 될까요?','소개받기','새 제안은 작게 한 번 시험할 방법부터 찾으세요.'],
 正财:['정재','정산에 밝은 실무자','쓰는 시간과 남는 돈을 함께 계산해 주는 사람을 곁에 두세요.','작은 비용을 빠짐없이 셀 때 오래 이어 갈 조건이 드러납니다.','친한 사이일수록 정산을 나중으로 미루기 쉬워요.','다시 할 때도 이 조건이면 괜찮을까요?','조건 맞추기','교통비와 준비 시간까지 넣어 한 번 더 계산하세요.'],
 七杀:['편관','급할 때 순서를 세우는 사람','당장 멈춰도 되는 일부터 골라 줄 이가 귀합니다.','마감이 가까울수록 중요한 일과 시끄러운 일이 뒤섞여요.','남의 급한 사정까지 내 마감으로 받지 마세요.','오늘 꼭 필요한 한 가지가 뭔가요?','순서 정하기','가장 늦춰도 되는 약속 하나를 골라 시간을 되찾으세요.'],
 正官:['정관','기준을 밝혀 주는 선배','누가 어떤 기준으로 결정하는지 아는 사람을 만나세요.','평가하는 사람이 실제로 보는 항목을 알아야 힘을 쓸 곳이 분명해져요.','권한이 없는 사람의 확답만 듣고 움직이지 마세요.','마지막에 누가 어떤 기준으로 확인하나요?','기준 확인하기','최종 결정권자와 승인 절차를 짧은 글로 받아 두세요.'],
 偏印:['편인','다르게 읽는 관찰자','남들이 넘긴 단서에 오래 눈을 두는 사람을 찾으세요.','익숙한 해석 밖의 예외 하나가 막힌 문제를 풉니다.','가능성만 모으다 시도할 때를 놓치지 마세요.','이 설명이 맞지 않았던 경우도 있었나요?','예외 찾기','반대 사례 하나를 구해 내 판단과 맞춰 보세요.'],
 正印:['정인','경험을 꺼내 주는 안내자','직접 겪은 일을 기록으로 남겨 둔 사람에게 먼저 물으세요.','한 번 실패하고 고친 과정에는 처음 듣는 조언보다 쓸 만한 단서가 많아요.','예전 성공담을 지금 조건에 그대로 옮기지 마세요.','그때 처음 계획에서 무엇을 바꾸셨어요?','기록 빌리기','지난번에 사용한 양식과 지금 요구하는 항목을 대조하세요.']
};
const scenes=[
 ['일과 진로','새 일을 제안받았을 때','소개한 사람이 내 이름을 누구에게 어떤 역할로 전했는지부터 확인하세요.','같이 일하자는 말에 설레도 첫날 내가 맡을 일 하나가 떠오르지 않으면 더 물어야 해요.','처음 한 달, 무엇을 완성하면 제 역할을 다한 걸까요?'],
 ['돈과 거래','함께 비용을 부담할 때','누가 먼저 내고 언제 정산할지 정하세요. 금액이 작을 때 합의하는 편이 더 쉽습니다.','수익을 반으로 나눠도 취소 비용을 한쪽이 다 떠안으면 같은 몫이 아니에요.','일이 취소되면 이미 쓴 비용은 어떻게 나눌까요?'],
 ['친구와 가까운 사이','가까운 사람이 고민을 꺼낼 때','얘기를 들어 달라는 건지 대신 나서 달라는 건지 구분하세요.','내가 먼저 해결하겠다고 나서면 다음에는 부탁을 받기도 전에 책임부터 느끼게 돼요.','오늘은 들어 주면 될까, 같이 방법을 찾아볼까?']
];
function readChart(ymd,cal,time,topic){
 if(!/^\d{8}$/.test(ymd))throw Error('생년월일을 숫자 여덟 자리로 입력해 주세요.');
 const y=+ymd.slice(0,4),m=+ymd.slice(4,6),d=+ymd.slice(6),[h,i]=(time||'12:00').split(':').map(Number);
 let date;
 try{
  if(y<1900||y>new Date().getFullYear()||!m||!d)throw Error();
  date=cal?Lunar.fromYmdHms(y,cal===2?-m:m,d,h,i,0).getSolar():Solar.fromYmdHms(y,m,d,h,i,0);
  if(!cal&&new Date(Date.UTC(y,m-1,d)).toISOString().slice(0,10).replaceAll('-','')!==ymd)throw Error();
 }catch{throw Error('달력과 생년월일을 확인해 주세요. 윤달은 해당하는 달에만 선택할 수 있어요.');}
 const limit=new Date();limit.setFullYear(limit.getFullYear()-14);
 if(+date.toYmd().replaceAll('-','')>limit.getFullYear()*10000+(limit.getMonth()+1)*100+limit.getDate())throw Error('만 14세 이상만 이용할 수 있어요.');
 // Korean civil time for solar boundaries, local date for the day and hour.
 const b=date.getLunar().getEightChar(), civil=date.nextHour(-1).getLunar().getEightChar();
 b.setSect(2);civil.setSect(2);
 if(!time){
  const [yy,mm,dd]=date.toYmd().split('-').map(Number);
  const start=Solar.fromYmd(yy,mm,dd).nextHour(-1).getLunar().getEightChar();
  const end=Solar.fromYmdHms(yy,mm,dd,23,59,59).nextHour(-1).getLunar().getEightChar();
  if(start.getMonth()!==end.getMonth())throw Error('절기가 바뀌는 날이라 월주가 달라져요. 출생 시각을 입력해 주세요.');
 }
 const day=b.getDayGan();
 const star=g=>stars[LunarUtil.SHI_SHEN[day+g]];
 const root=z=>star(LunarUtil.ZHI_HIDE_GAN[z][0]);
 // Local-only 天乙貴人 lookup by day stem (甲戊庚 / 乙己 / 丙丁 / 辛 / 壬癸).
 const pair={'甲':'丑未','戊':'丑未','庚':'丑未','乙':'子申','己':'子申','丙':'亥酉','丁':'亥酉','辛':'午寅','壬':'卯巳','癸':'卯巳'}[day];
 const terms=Solar.fromYmd(2027,6,1).getLunar().getJieQiTable();
 const months='小寒 立春 惊蛰 清明 立夏 芒种 小暑 立秋 白露 寒露 立冬 大雪'.split(' ').map((key,j)=>{
  const month=Solar.fromYmd(2027,j+1,15).getLunar().getEightChar().getMonth();
  return {month,match:pair.includes(month[1]),start:terms[key].nextHour(1).toYmd().slice(5).replace('-','.'),a:star(month[0]),z:root(month[1])};
 });
 return {pair,date:date.toYmd(),time,topic,chapters:[civil.getYear(),civil.getMonth(),b.getDay(),time?b.getTime():'미상'],a:star(civil.getMonthGan()),z:root(b.getDayZhi()),outer:root(civil.getMonthZhi()),later:time?star(b.getTimeGan()):star(civil.getYearGan()),months};
}

const personal={
 比肩:['일을 나란히 놓고 견줘 보는 힘','직접 하면 더 빠르다는 생각에 나중에는 두 사람 몫을 다 하게 됩니다.','같은 출발선에서 서로의 진행 상황만 확인하는 시간을 잡으세요.','부탁하기 전에 내가 끝낸 부분을 먼저 보여 주세요.','두 사람의 이름이 결과물에 어떻게 남을지도 정했나요?'],
 劫财:['흩어진 사람을 모아 속도를 내는 힘','먼저 시작한 사람과 나중에 합류한 사람의 몫이 뒤엉키기 쉽습니다.','누구에게 공이 돌아갈지 정하는 대화까지 주도해 보세요.','사람이 더 늘기 전에 각자의 몫부터 정리해요.','중간에 한 명이 빠져도 약속을 지킬 수 있나요?'],
 食神:['몸으로 익힌 것을 차근차근 꺼내는 힘','익숙한 일의 수고를 스스로 작게 셉니다. 남에게는 그 과정이 보이지 않아요.','시작부터 마무리까지 손이 몇 번 가는지 한 번만 보여 주세요.','다음에는 제가 해 볼 테니 곁에서 한 번만 봐주세요.','매주 반복해도 무리 없는 분량인가요?'],
 伤官:['어긋난 대목을 발견하고 표현하는 힘','틀린 곳부터 짚으면 좋은 제안까지 거절로 들리기 쉽습니다.','살릴 부분을 먼저 말하고 고칠 부분을 하나만 남기세요.','제가 다르게 이해한 부분부터 맞춰 볼게요.','그 말을 다른 사람 앞에서 해도 괜찮을까요?'],
 偏财:['낯선 자리에서 기회를 찾는 힘','연결해 준 사람이 반가워 제안의 내용까지 좋게 보기 쉽습니다.','소개한 사람과 실제로 책임질 사람의 이름을 따로 적으세요.','제안을 직접 맡을 분과 짧게 통화하고 싶어요.','첫 만남 뒤 비용이나 시간이 더 들지는 않나요?'],
 正财:['작은 약속을 오래 지켜 신뢰를 쌓는 힘','세세한 일을 떠맡고 나면 정작 내 시간을 돌려 달라고 하기가 어렵습니다.','마지막에 손이 가는 정리까지 처음 견적에 넣으세요.','어디까지가 이번에 약속한 범위인지 적어 둘게요.','처음 정한 대가에 뒷정리까지 포함돼 있나요?'],
 七杀:['급한 상황에서 결단을 내리는 힘','바로 답을 내놓는 습관 때문에 책임이 한쪽으로 몰립니다.','즉시 해결할 일과 내일 의논할 일을 나눠 상대에게 돌려주세요.','지금 하나만 먼저 할게요. 나머지는 언제까지인가요?','기한을 정한 사람에게 일정을 다시 물어봤나요?'],
 正官:['합의한 기준을 꾸준히 지키는 힘','규칙을 정한 사람의 기대까지 모두 충족하려다 불필요한 일을 더합니다.','원래 약속에 없는 일은 누가 정할 수 있는지 확인하세요.','처음 약속에서 바뀐 부분을 같이 확인하고 싶어요.','대신 결정해도 되는 범위를 들었나요?'],
 偏印:['남들이 지나친 예외를 찾아내는 힘','다른 설명을 하나만 더 찾다가 답을 줄 시간을 넘기기 쉽습니다.','마지막으로 확인할 질문 하나와 답할 시간을 함께 정하세요.','다른 방법도 하나만 시험해 보고 답을 드릴게요.','더 알아볼수록 결정이 실제로 달라지나요?'],
 正印:['경험을 배우고 내 것으로 정리하는 힘','조언해 준 사람에게 미안해서 내게 안 맞는 방법도 오래 붙들 수 있어요.','빌려 온 방법 중에 내 사정과 가장 다른 조건부터 고치세요.','해 보니 제 경우에는 이 부분을 바꿔야겠어요.','조언을 들은 뒤 내 판단을 따로 적어 봤나요?']
};

const p=s=>'<p>'+s+'</p>',quote=s=>'<blockquote>“'+s+'”</blockquote>',art=s=>'<div class="art '+s+'"></div>';
const badge=r=>'<small>'+(r.demo?'가상 인물　·　':'')+'양력 '+r.date.replaceAll('-','.')+'　·　'+(r.time||'시각 미상')+'</small>';
const line=(k,s)=>'<div class="line"><b>'+k+'</b>'+s+'</div>';
const num=i=>String(i).padStart(2,'0');
const intro=r=>r.a===r.z?'밖에서 만나는 사람에게도 가까운 사이에도 같은 기준이 두 번 겹쳐요. '+r.z[2]:'바깥일에서는 '+r.a[1]+'에게 먼저 길을 묻고, 가까이 둘 사람을 고를 때는 이 점을 보세요. '+r.z[2];

// Match the action already determined by the monthly stem to the reader's selected concern.
const questions={
 '역할을 나누기':['두 사람이 만든 결과에 각자 맡은 일이 보이나요?','서로 낸 돈과 들인 시간을 따로 적어 봤나요?','내가 돕지 않아도 친구가 직접 정할 수 있는 일은 뭘까요?'],
 '기여를 구분하기':['소개한 분과 직접 일을 맡긴 분 중 누구에게 진행 상황을 전할까요?','소개료와 실제 작업비를 구분해 두었나요?','자리를 마련해 준 사람에게 중재까지 기대하고 있지는 않나요?'],
 '직접 해 보기':['경험자가 지켜보는 자리에서 어느 과정부터 해 볼까요?','작게 한 번 해 보니 예상보다 더 들어간 비용이 있나요?','함께 한 번 해 본 뒤에도 기꺼이 도울 수 있는 일인가요?'],
 '다시 써 보기':['제안서 첫 줄에 상대가 가장 궁금해한 답이 있나요?','견적서에 적힌 ‘기타 비용’에는 어떤 항목이 들어가나요?','상대가 한 말과 내가 짐작한 뜻을 따로 적으면 무엇이 남나요?'],
 '소개받기':['해 보고 싶은 일과 비슷한 일을 맡아 본 사람이 주변에 있나요?','소개한 분이 빠져도 두 사람이 거래 조건을 똑같이 설명하나요?','모임에서 누구와 어떤 대화를 나누고 싶은지 말해 봤나요?'],
 '조건 맞추기':['준비와 마무리에 드는 시간까지 새 일정에 들어 있나요?','정산을 기다리는 동안 먼저 나갈 돈이 얼마인가요?','그 약속을 매번 같은 사람이 맞춰 주고 있지는 않나요?'],
 '순서 정하기':['급한 일을 받는다면 어떤 마감을 먼저 조정해야 하나요?','기한을 하루 늦추면 실제로 달라지는 조건이 있나요?','지금 바로 곁에 있어야 할까요, 통화할 시간을 정해도 될까요?'],
 '기준 확인하기':['일을 마쳤다고 판단하는 기준을 누가 정하나요?','추가 비용이 생기면 누구의 확인을 먼저 받아야 하나요?','서로 당연하다고 생각한 약속을 소리 내어 맞춰 봤나요?'],
 '예외 찾기':['그 일을 오래한 사람도 예상하지 못했던 어려움은 뭘까요?','중간에 그만두면 이미 낸 돈은 어떻게 되나요?','평소와 다른 반응을 보인 날, 상대에게 달라진 사정이 있었나요?'],
 '기록 빌리기':['전에 잘된 사례에서 이번에도 같은 조건은 뭔가요?','전에 받은 영수증에서 이번에 빠진 항목이 있나요?','지난번 오해를 풀 때 어느 말부터 대화가 편해졌나요?'],
 '다시 만날 약속':['도움을 받아 바뀐 결과를 어떤 모습으로 보여 드릴까요?','정산이 끝난 뒤 상대와 함께 확인할 내역이 남았나요?','다음에 부탁할 일이 없어도 안부를 묻고 싶은 사람은 누구인가요?'],
 '새해의 첫 부탁':['다음 일에 다시 함께하고 싶은 분에게 어떤 역할을 제안할까요?','다음 거래에도 그대로 두고 싶은 조건은 무엇인가요?','앞으로도 편하게 만날 수 있는 간격은 어느 정도인가요?']
};
function buildPages(r){
 const {a,z,outer:o,later:l,chapters:s}=r, chosen=scenes[r.topic], pages=[];
 const thanks=[
  '맡을 일이 어디까지인지 짚어 주신 덕분에, 첫날에 뭘 준비할지 정했어요.',
  '비용을 누가 부담하는지 먼저 물어봐 주셔서, 조건을 다시 맞출 수 있었어요.',
  '답을 재촉하지 않고 들어 준 덕분에, 내가 원하는 게 뭔지 차분히 말할 수 있었어.'
 ][r.topic];
 const detail=v=>personal[Object.keys(stars).find(k=>stars[k]===v)];
 const markers=[...r.pair].map(k=>'자축인묘진사오미신유술해'['子丑寅卯辰巳午未申酉戌亥'.indexOf(k)]+'('+k+')').join(' · ');
 const hits=s.flatMap((v,i)=>r.pair.includes(v[1])?[[i,['연지','월지','일지','시지'][i]+' '+v[1]]]:[]);
 const add=(group,title,html,kind='')=>pages.push({group,title,html,kind});
 add('내 사주의 실마리','내가 도움을 받는 방식',badge(r)+'<div class="pillars">'+s.map((v,i)=>'<span>'+['연주','월주','일주','시주'][i]+'<strong>'+v+'</strong></span>').join('')+'</div>'+p('나를 나타내는 글자는 일주의 첫 글자 '+s[2][0]+'입니다. 이 글자와 태어난 달의 '+s[1][0]+'이 맺는 관계를 '+a[0]+'이라고 읽어요.')+p('여기서 눈여겨볼 건 '+detail(a)[0]+'입니다. '+detail(a)[1])+line('이 책의 기준','일간과 다른 글자 사이의 관계인 십성으로 도움의 형태를 해석합니다. '+(r.time?'입력한 한국 시각을 썼습니다.':'태어난 시각이 없어 하루 동안 바뀌지 않는 세 기둥만 읽었습니다.')));
 add('내 사주의 실마리','나의 천을귀인', '<div class="seal">'+markers+'</div>'+
 p('태어난 날의 첫 글자 '+s[2][0]+'을 기준으로, 어려울 때 손을 빌리는 인연을 뜻하는 두 글자를 찾았어요.')+
 p(hits.length?'앞장의 사주표에서 '+hits.map(v=>v[1]).join(', ')+'에 이 표시가 있습니다. '+['오래 알고 지낸 인연 중 지금도 서로의 소식을 전하는 사람부터 떠올리세요.','내가 일하거나 배우는 자리에서 자주 마주치는 사람을 먼저 떠올리세요.','내 사정을 자세히 아는 사람에게 먼저 속내를 꺼내 보세요.','내가 가르치거나 일을 건넸던 사람에게서도 뜻밖의 답을 들을 수 있어요.'][hits[0][0]]:'확인한 기둥에는 두 글자가 없어요. 인복이 없다는 뜻은 아닙니다. 한 사람에게 전부 부탁하기보다 연결할 사람과 검토할 사람을 나눠 보세요.')+
 line('2027년, 먼저 안부를 건넬 달',r.months.flatMap((m,i)=>m.match?[(i+1)+'월 '+m.month]:[]).join('　·　')+'<br>월의 두 번째 글자가 겹치는 절기 구간입니다. 누군가 꼭 찾아온다는 뜻은 아니에요.')+
 (!r.time?'<small>태어난 시각을 몰라 시주는 살피지 않았습니다.</small>':''));
 add('내 사주의 실마리','처음 손을 내밀 사람',art('river')+p(intro(r))+line('첫 부탁',a[5])+p('대답을 듣고 내가 다음에 무엇을 할지 분명해졌다면, 한 번 더 만날 이유가 충분합니다.'));
 add('내 사주의 실마리','곁에 오래 남는 사람',p('가까운 관계를 보는 일지 '+s[2][1]+'의 중심 기운은 '+z[0]+'입니다. '+z[3])+quote(z[5])+p('이 질문에 곧장 답을 못 해도 괜찮아요. 확인해 보겠다고 한 뒤 약속한 날에 돌아오는지를 보세요.')+line('내가 지킬 선',z[4]));
 add('고민별 풀이',chosen[1],p(chosen[3])+p('이때 먼저 떠올릴 사람은 ‘'+o[1]+'’입니다. 태어난 달의 바탕인 '+s[1][1]+'에서 읽은 '+o[0]+'의 쓰임이에요.')+quote(o[5])+line('오늘 할 일',o[7])+p('그 답을 듣고 나서 처음 세웠던 조건 가운데 단 하나만 바꿔 보세요. 상대의 말을 어디까지 받아들일지 직접 정하는 연습이에요.'));
 const cases=[
 ['내 이름을 건네는 사람','소개 자리에서 “뭐든 잘해요”라는 칭찬을 들으면 그 뒤에 구체적인 한 장면을 붙이세요. 어떤 문제를 어떻게 풀었는지 알려 줘야 다음 사람이 당신을 떠올릴 수 있습니다.','그분께 제 작업 중 어떤 걸 보여 드리면 좋을까요?'],
 ['호의에 값이 붙을 때','“이번 한 번만 해 줘”라는 부탁이 들어오면 두 번째에도 같은 조건으로 할 수 있을지 생각하세요. 이번만 가능한 조건이라면 그 사실까지 말해야 서로 난처해지지 않아요.','오늘은 여기까지 도울게요. 다음번에는 시작 전에 비용부터 맞춰요.'],
 ['부탁을 거절한 다음 날','내가 거절한 뒤에도 평소처럼 안부를 물어오는 사람을 기억하세요. 관계의 무게는 무엇을 해 줬을 때보다 해 줄 수 없을 때 더 선명해집니다.','이번 일은 어렵지만 다음 주에 차 한잔할 시간은 있어.']
 ];
 cases.forEach(([title,body,say],i)=>{
 const v=[a,o,z][i];
 add('고민별 풀이',title,'<small>'+scenes[i][0]+'　·　'+v[0]+'</small>'+p(body)+quote(say)+line('놓치기 쉬운 대목',i===r.topic?detail(v)[4]:scenes[i][3])+p(i===r.topic?'앞에서 고른 고민으로 돌아가 보세요. 상대가 대답할 때까지 새 조건을 먼저 덧붙이지 마세요.':scenes[i][2]));
 });
 add('인연의 경계','다시 부탁할 수 있는 사이',p((r.time?'시주 '+s[3]+'의 천간':'연주 '+s[0]+'의 천간')+'에서 한 가지 단서를 더 읽었습니다. '+l[0]+'의 관점에서 이번에는 내가 누군가에게 건넬 도움을 생각해 보세요.')+p('상대가 당신에게 기대할 수 있는 건 '+detail(l)[0]+'입니다. '+detail(l)[2])+line('내가 먼저 건넬 말',detail(l)[3])+quote('지난번에 해 준 말 덕에 이 부분을 바꿨어요.')+p('도움을 받았다면 결과가 난 뒤 한 번 더 연락하세요. 무엇이 달라졌는지 아는 사람은 다음에 더 정확하게 도울 수 있습니다.'));
 const firstMonth=pages.length+4;
 add('열두 달의 인연','2027년, 부탁의 순서',p('월의 첫 글자에서 먼저 건넬 부탁을, 두 번째 글자 속 중심 기운에서 살필 조건을 읽었습니다. 같은 상대에게 부탁해도 달마다 묻는 내용이 달라집니다.')+
 r.months.map((m,i)=>'<button class="month" data-page="'+(firstMonth+i)+'"><b>'+num(i+1)+'월</b>'+(m.match?'✦ ':'')+(i<10?m.a[6]:i===10?'다시 만날 약속':'새해의 첫 부탁')+'<span>'+m.month+'</span></button>').join('')+'<small>✦ 천을귀인과 월지가 겹치는 달 · 절기부터 다음 절기 전까지</small>');
 const moments=['새로 약속을 잡기 전','새로운 모임에 들어갈 때','함께 할 일을 제안받으면','처음 결과를 보여 줄 때','일정이 두 개 겹쳤을 때','중간에 조건이 달라지면','남은 시간을 다시 셀 때','한동안 뜸했던 사람을 만나면','역할을 다시 나누게 되면','약속을 연장하기 전','고마웠던 사람에게 연락할 때','다음 해를 함께 준비한다면'];
 const tasks=['달력에 비워 둘 시간부터 표시하세요.','처음부터 진행을 맡기보다 한 번 참석해 분위기를 보세요.','시작일과 그만둘 수 있는 때를 같이 적으세요.','의견을 받고 싶은 대목에 밑줄을 그으세요.','양쪽에 다 된다고 답하기 전에 이동 시간을 빼세요.','바뀐 조건은 처음 약속과 나란히 놓고 읽으세요.','이미 쓴 시간이 아까워서 새 약속을 더하지 마세요.','용건을 말하기 전에 그동안 달라진 사정을 물어보세요.','아무도 맡지 않은 마지막 정리까지 담당자를 정하세요.','잘 맞았던 조건 하나와 바꾸고 싶은 조건 하나를 고르세요.','어떤 말이 도움이 됐는지 구체적으로 돌려주세요.','다음 만남에서 실제로 확인할 결과 하나를 정하세요.'];
 r.months.forEach(({a:x,z:y,month,start},i)=>{
 const repeated=i>=10, focus=detail(x), action=repeated?['다시 만날 약속','새해의 첫 부탁'][i-10]:x[6];
 add('열두 달의 인연', (i+1)+'월 · '+action,'<small>'+start+' 절입　 /　 '+(r.months[i].match?'✦ ':'')+month+'　 '+x[0]+' · '+y[0]+'</small>'+p(repeated?focus[2]:x[2])+p(repeated?focus[1]:x[3])+quote(repeated?focus[3]:x[5])+line('함께 살필 조건',r.months.slice(0,i).some(m=>m.z===y)?detail(y)[4]:y[4])+line(moments[i],tasks[i])+line(chosen[0]+' · 스스로에게 물어볼 말',questions[action][r.topic]));
 });
 add('은월의 편지','다리를 건넌 뒤에','<img class="epilogue-art" src="eunwol-epilogue.webp" width="1296" alt="아침 안개가 갠 돌다리와 은월">'+p('나를 도운 사람이 떠올랐다면, 무엇을 도와줬는지까지 말해 보세요. “덕분에 해결했어요”에 한 줄을 더하면 마음이 제대로 전해져요.')+p('당신이 이번에 먼저 떠올릴 사람은 ‘'+a[1]+'’입니다. 오늘 그 사람에게 보낼 말을 한 줄만 적어 두세요.')+line('고마움을 전할 때',thanks)+'<small>은월 드림　·　전통 명리 해석에 따른 참고용 풀이</small>');

 return pages.map(({group,title,html})=>({group,title,html}));
}

function validate(input) {
  const {ymd,cal,time,topic}=input || {};
  if (typeof ymd!=='string'||!/^\d{8}$/.test(ymd)||![0,1,2].includes(cal)||
      typeof time!=='string'||(time!==''&&!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time))||![0,1,2].includes(topic)) {
    throw accountReport.failure(400,'INVALID_EUNWOL_INPUT','출생 정보와 고민을 다시 확인해 주세요.');
  }
  try {
    const chart=readChart(ymd,cal,time,topic);
    return {ymd:chart.date.replaceAll('-',''),cal:0,time,topic};
  } catch(error) {
    throw accountReport.failure(400,'INVALID_EUNWOL_INPUT',error.message);
  }
}

function calculate({ymd,cal,time,topic}) {
  const chart=readChart(ymd,cal,time,topic);
  return {edition:1,pages:buildPages(chart)};
}

function prepare({ymd,cal,time,topic}) {
  const chart=readChart(ymd,cal,time,topic);
  const pages=buildPages(chart);
  return {edition:1,pages,writingPlan:generation.plan(chart,scenes[topic][0],intro(chart),pages)};
}

const CONFIG=Object.freeze({
  product:'taekilso_eunwol_report',
  name:'은월의 귀인운 리포트',
  price:6900, acceptedPrices:[6900,5900],
  collection:'eunwolReports',
  orderKey:'eunwolReportId',
  requirePriceConfirmation:true,
  listSummary:()=>({}),
  validate,
  calculate:prepare,
  present:report=>report?.writingPlan?null:report
});
const {run,generate}=require('./eunwol-entitlement')(CONFIG);
module.exports={CONFIG,validate,calculate,generate,run};
