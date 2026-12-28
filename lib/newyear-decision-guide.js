'use strict';
const {Solar,LunarUtil}=require('lunar-javascript');
const {stemComparison}=require('./newyear-context');
const {contacts,relevance,pattern,history}=require('./reading-patterns');

const focusAreas=[
  {title:'연애·결혼',weights:{正官:3,正财:3,食神:2,正印:1},action:'만남이나 동거를 고민 중이라면, 반복해서 지킬 수 있는 생활 약속을 먼저 맞춰보세요.'},
  {title:'수입·자산',weights:{正财:3,偏财:3,食神:2,伤官:1},action:'받기로 한 수입에서 비용을 빼고, 돈이 들어오는 날까지 맞춰봐야 실제로 남는 몫이 보여요.'},
  {title:'부동산·이사',weights:{正财:3,正印:3,正官:2,偏印:1},action:'매수·매도·이사 중 진행 중인 일이 있다면 자금, 계약 조건, 일정이 함께 맞는지 확인해요.'},
  {title:'직업·사업',weights:{正官:3,七杀:3,食神:2,伤官:2,比肩:1},action:'제안이 있다면 직함보다 맡을 결과, 결정할 권한, 제공되는 자원을 비교해요.'},
  {title:'가족·건강관리',weights:{正印:3,偏印:2,劫财:2,比肩:1},action:'가족 일정과 비용은 먼저 누가 맡을지 정해요. 건강은 평소 생활과 검진 계획을 점검하는 범위로 봐요.'}
];
// Each key is the actual ten-god label used to select this window.
// Pair the first recommendation with a question about the second window.
const counsel={
  '연애·결혼':{
    정관:'이달엔 약속을 미룬 뒤에 어떻게 하는지 보세요. 먼저 다른 날을 잡는 사람은 한 번 더 만나세요. 말로만 보자고 하는 사람에게 주말을 비워 둘 필요는 없어요.',
    정재:'결혼을 생각한다면 바쁜 평일을 같이 보내 보세요. 둘 다 피곤한 날 밥하고 치우는 일을 기꺼이 나누는 사람이 오래 함께하기 좋아요.',
    식신:'좋아하는 사람이 있다면 이번엔 먼저 밥 먹자고 하세요. 다만 장소도 시간도 매번 혼자 정한다면 다음 약속은 상대에게 맡기세요.',
    정인:'내 말을 끝까지 들어 주는 사람에게 마음을 열어도 좋아요. 그렇다고 고마워서 싫은 부탁까지 들어주면 오래갈수록 내가 힘들어요.'
  },
  '수입·자산':{
    정재:'이달엔 늘 하던 일에서 새는 돈부터 잡으세요. 매번 공짜로 해 주던 수정이나 배송이 있다면 다음엔 그 비용까지 넣어서 값을 부르세요.',
    편재:'새 일감은 잡으세요. 다만 장비부터 사지 마세요. 지금 가진 걸로 해 보고 다시 주문이 올 때 사세요.',
    식신:'이달엔 이미 잘하는 걸로 한 번 더 버는 쪽이 유리해요. 같은 부탁을 두 번 받았다면 새 일을 찾기 전에 그 일에 제대로 값을 매기세요.',
    상관:'이번엔 제값을 부르세요. 직접 고쳐서 좋아진 점을 먼저 보여 주세요. 좋은 인상을 주겠다고 추가 작업까지 공짜로 맡으면 뒤로 갈수록 손해예요.'
  },
  '부동산·이사':{
    정재:'처음에 싸 보이는 집일수록 매달 나갈 돈부터 더해 보세요. 관리비와 교통비를 합쳐도 부담이 적은 집을 고르는 게 이달엔 유리해요.',
    정인:'한 군데라도 마음에 걸리는 집은 다시 보고 결정하세요. 고쳐 주겠다는 말만 믿고 서두르지 마세요. 어디를 언제까지 고칠지 글로 남겨 두세요.',
    정관:'이달엔 이삿짐 차보다 열쇠 받을 시간부터 정하세요. 앞사람이 나가는 시간과 맞지 않으면 기다리는 동안 돈도 시간도 더 들어요.',
    편인:'집을 고른다면 낮에 보고 바로 정하지 마세요. 평소 집에 오는 시간에 골목을 걸어 봐야 소음과 불빛이 거슬리는지 알 수 있어요.'
  },
  '직업·사업':{
    정관:'어떤 일을 잘해야 인정받는지 분명한 자리를 고르세요. 직함만 바뀌는 제안이라면 “이번에 제가 잘하면 뭐가 달라지나요?”부터 물으세요.',
    편관:'결정은 남이 하고 책임만 내가 지는 자리는 맡지 마세요. 일이 밀릴 때 기한이나 인원을 내가 조정할 수 있다면 어려운 일에도 도전해 볼 만해요.',
    식신:'이달엔 해 놓은 일을 꺼내 보여 주세요. 뭘 더 배웠는지 설명하는 것보다 직접 끝낸 일 하나가 실력을 더 잘 보여 줘요.',
    상관:'바꾸고 싶은 게 있다면 직접 고쳐서 먼저 보여 주세요. 남들 앞에서 누구 잘못인지부터 따지면 좋은 제안까지 묻혀요.',
    비견:'내가 직접 정할 수 있는 일이 많을수록 유리해요. 동업을 생각한다면 의견이 갈릴 때 누가 마지막 결정을 내릴지 먼저 정하세요.'
  },
  '가족·건강관리':{
    정인:'이달엔 혼자 다 챙기지 마세요. “이번엔 이 일 좀 맡아 줄래?” 하고 하나를 딱 집어 부탁하세요. 그래야 내 쉴 시간도 생겨요.',
    편인:'새 습관은 딱 하나만 시작하세요. 바쁜 날에도 지킬 수 있어야 내게 맞는 거예요. 남들이 좋다는 걸 한꺼번에 따라 하면 오래가기 어려워요.',
    겁재:'가족을 돕더라도 언제까지 맡을지 먼저 말하세요. 한 번 거들어 준 일이 매주 내 일이 되면 정작 내 일정부터 밀려요.',
    비견:'이번엔 혼자 쉴 시간부터 비워 두세요. 쉬는 날마다 가족 일정에 나를 맞추다 보면 쉬고 나서도 피곤해요.'
  }
};
// Use the same day/month stem relation as the existing chart. This is a
// personal reading, independent of the window score and its evidence.
const natalAdvice={
  '연애·결혼':{
    비견:'연애해도 내 시간이 있어야 편한 분이에요.',
    겁재:'처음부터 다 맞춰 주면 내가 먼저 지쳐요.',
    식신:'함께 밥 먹을 때 편한 사람이 잘 맞아요.',
    상관:'속에 담아 두면 나중에 말이 세게 나가요.',
    정재:'바쁜 날에도 시간을 내는 사람과 오래 가요.',
    편재:'처음의 설렘에 약속을 너무 크게 잡지 마세요.',
    정관:'작은 약속을 잘 지키는 사람에게 믿음이 가요.',
    편관:'상대가 서두를수록 내 속도를 지키세요.',
    정인:'약한 모습까지 보여 줄 수 있는 사람이 잘 맞아요.',
    편인:'말뜻을 짐작하다 혼자 결론 내리지 마세요.'
  },
  '수입·자산':{
    비견:'직접 값을 정할 수 있는 일이 잘 맞아요.',
    겁재:'남의 비용까지 떠안는 게 가장 아까워요.',
    식신:'손에 익은 일로 한 번 더 버는 게 유리해요.',
    상관:'남의 불편을 해결해 준 일에 제값을 받으세요.',
    정재:'꼬박꼬박 다시 들어오는 돈이 내 힘이에요.',
    편재:'기회는 잘 잡아요. 한꺼번에 많이 맡는 게 문제예요.',
    정관:'어디까지 해 줄지 정해야 돈이 남아요.',
    편관:'급한 일에 내 시간을 싸게 내주기 쉬워요.',
    정인:'배운 걸 바로 써먹을 수 있는 일이 유리해요.',
    편인:'남들이 놓친 틈을 돈벌이로 연결하는 눈이 있어요.'
  },
  '부동산·이사':{
    비견:'집은 남들 평판보다 내 하루에 맞춰 고르세요.',
    겁재:'같이 산다면 각자 낼 돈부터 정하세요.',
    식신:'매일 요리하고 쉬는 동선이 편해야 오래 살아요.',
    상관:'집의 불편한 점을 참지 말고 미리 말하세요.',
    정재:'집에 매달 얼마가 드는지가 제일 중요해요.',
    편재:'집을 더 볼수록 포기 못 할 조건 하나는 꼭 정하세요.',
    정관:'계약서에 없는 약속은 다시 확인하세요.',
    편관:'오늘 당장 정하라는 집일수록 시간을 두세요.',
    정인:'집을 볼 땐 나보다 꼼꼼한 사람과 가세요.',
    편인:'처음에 마음에 걸린 부분을 그냥 넘기지 마세요.'
  },
  '직업·사업':{
    비견:'일의 순서를 맡겨 주는 곳에서 실력이 나와요.',
    겁재:'함께 낸 성과에서 내 공이 묻히기 쉬워요.',
    식신:'말로 설명하기보다 만든 걸 보여 줄 때 강해요.',
    상관:'익숙한 방식을 더 낫게 고치는 게 강점이에요.',
    정재:'꾸준히 한 일까지 알아주는 곳이 잘 맞아요.',
    편재:'새 제안을 잘 잡는 만큼 일을 벌이기도 쉬워요.',
    정관:'평가 기준이 분명한 자리에서 힘을 발휘해요.',
    편관:'어려운 일도 잘 맡지만 책임까지 몰리기 쉬워요.',
    정인:'제대로 가르쳐 줄 사람이 있는 쪽을 고르세요.',
    편인:'새 방법을 직접 시험할 수 있는 곳이 잘 맞아요.'
  },
  '가족·건강관리':{
    비견:'혼자 쉬는 시간은 양보하지 마세요.',
    겁재:'부탁을 거절할 때를 놓치면 내 일이 돼요.',
    식신:'생활이 바빠져도 식사 시간부터 지키세요.',
    상관:'답답해도 가족 앞에서 잘잘못부터 따지지 마세요.',
    정재:'가족을 챙길 때도 내 생활비는 따로 두세요.',
    편재:'약속을 잡을 땐 쉴 날부터 빼 두세요.',
    정관:'가족에게 한 약속도 벅차면 다시 나누세요.',
    편관:'급한 일 때문에 잠부터 줄이는 건 말리고 싶어요.',
    정인:'도움은 내가 힘들다고 말해야 받을 수 있어요.',
    편인:'혼자 생각이 길어질 땐 일단 할 일을 하나 줄이세요.'
  }
};
// Keep the existing single action field for both the guide and the month comparison.
const questions={
  '연애·결혼':{정관:'약속이 틀어졌을 때 누가 먼저 다음 날을 잡나요?',정재:'평일 저녁에도 서로 무리 없이 만날 수 있나요?',식신:'둘 다 즐거워서 먼저 제안한 일이 있었나요?',정인:'내가 힘든 얘기를 할 때도 마음이 편한가요?'},
  '수입·자산':{정재:'매번 서비스로 해 주는 일까지 따져도 남는 게 있나요?',편재:'큰돈을 먼저 쓰지 않고도 작게 시작할 수 있나요?',식신:'이미 만든 걸 다시 찾는 사람이 있나요?',상관:'추가로 맡은 일의 대가를 따로 말할 수 있나요?'},
  '부동산·이사':{정재:'매달 교통비까지 더해도 감당하기 편한가요?',정인:'손봐 주겠다고 한 곳과 기한을 적어 두셨나요?',정관:'열쇠를 받는 시각을 양쪽이 똑같이 알고 있나요?',편인:'평소 집에 오는 시간에도 길이 편한가요?'},
  '직업·사업':{정관:'어떤 결과를 내면 내 성과로 인정받나요?',편관:'기한이 촉박해지면 누가 일정을 바꿀 수 있나요?',식신:'지금 꺼내 보여 줄 수 있는 작업이 있나요?',상관:'내 제안을 작게라도 시험할 수 있나요?',비견:'의견이 갈릴 때 내 판단으로 정할 수 있는 일은 어디까지인가요?'},
  '가족·건강관리':{정인:'내가 쉬는 동안 대신 맡아 줄 사람은 누구인가요?',편인:'바쁜 날에도 지킬 만한 습관인가요?',겁재:'잠깐 도와주기로 한 일이 내 고정 일정이 되지는 않았나요?',비견:'다 같이 쉬는 날에도 나만의 시간이 있나요?'}
};
// A new source of income can be the leading theme for several charts.
// Keep the selected month, but connect the opportunity to the natal reading.
const newIncome={
  비견:'새 일감을 받는다면 상대가 얼마 줄지 기다리지 마세요. 내가 받을 값과 그 돈에 어디까지 해 줄지 먼저 말하세요.',
  겁재:'같이 벌자는 제안이 오면 각자 얼마를 낼지부터 정하세요. 일단 내 돈으로 시작하고 나중에 나누자는 말은 거절하세요.',
  식신:'새 일거리를 찾는다면 전에 끝낸 일부터 다시 보여 주세요. 같은 일을 부탁하는 사람이 또 생기면 그게 가장 좋은 출발이에요.',
  상관:'새 제안을 할 때는 직접 고치기 전과 후를 보여 주세요. 덕분에 얼마나 편해졌는지 알면 값을 올릴 이유도 분명해져요.',
  정재:'새 일이 들어오면 다음 달에도 이어질지 먼저 물으세요. 한 번 많이 받겠다고 꾸준히 들어오던 일을 놓는 건 말리고 싶어요.',
  편재:'새 제안이 여러 개라면 하나만 잡으세요. 돈 받기 전에 내 돈부터 많이 써야 하는 일은 뒤로 미루세요.',
  정관:'새 일을 받기 전에 추가로 손보는 비용부터 정하세요. “이 정도는 해 주시겠지” 하는 기대를 처음부터 끊어야 해요.',
  편관:'급하게 맡아 달라는 제안이 오면 “그날까지 하려면 비용이 더 들어요”라고 먼저 말하세요. 제값을 못 받는다면 무리해서 끼워 넣지 마세요.',
  정인:'새로 배운 걸로 작은 일 하나를 맡아 보세요. 첫 수입이 생기기도 전에 다음 수업부터 결제하는 건 말리고 싶어요.',
  편인:'새 아이디어가 떠오르면 필요한 사람 한 명에게 먼저 팔아 보세요. 좋다는 말만 듣고 장비부터 사지는 마세요.'
};
function adviceFor(topic,basis,natal){
  if(topic==='수입·자산'&&basis==='편재'&&Object.hasOwn(newIncome,natal))return newIncome[natal];
  return Object.hasOwn(counsel,topic)&&Object.hasOwn(counsel[topic],basis)?counsel[topic][basis]:null;
}
const time=value=>Date.parse(value.slice(0,19).replace(' ','T')+'+09:00');

