'use strict';

// Editorial cues, not a second chart calculation. Use the existing two verified
// natal assessments in their original order and the supplied annual comparison.
const cues={
  비견:'내 손으로 해내야 마음이 놓임. 동료와 겨루다 도움 청할 때를 놓치는가',
  겁재:'사람을 모아 판을 키우는 힘. 의리로 남의 몫까지 내는가',
  식신:'손에 익은 솜씨로 꾸준히 만들어 냄. 공들인 시간에 제값을 받는가',
  상관:'불편한 점을 알아채고 자기 말로 바꿈. 맞는 말도 타이밍을 놓치는가',
  정재:'생활에 필요한 돈과 시간을 꼼꼼히 지킴. 작은 손해를 피하다 더 큰 기회를 흘리는가',
  편재:'사람과 일 사이에서 돈 될 기회를 빨리 알아봄. 벌여 놓은 일에 돈과 시간이 흩어지는가',
  정관:'약속을 지켜 신뢰를 얻음. 내 책임이 아닌 일도 평판 때문에 거절 못 하는가',
  편관:'급한 일을 떠맡아 돌파함. 남이 정한 기한에 나를 몰아붙이는가',
  정인:'남에게 배운 것을 오래 내 것으로 만듦. 더 배워야 안심돼 첫 시도를 미루는가',
  편인:'남들이 놓친 낌새를 읽고 파고듦. 직접 묻지 않고 혼자 결론 내리는가'
};
function portrait(assessments,annual){
 const traits=assessments.map(a=>a.result.ten_god).filter(t=>Object.hasOwn(cues,t));
 if(!traits.length)return {};
 const year=annual.tenGodKorean;
 return {natal:[...new Set(traits)].map(t=>cues[t]),...(Object.hasOwn(cues,year)&&{year:cues[year]})};
}
const voice='차분한 해요체로 눈앞의 한 사람에게 사주를 풀어 줘요. portrait는 해석의 실마리예요. natal의 두 결이 만날 때 유독 잘하는 일과 자주 손해 보는 습관을 읽고 year가 올해 어디를 건드리는지 풀어요. 하나만 있으면 하나만, 없으면 주어진 근거만 써요. 첫 문장은 이 사람에게만 해 줄 짧은 판단이에요. 쉬운 말로 풀고, 적힌 예시나 질문을 옮겨 쓰지 마세요. 조언은 확실히, 확인 안 된 사정은 가정으로만 써요. 문장 첫머리에 두 선택을 나란히 놓는 습관을 버리세요. ‘기보다’, ‘것보다’, ‘쪽을 권해요’, ‘범위를 정하세요’는 쓰지 마세요.';
// Different questions for different natal symbols. These are writing angles,
// never new facts about the customer or additional calendar scores.
const angles={
  비견:['내 이름으로 해내고 싶은 일과 동등한 협업','혼자만의 시간이 필요할 때 연락이 줄어 생기는 거리','대등하게 실력을 겨뤄 주는 동료','내 기준을 남에게도 당연한 듯 말하는 순간'],
  겁재:['같이 키운 기회를 나눌 때 내 몫 지키기','친구들과의 의리와 연인과의 선약이 겹칠 때','기회를 발견해 동료를 잇는 사람','당사자가 없는 자리에서 편들다 옮겨지는 말'],
  식신:['익힌 솜씨로 다시 찾아올 사람을 얻는 길','함께 보내는 평범한 일상의 즐거움과 익숙함','솜씨를 직접 써 보고 다시 찾는 사람','가벼운 농담이 사적인 얘기로 번질 때'],
  상관:['잘못된 관행을 바꿔 실력으로 인정받는 길','솔직한 매력과 가까울수록 날카로워지는 지적','불편한 부분을 정확히 알려 주는 사람','여럿 앞에서 잘못을 바로잡을 때'],
  정재:['꾸준한 수입과 오래 지킬 생활 기반','생활비나 데이트 비용에서 서로 다르게 생각하는 공평함','꾸준히 거래하며 제때 값을 치르는 사람','돈 얘기에서 계산적이라는 오해'],
  편재:['기회를 빨리 잡는 장점과 벌여 놓은 일의 숨은 비용','첫 만남의 큰 씀씀이와 평소 데이트에서 서로 기대하는 대접의 차이','새 일감의 실제 수요를 연결해 주는 사람','가능성을 알아본 말이 확정 소식처럼 돌 때'],
  정관:['신용이 평판과 중요한 제안으로 돌아오는 조건','관계의 이름과 약속을 언제 분명히 할지','평소의 신뢰를 근거로 추천하는 사람','원칙을 설명한 말이 사람에 대한 평가로 바뀔 때'],
  편관:['어려운 일을 해결해 인정받아도 거절해야 할 짐','끌림이 강해질 때 대답을 서두르게 하는 압박','급한 일에 실제로 시간을 내어 힘을 보태는 사람','다급한 말투가 명령으로 들릴 때'],
  정인:['쌓아 둔 실력을 처음 공개해 기회를 얻는 시점','위로가 필요할 때 조언부터 듣게 되는 서운함','직접 해 본 과정을 보여 주는 선배','좋은 뜻으로 전한 남의 조언이 훈계로 들릴 때'],
  편인:['남이 놓친 단서를 찾아 내 전문성으로 만드는 길','상대의 짧은 대답 뒤에 혼자 뜻을 붙일 때','남들이 안 묻는 질문으로 맹점을 짚어 주는 사람','추측한 사정을 사실처럼 전할 때']
};
function consultationAngles(assessments,annual){
 const known=assessments.map(a=>angles[a.result.ten_god]).filter(Array.isArray);
 if(!known.length)return {};
 const [first,second]=known,year=angles[annual.tenGodKorean];
 return {annualChoice:first[0],love:first[1],...(second&&{loveCheck:second[1]}),
   help:(year||second||first)[2],speech:first[3]};
}