// Older purchases retain the original companion copy even on a fresh read.
function buildDecisionGuide(calculation,{personal=true,linked=personal}={}){
  const {year,pillars,months}=calculation||{};
  if(!Number.isInteger(year)||!pillars?.day?.[0]||months?.length!==12||
     months.some(({segments})=>!segments?.length||segments.some(segment=>!LunarUtil.ZHI_HIDE_GAN[segment.monthGanZhi?.[1]])))return null;
  const stem=pillars.day[0];
  const periods=months.map(({month,segments})=>{
    const segment=segments.reduce((a,b)=>time(b.untilExclusive)-time(b.from)>time(a.untilExclusive)-time(a.from)?b:a);
    const mainStem=LunarUtil.ZHI_HIDE_GAN[segment.monthGanZhi[1]][0];
    return {month,links:linked?contacts(pillars,segment.monthGanZhi):[],comparison:stemComparison(stem,segment.monthGanZhi[0]),
      support:stemComparison(stem,mainStem),from:segment.from.slice(0,16),untilExclusive:segment.untilExclusive.slice(0,16)};
  });
  const annual=Array.from({length:10},(_,i)=>{
    const y=year+i;
    const ganZhi=Solar.fromYmd(y,7,1).getLunar().getYearInGanZhiExact();
    return {year:y,ganZhi,comparison:stemComparison(stem,ganZhi[0]),support:stemComparison(stem,LunarUtil.ZHI_HIDE_GAN[ganZhi[1]][0])};
  });
  function candidates(items,weights,key,title){
    return items.flatMap(item=>{
      const primary=weights[item.comparison.tenGod]||0,support=weights[item.support.tenGod]||0;
      const base=primary*2+support;
      if(!base)return [];
      // Only compare relevant periods. Links can move a month past one adjacent
      // base tier. A clash adds salience, never a promise of a positive outcome.
      const strength=base*3+relevance(item.links||[],title);
      const evidence=primary?item.comparison:item.support;
      return [{strength,[key]:item[key],...(item.from&&{from:item.from,untilExclusive:item.untilExclusive}),
        ...(item.links?.length&&{links:item.links.flatMap(l=>l.facts)}),
        basis:evidence.tenGodKorean,theme:evidence.reviewLens.theme}];
    }).sort((a,b)=>b.strength-a.strength||a[key]-b[key]).slice(0,3)
      .map(({strength,...visible})=>visible);
  }
  const natal=personal&&pillars.month?.[0]?stemComparison(stem,pillars.month[0]).tenGodKorean:null;
  const areas=focusAreas.map(({title,weights,action})=>{
    const windows=candidates(periods,weights,'month',title);
    const [first,second]=windows;
    if(personal&&first){
      const tip=adviceFor(title,first.basis,natal);
      const ask=questions[title][second?.basis];
      const lead=natalAdvice[title]?.[natal];
      if(tip)action=(lead?lead+' ':'')+first.month+'월 · '+tip;
      if(ask)action+=' '+second.month+'월 · '+ask;
    }
    return {title,action,windows,yearWindows:candidates(annual,weights,'year')};
  });
  const years=annual.map(({year,ganZhi,comparison:{tenGodKorean,reviewLens}})=>{
    return {year,ganZhi,basis:tenGodKorean,theme:reviewLens.theme,action:reviewLens.question};
  });
  if(!linked)return {areas,years};
  const rows=[];
  const habit=pattern(pillars);
  if(habit)rows.push({label:'반복하기 쉬운 선택',...habit});
  for(const index of [3,1,0]){
    const {title,windows}=areas[index],first=windows[0];
    if(first)rows.push({label:first.month+'월 · '+title,text:adviceFor(title,first.basis,natal),
      basis:[first.basis,...(first.links||[])].join(' · ')});
  }
  const clash=periods.map(p=>({month:p.month,facts:p.links.flatMap(l=>l.facts).filter(f=>f.endsWith(' 충'))}))
    .filter(p=>p.facts.length).sort((a,b)=>b.facts.length-a.facts.length||a.month-b.month)[0];
  if(clash){
    const check={일지:'가까운 사람과 일정이 어긋나면 빈 시간을 먼저 내주지 마세요. 서로 바꿀 수 있는 날을 하나씩 말해 보세요.',
      월지:'맡은 일이 바뀌면 새 마감부터 약속하지 마세요. 지금 하던 일 중 어느 걸 넘길지 먼저 정하세요.',
      연지:'가족이나 지인의 부탁을 받으면 바로 수락하기 전에 내가 이미 약속한 시간과 겹치는지 보세요.',
      시지:'뒤로 미뤄 둔 계획과 급한 일이 겹치면 시작일을 다시 잡고, 바꾸기 어려운 예약은 잠시 미뤄요.'};
    rows.push({label:clash.month+'월 · 서두르지 말 일',text:check[clash.facts[0].slice(0,2)],basis:clash.facts.join(' · ')});
  }else{
    const area=areas[4];
    rows.push({label:'무리하기 전 확인할 일',text:area.action,basis:area.windows[0]?.basis||''});
  }
  return {areas,years,brief:{rows,practice:require('./reading-practice').annual(areas),history:history(pillars,'annual',year,calculation.profile?.date)}};
}

function savedDecisionGuide(record){
  const version=record.generationMetrics?.promptVersion||'';
  const revision=Number(/-annual\.(\d+)$/.exec(version)?.[1]);
  return buildDecisionGuide(record.calculation,{personal:revision>=20,linked:revision>=29});
}
module.exports={buildDecisionGuide,savedDecisionGuide,adviceFor};