// The same ten-god themes already selected by the calendar. The month is
// supplied by the caller. A topic is neither an event nor a ranking.
const turns={
 '나의 기준과 협업':['내 실력을 드러낼 독립적인 일','연인과 각자 쓸 시간'],
 '공동 자원과 역할':['동업이나 지인의 금전 부탁','가까운 사이에서 생길 오해'],
 '꾸준한 결과물':['잘하는 일로 처음 대가 받기','반복해서 찾는 사람과 신용'],
 '여러 선택의 비용':['새 거래나 수입원을 잡을 때의 실속','새로 만난 사람의 솔깃한 제안'],
 '반복되는 자원 관리':['꾸준한 수입과 빠져나가는 돈','오래 만날 때 두 사람의 생활비'],
 '변화와 부담의 경계':['일을 옮기거나 큰 책임을 받아들일 조건','무리한 부탁과 내 평판의 경계'],
 '책임과 합의 기준':['관계를 한 단계 진전시킬 약속','계약을 새로 맺거나 연장할 조건'],
 '정보와 판단 근거':['지인의 말만 믿고 결정하기 쉬운 일','관계에서 짐작을 멈추고 확인할 사실'],
 '배움과 도움':['귀인으로 볼 만한 도움의 구체적인 모습과 청할 말','다른 사람의 경험을 빌려 피할 실수'],
 '표현과 피드백':['구설로 번지기 쉬운 말과 그 자리에서 바꿔 할 말','내 의견을 밖에 내놓아 인정받을 조건']
};
function monthAngles(months){
 const seen=new Map();
 return months.map(row=>{
   const theme=row.segments.at(-1)?.comparison?.reviewLens?.theme;
   const choices=turns[theme];
   if(!Array.isArray(choices))return row;
   const count=seen.get(theme)||0;
   seen.set(theme,count+1);
   return {...row,optional_scene:choices[count%choices.length]};
 });
}
const overviewVoice='첫 판단 뒤에 이 사람이라서 잡을 기회와 거절할 조건을 짚어요. “신중하게 결정해요”처럼 누구에게나 통하는 문장은 지워요. 일은 결정권이나 평가 기준, 돈은 실제로 남는 몫, 관계는 다음 약속에서 확인할 행동처럼 분야마다 판단 기준을 바꿔요. annualChoice는 한 해를 걸 만한 고민의 실마리예요. overview에는 일의 방향·독립·큰돈·오랜 관계처럼 앞으로 달라질 것이 큰 선택을 잡아요. 선택의 기준과 포기할 대가까지 짚어요. annualChoice에 없는 협업·역할 분담이나 소소한 생활 예시로 끝내지 마세요. 연애의 갈등과 마지막 action은 모두 love 하나에 초점을 맞춰요. loveCheck는 그 사람이 왜 그렇게 느끼는지만 보충해요. 다른 갈등으로 갈아타지 마세요. 처음 끌리는 모습과 오래 맞는 사람의 차이를 둘 사이의 실제 대사로 보여 줘요. 남을 챙긴다는 식으로 뭉뚱그리지 마세요. opportunities는 help를 바탕으로 귀인을 알아볼 행동, cautions는 speech에 따른 구설이 생길 장면과 피할 말을 써요. 연애·기회·주의에서 같은 조언으로 돌아오지 마세요. 특히 주의에서는 speech의 특정 말이 누구를 거쳐 어떻게 왜곡되는지, 그 말 대신 어떤 표현을 써야 하는지 짚어요. 각 단서는 가정이며 확인된 사건·신살·길흉이 아니에요.';
const monthVoice='theme만 읽어도 이달에 무엇을 밀고 무엇을 보류할지 하나는 보여야 해요. 근거가 뚜렷한 쪽을 골라요. reading에는 그 선택이 이 사람에게 특히 유리하거나 불리한 이유, action에는 현장에서 확인할 신호와 그때 할 말이나 멈출 행동을 써요. 절기에 없는 날짜나 사건을 만들지 마세요. 달의 주인공은 절기 전후의 변화예요. 앞 구간에 맞던 태도가 뒤에는 왜 손해인지, 또는 어디서 힘을 얻게 되는지 이 사람의 기질과 연결해 한 장면 안에서 대비해요. 차이가 없으면 무리하게 반전을 만들지 마세요. optional_scene은 감정과 이해관계가 걸린 예시 소재예요. 배움과 도움에서는 귀인에게 부탁할 일, 표현과 피드백에서는 구설을 피할 말처럼 현실에서 알아볼 단서를 짚어요. 귀인이나 구설을 예언하거나 월 순위를 매기지 마세요. theme은 두루뭉술한 할 일 목록 대신 눈에 들어오는 짧은 말로, action은 본문과 다른 한마디나 행동으로 써요.';
module.exports={portrait,voice,consultationAngles,monthAngles,overviewVoice,monthVoice};
