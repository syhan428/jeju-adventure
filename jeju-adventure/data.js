// 제주 어드벤쳐 (정복기) - 게임 데이터 v0.2
// 좌표·수치는 프로토타입용 근사값입니다. 실제 서비스 전에 공공데이터로 확인하세요.

const CATEGORIES = {
  sea:    { label: '바다', color: '#3fa7e0' },
  oreum:  { label: '오름', color: '#7ccf4f' },
  forest: { label: '숲',   color: '#2f8f5b' },
  olle:   { label: '올레', color: '#f28c28' },
  village: { label: '마을', color: '#b08968' },
};

// 사장님 가게 = 거점 (위치는 임시)
const BASE = { id: 'base', name: '제주복진', lat: 33.5385, lon: 126.6640 };
// 첫 번째 베이스(숙소). 주소: 제주시 조천읍 북흘로 135. 좌표는 '열방대학' 버스정류장(OSM) 옆 근사값
const HOME = { id: 'uofn', name: '제주열방대학', lat: 33.5380, lon: 126.6995,
  summary: '함덕 동쪽, 여러 나라 사람들이 모여 배우고 지내는 곳. 주인공의 첫 번째 베이스.' };

// scene: 장소 그림 종류 / feel: 처음 도착했을 때 내가 느끼는 것
const SPOTS = [
  { id: 'hamdeok', name: '함덕해수욕장', cat: 'sea', lat: 33.5432, lon: 126.6697,
    summary: '에메랄드빛 얕은 바다와 하얀 모래. 서우봉이 감싸 안은 함덕의 얼굴.',
    desc: '조천읍 함덕리에 있는 해변이에요. 수심이 얕고 모래가 하얘서 물빛이 에메랄드색으로 보이고, 검은 현무암 바위와 대비가 선명해요. 동쪽 끝은 서우봉과 바로 이어져서 해변 산책 뒤 오름 둘레길까지 한 번에 걸을 수 있어요. 여름엔 해수욕, 겨울엔 한적한 바다 산책이 좋아요.',
    info: { time: '1시간 내외', best: '맑은 날 오전, 물 빠질 때', tip: '바람 부는 날엔 서우봉 쪽 바위 그늘이 아늑해요.' },
    scene: { type: 'beach', hill: true, emerald: true },
    feel: [
      { who: 'nar', text: '발가락 사이로 하얀 모래가 사르르 빠져나간다.' },
      { who: 'me',  text: '물이… 이렇게 투명할 수가 있나. 얕은 데는 거의 민트색이야.' },
      { who: 'nar', text: '오른쪽으로 초록 언덕이 바다를 감싸 안고 있다. 표류해 온 그 바다가 맞나 싶을 만큼 평화롭다.' },
    ] },
  { id: 'seoubong', name: '서우봉', cat: 'oreum', lat: 33.5450, lon: 126.6770,
    summary: '함덕 바다를 한눈에 내려다보는 해안 오름.',
    desc: '함덕해변 동쪽에 솟은 해안 오름이에요. 높이는 100m 남짓이라 가볍게 오를 수 있고, 둘레길을 걸으면 함덕 바다의 층층이 다른 물빛과 멀리 한라산까지 보여요. 봄에는 유채꽃이 언덕을 덮고, 해안 절벽 쪽에는 일제강점기에 파 놓은 진지동굴이 남아 있어요.',
    info: { time: '1~1.5시간', best: '봄 유채꽃 시기, 해 질 녘', tip: '정상보다 둘레길 중간 전망 포인트가 사진이 더 잘 나와요.' },
    scene: { type: 'view' },
    feel: [
      { who: 'nar', text: '완만한 오르막을 따라 걷자 숨이 살짝 차오른다.' },
      { who: 'nar', text: '고개를 돌리자 함덕 바다가 발아래 펼쳐졌다. 에메랄드, 청록, 짙은 파랑. 바다 색이 층층이 나뉜다.' },
      { who: 'me',  text: '내가 떠밀려 온 곳이 저기구나. 여기서 보니 섬이 조금 덜 낯설다.' },
    ] },
  { id: 'bukchon', name: '북촌 돌하르방공원', cat: 'village', lat: 33.5398, lon: 126.6920, ny: -6,
    summary: '돌담과 숲 사이로 크고 작은 돌하르방이 서 있는 북촌리의 공원.',
    desc: '조천읍 북촌리에 있는 야외 공원으로, 여러 생김새의 돌하르방 석상이 숲길과 돌담 사이에 서 있어요. 지역마다 조금씩 다른 돌하르방의 표정과 모자 모양을 비교해 보는 재미가 있어요. (운영 시간과 입장료는 방문 전에 확인하세요.)',
    info: { time: '40분~1시간', best: '흐린 날에도 좋아요', tip: '웃는 하르방, 졸린 하르방… 마음에 드는 표정을 하나 찾아보세요.' },
    note: '게임 속 이야기(슈바르방)는 지어낸 것이에요.',
    scene: { type: 'olle' },
    feel: [
      { who: 'nar', text: '돌담 너머로 크고 작은 돌하르방들이 줄지어 서 있다.' },
      { who: 'me',  text: '표정이 다 달라… 웃는 하르방, 졸린 하르방, 심술 난 하르방.' },
      { who: 'nar', text: '아까 그 슈바르방은 공원 입구에 얌전히 서 있다. 검은 기운이 빠지니, 꼭 동네 할아버지처럼 순한 얼굴이다.' },
    ] },
  { id: 'olle19', name: '올레 19코스', cat: 'olle', loop: 2, lat: 33.5350, lon: 126.6330,
    summary: '조천에서 김녕까지, 바다와 마을과 숲을 잇는 길.',
    desc: '조천만세동산에서 출발해 함덕, 서우봉, 북촌을 지나 김녕까지 이어지는 약 19km의 올레길이에요. 바닷길, 돌담 밭길, 숲길이 골고루 섞여 있어서 지루할 틈이 없어요. 파란 리본과 주황 리본, 화살표만 따라가면 길을 잃지 않아요. 한 번에 다 걷기 어렵다면 함덕에서 김녕까지 절반만 걸어도 충분해요.',
    info: { time: '전 구간 6~7시간', best: '선선한 봄·가을', tip: '편의점이 드문 구간이 있으니 물은 미리 챙기세요.' },
    scene: { type: 'olle' },
    feel: [
      { who: 'nar', text: '돌담 모퉁이에 파란 리본과 주황 리본이 바람에 펄럭인다.' },
      { who: 'me',  text: '이 리본만 따라가면 길을 잃을 일은 없겠네.' },
      { who: 'nar', text: '왼쪽엔 밭, 오른쪽엔 바다. 걸음마다 풍경이 천천히 바뀐다.' },
    ] },
  { id: 'dongbaek', name: '동백동산', cat: 'forest', lat: 33.5160, lon: 126.7140,
    summary: '람사르 습지를 품은 선흘곶자왈의 숲.',
    desc: '조천읍 선흘리에 있는 곶자왈 숲이에요. 곶자왈은 용암이 굳은 돌 위에 나무와 덩굴이 뒤엉켜 자란 제주만의 숲이에요. 숲 한가운데 먼물깍 습지가 있고, 이 일대 습지는 람사르 습지로 지정돼 있어요. 겨울에는 이름처럼 동백이 피고, 여름에도 숲 안은 서늘해요.',
    info: { time: '1.5~2시간', best: '비 온 다음 날, 한여름 낮', tip: '탐방로가 돌길이라 발목을 잡아주는 신발이 좋아요.' },
    scene: { type: 'forest', pond: true },
    feel: [
      { who: 'nar', text: '숲에 들어서자 공기가 한 톤 낮아진다. 축축하고 서늘한 흙냄새.' },
      { who: 'nar', text: '빽빽한 나무 사이로 햇빛이 조각조각 떨어지고, 발밑엔 이끼 낀 돌들이 엉켜 있다.' },
      { who: 'me',  text: '숲 한가운데 연못이라니… 습지는 소리까지 고요하다.' },
    ] },
  { id: 'gimnyeong', name: '김녕해수욕장', cat: 'sea', lat: 33.5577, lon: 126.7590,
    summary: '검은 용암 위에 하얀 모래, 풍력발전기가 도는 바다.',
    desc: '구좌읍 김녕리의 해변이에요. 검은 현무암 지대 위로 하얀 모래가 쌓여 있어서 색 대비가 강하고, 물이 아주 맑아요. 바람이 좋은 동네라 해안을 따라 하얀 풍력발전기가 돌아가는 풍경이 이국적이에요. 올레 20코스가 이 근처에서 시작돼요.',
    info: { time: '1시간 내외', best: '맑은 날 한낮', tip: '바람이 센 날이 많으니 겉옷을 챙기세요.' },
    scene: { type: 'beach', windmills: true, rocks: true },
    feel: [
      { who: 'nar', text: '검은 현무암 바위 사이로 하얀 모래가 길게 이어진다.' },
      { who: 'nar', text: '멀리 하얀 풍력발전기가 느릿느릿 돌아간다. 바람이 세다는 게 눈으로 보인다.' },
      { who: 'me',  text: '물빛이 함덕이랑 또 달라. 더 맑고, 더 차가워 보여.' },
    ] },
  { id: 'olle20', name: '올레 20코스', cat: 'olle', loop: 2, lat: 33.5580, lon: 126.7530, ny: 8,
    summary: '김녕에서 세화까지, 동쪽 바닷마을을 따라 걷는 길.',
    desc: '김녕서포구에서 출발해 월정리, 행원, 평대를 지나 세화의 해녀박물관까지 이어지는 약 17km의 올레길이에요. 대부분 바다를 끼고 걷는 길이라 풍경이 시원하고, 작은 포구와 바닷마을을 차례로 지나요. 중간에 월정리 카페 거리에서 쉬어 가기 좋아요.',
    info: { time: '전 구간 5~6시간', best: '바람 약한 날', tip: '그늘이 적은 구간이 길어서 모자와 선크림은 필수예요.' },
    scene: { type: 'olle', windmills: true },
    feel: [
      { who: 'nar', text: '바닷길을 따라 리본이 이어진다. 작은 포구를 하나씩 지난다.' },
      { who: 'nar', text: '짠 바람이 얼굴을 때리고, 모자가 날아갈 뻔했다.' },
      { who: 'me',  text: '다리는 뻐근한데 기분은 이상하게 가볍다.' },
    ] },
  { id: 'manjang', name: '만장굴', cat: 'forest', lat: 33.5283, lon: 126.7714,
    summary: '용암이 지나간 길이 그대로 남은 거대한 용암동굴.',
    desc: '거문오름 용암동굴계에 속한 용암동굴로, 유네스코 세계자연유산이에요. 전체 길이는 7km가 넘고 그중 일부 구간만 공개돼요. 동굴 안은 1년 내내 서늘하고, 공개 구간 끝에는 천장에서 흘러내린 용암이 쌓여 생긴 거대한 용암석주가 있어요.',
    info: { time: '1시간 내외', best: '비 오는 날, 한여름', tip: '안은 춥고 바닥이 젖어 있어요. 겉옷과 미끄럽지 않은 신발을 챙기세요.' },
    note: '정비 공사로 탐방이 제한될 수 있어요. 방문 전 확인 필요',
    scene: { type: 'cave' },
    feel: [
      { who: 'nar', text: '동굴 입구에서 차가운 바람이 훅 불어 나온다.' },
      { who: 'nar', text: '조명 아래 울퉁불퉁한 벽은 용암이 흐르며 긁고 지나간 자국이라고 한다.' },
      { who: 'me',  text: '끝에 서 있는 거대한 돌기둥… 땅속에서 용암이 만든 기둥이라니. 섬이 살아 있던 시간이 느껴진다.' },
    ] },
  { id: 'woljeong', name: '월정리해변', cat: 'sea', lat: 33.5563, lon: 126.7958,
    summary: '투명한 바다 앞으로 카페들이 늘어선 해변.',
    desc: '구좌읍 월정리의 해변이에요. 바닥이 훤히 보일 만큼 맑은 물과 하얀 모래로 유명하고, 해안도로를 따라 바다가 보이는 카페와 가게들이 줄지어 있어요. 창가에 앉아 바다를 보며 쉬어 가기 좋은 곳이에요.',
    info: { time: '1~2시간', best: '오후, 해 질 무렵', tip: '주말엔 붐비니 평일 오전이 한적해요.' },
    scene: { type: 'beach', cafes: true, windmills: true },
    feel: [
      { who: 'nar', text: '해변을 따라 알록달록한 카페들이 줄지어 서 있다.' },
      { who: 'nar', text: '물은 바닥이 다 비칠 만큼 투명하고, 파도는 장난치듯 발등까지만 왔다 간다.' },
      { who: 'me',  text: '창가 자리에 앉아 바다만 보고 있어도 하루가 금방 가겠다.' },
    ] },
  { id: 'sehwa', name: '세화해변', cat: 'sea', lat: 33.5250, lon: 126.8600,
    summary: '마을 앞바다처럼 소박하고 조용한 해변.',
    desc: '구좌읍 세화리의 해변이에요. 크고 화려하진 않지만 마을과 바로 붙어 있어서 제주 바닷마을의 일상이 느껴져요. 근처에 제주해녀박물관이 있고, 세화 민속오일장(5일·10일)이 열리는 날에는 장 구경도 함께할 수 있어요.',
    info: { time: '1시간 내외', best: '오일장 날 오전', tip: '해녀박물관과 묶어서 반나절 코스로 좋아요.' },
    scene: { type: 'beach', village: true },
    feel: [
      { who: 'nar', text: '관광지라기보다 마을 앞바다 같은 곳. 낮은 돌담 너머로 집들이 옹기종기 모여 있다.' },
      { who: 'nar', text: '바람에 실려 오는 바다 냄새가 진하다. 방파제 끝에 낚싯대를 드리운 사람이 보인다.' },
      { who: 'me',  text: '조용해서 좋다. 여기서는 시간이 천천히 흐르는 것 같아.' },
    ] },
  { id: 'bijarim', name: '비자림', cat: 'forest', lat: 33.4900, lon: 126.8100,
    summary: '수백 년 된 비자나무 수천 그루가 모인 숲.',
    desc: '구좌읍 평대리에 있는 비자나무 숲으로 천연기념물이에요. 수령 수백 년이 넘는 비자나무 수천 그루가 한곳에 모여 자라고, 그중에는 800년이 넘은 것으로 알려진 나무도 있어요. 붉은 화산송이가 깔린 산책로가 숲 안쪽으로 이어져 걷기 편해요.',
    info: { time: '1~1.5시간', best: '비 오는 날, 이른 아침', tip: '비 오는 날엔 송이길이 더 붉고 숲 향이 진해요.' },
    scene: { type: 'forest', redPath: true },
    feel: [
      { who: 'nar', text: '붉은 화산송이 길이 숲 안쪽으로 길게 이어진다. 밟을 때마다 바스락 소리가 난다.' },
      { who: 'nar', text: '수백 년 묵은 나무들이 서로 가지를 얽고 하늘을 덮었다.' },
      { who: 'me',  text: '숨을 크게 들이쉬니 나무 향이 폐 깊숙이 들어온다. 머리가 맑아지는 기분.' },
    ] },
  { id: 'darangshi', name: '다랑쉬오름', cat: 'oreum', lat: 33.4777, lon: 126.8210,
    summary: '깊은 분화구를 가진 동부의 오름, 오름의 여왕.',
    desc: '구좌읍 세화리에 있는 오름으로, 모양이 아름다워 오름의 여왕이라고 불려요. 정상에는 깔때기처럼 깊게 파인 분화구가 있고, 분화구 둘레를 따라 한 바퀴 걸을 수 있어요. 정상에서는 주변의 수많은 오름과 멀리 성산일출봉, 우도까지 내려다보여요.',
    info: { time: '1~1.5시간', best: '맑고 바람 약한 날', tip: '초반 계단이 가팔라요. 천천히 쉬어 가며 오르세요.' },
    scene: { type: 'oreum', crater: true, big: true },
    feel: [
      { who: 'nar', text: '가파른 계단이 끝없이 이어진다. 허벅지가 터질 것 같다.' },
      { who: 'nar', text: '정상에 오르자 거대한 분화구가 깔때기처럼 입을 벌리고 있다.' },
      { who: 'me',  text: '사방으로 오름들이 봉긋봉긋… 이래서 오름의 여왕이구나. 저 멀리 바다 위로 성산일출봉까지 보여.' },
    ] },
  { id: 'akkeun', name: '아끈다랑쉬오름', cat: 'oreum', lat: 33.4740, lon: 126.8250, nx: 7, ny: 6,
    summary: '다랑쉬 옆 작은 오름, 가을 억새 명소.',
    desc: '다랑쉬오름 바로 옆에 있는 작은 오름이에요. 아끈은 제주어로 버금가는, 작은이라는 뜻이에요. 낮아서 금방 오를 수 있고, 가을이면 분화구 둘레가 은빛 억새로 뒤덮여요. 옆에 우뚝 선 다랑쉬오름을 정면으로 바라볼 수 있는 자리이기도 해요.',
    info: { time: '30분~1시간', best: '10~11월 억새철, 해 질 녘', tip: '다랑쉬오름과 묶어서 한 번에 다녀오기 좋아요.' },
    scene: { type: 'oreum', grass: true },
    feel: [
      { who: 'nar', text: '아담한 오름이라 몇 분 만에 분화구 둘레에 닿았다.' },
      { who: 'nar', text: '은빛 억새가 바람에 일제히 누웠다 일어선다. 파도 소리 같은 사각거림.' },
      { who: 'me',  text: '높지 않은데도 이렇게 시원하다니. 옆에 우뚝 선 다랑쉬오름이 든든해 보인다.' },
    ] },
  { id: 'yongnuni', name: '용눈이오름', cat: 'oreum', lat: 33.4600, lon: 126.8320,
    summary: '부드러운 곡선이 겹겹이 이어지는 오름.',
    desc: '구좌읍 종달리에 있는 오름으로, 나무가 거의 없고 부드러운 능선이 여러 겹으로 겹쳐 있어요. 이 곡선에 반해 오랫동안 이 오름을 찍은 사진가가 있을 만큼 풍경이 아름다워요. 훼손이 심해 몇 년 동안 자연휴식년을 가진 적이 있어요.',
    info: { time: '1시간 내외', best: '이른 아침, 해 질 녘', tip: '정해진 탐방로로만 걸어 주세요.' },
    note: '자연휴식년 등으로 출입이 제한될 수 있어요. 방문 전 확인 필요',
    scene: { type: 'oreum', gentle: true },
    feel: [
      { who: 'nar', text: '부드러운 곡선의 능선이 몇 겹으로 겹쳐 있다. 나무가 거의 없어 하늘이 넓다.' },
      { who: 'nar', text: '바람이 능선을 따라 풀을 쓸고 지나가며 초록 물결을 만든다.' },
      { who: 'me',  text: '사진으로 담고 싶은데, 이 곡선은 눈으로 봐야 제맛이야.' },
    ] },
];

// 지도 위 길: 이어진 곳만 갈 수 있어요
const EDGES = [
  ['base', 'hamdeok'], ['hamdeok', 'seoubong'], ['base', 'olle19'], ['seoubong', 'uofn'], ['seoubong', 'bukchon'],
  ['uofn', 'gimnyeong'], ['uofn', 'dongbaek'], ['gimnyeong', 'olle20'], ['gimnyeong', 'manjang'],
  ['gimnyeong', 'woljeong'], ['woljeong', 'sehwa'], ['sehwa', 'bijarim'], ['bijarim', 'darangshi'],
  ['darangshi', 'akkeun'], ['akkeun', 'yongnuni'],
];

const OWNER = '복진 사장님';
const GANSA = '이용원 간사';

// 대사 형식: { who: 'owner' | 'me' | 'nar' | 'sys', face, bg, text }
// 세계관: 제주 신화 속 악령들이 제주 땅을 더럽히고 있고, 원래 제주를 지키던 신들(무속의 우리 편)도 그 기운에 물들어 악해졌다.
//         이세계에서 넘어온 용사가 악령을 물리치고, 물든 신들을 되찾는다. 제주열방대학은 이세계 용사들을 훈련시키는 곳.
// 몬스터 이름 '슈바르방' = 돌하르방을 닮은 첫 몬스터. 이름을 바꾸려면 아래 MONSTER_NAME만 바꾸면 됩니다.
const MONSTER_NAME = '슈바르방';
// bg: city | crosswalk | headlights | white | black | beach | shop | campus | spot:<id>
// fx: shake(화면 흔들림) | flash(하얗게 번쩍) | buzz(휴대폰 진동) | shadow(바위 뒤 그림자가 물러남) | eat(먹는 효과)
// who: 'msg' = 휴대폰 업무 메시지 알림 (from: 보낸 사람). 화면 위에 알림이 쌓이고, 배경이 바뀌면 사라짐
// show: 'shabu' = 흑돼지 샤브샤브 그림을 띄움 / input: 'name' = 이 대사 뒤에 이름 입력 칸이 뜸
// 대사 속 {이름}은 플레이어가 입력한 이름, {몬스터}는 MONSTER_NAME으로 바뀜
const PROLOGUE = [
  { who: 'nar', bg: 'city', text: '밤 11시 40분. 도시는 아직 잠들지 못했고, 나도 그랬다.' },
  { who: 'nar', text: '가로등 불빛이 젖은 보도 위로 길게 번진다. 그 위를 걷는 내 그림자만 유난히 무겁다.' },
  { who: 'me',  text: '보고서 수정, 또 수정… 내일도 9시까지 출근해야겠지…' },
  { who: 'msg', from: '팀장님', fx: 'buzz', text: '대리님~ 내일 아침 회의 자료 8시까지 공유 부탁드려요~' },
  { who: 'msg', from: '과장님', fx: 'buzz', text: '대리님, 아까 그 엑셀 수식 한 번만 다시 봐 주세요~' },
  { who: 'msg', from: '거래처 실장님', fx: 'buzz', text: '대리님~ 견적서 수정본 오늘 중으로 가능할까요? ^^' },
  { who: 'nar', text: '화면 위로 알림이 쌓여 간다. 읽지 않은 업무 메시지 37개. 휴대폰을 쥔 손이 천천히 내려간다.' },
  { who: 'nar', bg: 'crosswalk', text: '빨간불 앞. 고개를 들자, 건너편 빌딩의 옥외 광고판이 파랗게 빛나고 있다.' },
  { who: 'nar', text: '화면 가득 출렁이는 에메랄드빛 바다. 「혼저옵서예, 제주 바당으로.」' },
  { who: 'me',  text: '바다… 보고 싶다…. 마지막으로 바다를 본 게... 언제였지....' },
  { who: 'nar', text: '광고 속 파도 소리에 이끌리듯, 한 발을 내딛는 순간—' },
  { who: 'sys', bg: 'headlights', fx: 'shake', text: '빠아아아앙—!!' },
  { who: 'nar', text: '눈앞을 가득 채운 8톤 트럭의 헤드라이트.' },
  { who: 'nar', bg: 'white', fx: 'flash', text: '…….' },
  { who: 'nar', bg: 'black', text: '아무 소리도 들리지 않는다. 몸이 아주 가볍다.' },
  { who: 'nar', bg: 'black', text: '……쏴아아.' },
  { who: 'nar', bg: 'beach', text: '……쏴아아. 파도 소리.' },
  { who: 'nar', text: '차가운 물이 발목을 적신다. 눈을 뜨니 하얀 모래와 투명한 바다.' },
  { who: 'me',  text: '여긴… 어디지? 분명 난 퇴근길에...' },
  { who: 'nar', text: '손등에 처음 보는 무늬가 희미하게 빛나고 있다.' },
  { who: 'owner', face: 'surprise', text: '아이고! 거기 누게우꽈? 괜찮수과?!' },
  { who: 'nar', fx: 'shadow', text: '바위 뒤에서 돌하르방을 닮은 검은 그림자가 스르륵 물러난다.' },
  { who: 'owner', face: 'surprise', text: '큰일 날 뻔했수다! 요새 바당가에 {몬스터}이 자꾸 나왕 사람을 공격햄수다. 저것한테 당하민 큰일 나마씸.' },
  { who: 'owner', face: 'basic', text: '일단 혼저 들어옵서. 몸부터 녹여야주!' },
  { who: 'nar', bg: 'shop', text: '얼떨결에 바닷가 앞 작은 가게로 따라 들어간다.' },
  { who: 'owner', face: 'smile', text: '따뜻한 거 한 그릇 먹으민 정신이 들 거우다. 난 이디 제주복진 사장이우다.' },
  { who: 'nar', show: 'shabu', text: '보글보글. 흑돼지가 듬뿍 올라간 샤브샤브 한 냄비가 눈앞에 놓였다.' },
  { who: 'sys', show: 'shabu', fx: 'eat', text: '후루룩…! 🍲 흑돼지 샤브샤브를 먹었다. ❤ 체력이 모두 회복되었다!' },
  { who: 'owner', face: 'smile', text: '정신 좀 돌아왔수과? 그쪽은 이름이 무시거우꽈?' },
  { who: 'me',  input: 'name', text: '아, 네. 저는…' },
  { who: 'me',  text: '{이름}입니다. 근데 대체 여기가 어디죠? 저는 분명 퇴근하고 있었는데…' },
  { who: 'owner', face: 'basic', text: '이디는 제주우다. 신이 만팔천이나 산덴 허는 신비의 섬이주.' },
  { who: 'owner', face: 'surprise', text: '요새 이세계에서 용사들이 이쪽으로 자주 넘어오는디… 그 손등 표식 보난, {이름}도 거기서 넘어온 용사인 거 닮수다.' },
  { who: 'me',  text: '용사요? 제가요…?' },
  { who: 'owner', face: 'basic', text: '경헌디 요새 제주가 큰일이우다. 옛 이야기 속 악령들이 깨어낭 제주 땅을 더럽히고 있수다.' },
  { who: 'owner', face: 'surprise', text: '원래 제주를 지켜주던 신들까지 그 기운에 물들엉 사나워졌덴 허여마씸. 아까 그 {몬스터}고치록.' },
  { who: 'me',  text: '악령이요...? 그냥 신화 아니었어요?' },
  { who: 'owner', face: 'basic', text: '자세한 건 나도 잘 몰라마씸. 저디 제주열방대학이라고, 이세계 용사들 훈련시키는 디가 이수다.' },
  { who: 'owner', face: 'smile', text: '경해도 맨몸으로 보낼 순 없주. 거기 가기 전에, 나가 기본 훈련부터 시켜주쿠다!' },
  { who: 'owner', face: 'smile', text: '제주가 부른 용사님이난, 갈 디영 먹을 거는 나가 매일 알려주쿠다! 우리 제주 좀 살려줍서!' },
];

// 메인 퀘스트: 탐험(give) → 장소 탐험 → 가게로 돌아와 보고(report)
// 1장 앞부분 = 함덕 마을 기본 훈련 3개 → 전직 퀘스트(제주열방대학으로). 훈련을 다 마쳐야 열방대학 길이 열림
const MAIN_QUESTS = [
  { id: 'q-walk', spot: 'hamdeok', title: '[기본 훈련 1] 걷기 훈련: 함덕 바당까지',
    give: [
      { who: 'owner', face: 'smile', bg: 'shop', text: '자, 첫 번째 훈련은 걷기우다! 가게 앞 함덕 바당까지 걸어갔다 옵서.' },
      { who: 'owner', face: 'basic', text: '바당 기운도 받고 옵서. 물빛이 하영 고와마씸!' },
      { who: 'sys', text: '초보자 안내: 지도에서 느낌표(!)가 뜬 곳을 누르고 「가보기」를 누르면 걸어가요.' },
      { who: 'sys', text: '가는 길엔 몹들이 나와요! 화면을 누른 채 끌면 움직이고, ⚔ 버튼으로 사냥해요. 맨 위까지 가면 도착!' },
    ],
    report: [
      { who: 'owner', face: 'smile', bg: 'shop', text: '잘 걸었수다! 함덕 바당 곱지예? 이 맛에 이디 사는 거우다.' },
    ] },
  { id: 'q-climb', spot: 'seoubong', title: '[기본 훈련 2] 체력 훈련: 서우봉 오르기',
    give: [
      { who: 'owner', face: 'basic', text: '두 번째는 체력 훈련! 바당 옆 언덕, 서우봉 꼭대기까지 올라갔다 옵서.' },
      { who: 'owner', face: 'smile', text: '위에서 보민 함덕이 한눈에 다 보여마씸.' },
      { who: 'sys', text: '초보자 안내: 탐험한 곳끼리는 길이 이어지고, 이어진 곳만 갈 수 있어요. 다녀온 곳은 「도감」 탭에 기록돼요.' },
    ],
    report: [
      { who: 'owner', face: 'smile', bg: 'shop', text: '서우봉 올라갔다 왔수과? 다리 안 아프우꽈? 하하, 체력 좋수다!' },
    ] },
  { id: 'q-hunt', spot: 'bukchon', title: '[기본 훈련 3] 사냥 훈련: 북촌 돌하르방공원',
    give: [
      { who: 'owner', face: 'basic', text: '세 번째는 사냥 훈련이우다! 서우봉 너머 북촌 돌담길에 {몬스터}가 자꾸 나왐수다.' },
      { who: 'owner', face: 'surprise', text: '원래 마을 지키던 돌하르방인디, 악령 기운에 물들엉 사나워진 거우다.' },
      { who: 'owner', face: 'smile', text: '부숴불지 말고, 정신 차리게만 해줍서! 그래야 다시 마을을 지켜주주.' },
    ],
    report: [
      { who: 'owner', face: 'surprise', bg: 'shop', text: '{몬스터}를 정신 차리게 했수과?! 진짜 용사님이우다!' },
      { who: 'owner', face: 'basic', text: '물든 신들도 경 하나씩 되찾으민 되는 거우다. 제주가 사람 잘 불렀수다.' },
      { who: 'sys', text: '🎖 함덕 마을 기본 훈련 완료! 칭호 「초보 용사」를 얻었다.' },
    ] },
  { id: 'q-home', spot: 'uofn', reportAt: 'uofn', unlockWorld: true, title: '[전직 퀘스트] 제주열방대학으로',
    give: [
      { who: 'owner', face: 'smile', text: '이제 기본은 다 됐수다. 정식 용사 훈련은 제주열방대학에서 받읍서.' },
      { who: 'owner', face: 'basic', text: '서우봉 넘엉 동쪽으로 가민 이수다. 나가 연락해 둘 테니 걱정 맙서.' },
      { who: 'owner', face: 'smile', text: '앞으로 거기가 {이름} 용사님 집이우다! 경해도 밥 먹으레는 꼭 들릅서예.' },
      { who: 'sys', text: '서우봉에서 제주열방대학으로 가는 길이 열렸다!' },
    ],
    report: [
      { who: 'nar', bg: 'campus', text: '서우봉을 넘어 조금 걸으니, 낮은 건물들이 모여 있는 넓은 캠퍼스가 나왔다.' },
      { who: 'nar', text: '여러 나라 말이 섞여 들린다. 지나가는 사람마다 눈이 마주치면 웃으며 인사한다.' },
      { who: 'gansa', face: 'smile', text: '어서 오세요! 제주복진 사장님께 연락 받았어요. 바다에서 오셨다는 분 맞죠?' },
      { who: 'me', text: '네… 갑자기 신세를 지게 됐네요. 죄송해요.' },
      { who: 'gansa', face: 'smile', text: '죄송하긴요. 저는 운영처에서 일하는 이용원 간사예요. 여기 지내는 동안 필요한 건 저한테 물어보세요.' },
      { who: 'gansa', face: 'basic', text: '사장님 말로는 섬 곳곳에 악령 기운이 퍼졌다면서요? 마을 신들까지 물들었다고….' },
      { who: 'gansa', face: 'basic', text: '그럼 제가 「섬 탐험 의뢰」를 하나씩 드릴게요. 한 번에 다 하려면 지치니까, 하나씩!' },
      { who: 'gansa', face: 'smile', text: '자, 이걸 받으세요. 운영처에서 쓰는 섬 지도예요.' },
      { who: 'sys', fx: 'flash', text: '🗺 「섬 지도」를 얻었다! 이제 지도에서 「◀ 제주 전체」를 누르면 섬 전체를 볼 수 있어요.' },
      { who: 'nar', text: '안내받은 작은 방. 창밖으로 귤빛 노을이 번진다.' },
      { who: 'me', text: '야근도, 보고서도 없는 밤이라니. 오늘은 그냥… 푹 자자.' },
      { who: 'sys', text: '🏠 첫 번째 베이스 「제주열방대학」! 이제부터 의뢰는 운영처의 이용원 간사님이 줘요.' },
    ] },
  { id: 'q-gimnyeong', giver: 'gansa', spots: ['gimnyeong'], title: '[섬 탐험 의뢰 ①] 김녕마을',
    give: [
      { who: 'gansa', face: 'smile', bg: 'campus', text: '잘 잤어요? 얼굴이 어제보다 훨씬 좋아 보여요.' },
      { who: 'gansa', face: 'basic', text: '첫 번째 의뢰는 동쪽 김녕마을이에요. 바다 색이 함덕이랑 또 달라요.' },
      { who: 'gansa', face: 'basic', text: '요즘 김녕 바닷길에 갈매기랑 까마귀가 사나워졌대요. 조심해서 다녀와요.' },
      { who: 'sys', text: '초보자 안내: 섬 지도에서 마을을 누르면 마을 지도로 들어가요. 김녕마을을 눌러 보세요!' },
      { who: 'gansa', face: 'smile', text: '다녀오면 운영처로 와서 이야기해 줘요. 다음 의뢰 준비해 둘게요.' },
    ],
    report: [
      { who: 'gansa', face: 'smile', bg: 'campus', text: '김녕 다녀왔어요? 바다 진짜 맑죠? 바람도 세고요.' },
      { who: 'gansa', face: 'basic', text: '아, 그리고… 김녕 사람들이 요즘 땅속에서 이상한 소리가 난다고 하더라고요. 일단 기억만 해 둬요.' },
    ] },
  { id: 'q-beach', giver: 'gansa', spots: ['woljeong', 'sehwa'], title: '[섬 탐험 의뢰 ②] 월정·세화 해변',
    give: [
      { who: 'gansa', face: 'basic', bg: 'campus', text: '두 번째 의뢰는 월정·세화 해변이에요.' },
      { who: 'gansa', face: 'smile', text: '바다 앞 카페 거리랑 조용한 마을 바다, 둘 다 보고 와요.' },
    ],
    report: [
      { who: 'gansa', face: 'smile', bg: 'campus', text: '월정이랑 세화, 둘 다 다녀왔어요? 어디가 더 좋았어요? …저는 세화요. 조용해서.' },
    ] },
  { id: 'q-oreum', giver: 'gansa', spots: ['bijarim', 'darangshi'], title: '[섬 탐험 의뢰 ③] 구좌 오름군락',
    give: [
      { who: 'gansa', face: 'basic', bg: 'campus', text: '세 번째는 구좌 오름군락이에요. 비자림 숲을 지나서, 오름의 여왕 다랑쉬오름까지!' },
      { who: 'gansa', face: 'smile', text: '다리 튼튼히! 다랑쉬는 계단이 꽤 많고, 요즘은 돌도 굴러떨어진대요.' },
    ],
    report: [
      { who: 'gansa', face: 'surprise', bg: 'campus', text: '다랑쉬 꼭대기까지요?! 대단해요. 저는 중간에 포기했었는데….' },
      { who: 'gansa', face: 'basic', text: '정상에서 뭔가 보였어요? …김녕 쪽 땅에서 검은 기운이 올라왔다고요? 역시 그 소문이….' },
    ] },
  { id: 'q-forest', giver: 'gansa', spots: ['dongbaek'], title: '[섬 탐험 의뢰 ④] 외딴 숲, 동백동산',
    give: [
      { who: 'gansa', face: 'basic', bg: 'campus', text: '이번 의뢰는 조금 특별해요. 마을에서 떨어진 외딴 명소거든요.' },
      { who: 'gansa', face: 'basic', text: '선흘에 동백동산이라는 곶자왈 숲이 있어요. 숲을 지키는 할망들이 김녕 소문을 더 잘 알 거예요.' },
      { who: 'sys', text: '초보자 안내: 외딴 명소는 섬 지도에서 숲·동굴 아이콘을 바로 눌러요.' },
    ],
    report: [
      { who: 'gansa', face: 'basic', bg: 'campus', text: '숲에서 무슨 얘기 들었어요?' },
      { who: 'me', text: '김녕굴에 사는 큰 뱀 이야기요. 옛날엔 마을이 제물을 바쳐야 했다던….' },
      { who: 'gansa', face: 'surprise', text: '김녕사굴 전설! 원래 그 뱀은 굴 속에서 조용히 지내는 신 같은 존재였대요. 그런데 요즘 그 기운이….' },
    ] },
  { id: 'q-boss', giver: 'gansa', spots: ['manjang'], title: '[1장 보스] 김녕굴의 큰 뱀',
    give: [
      { who: 'gansa', face: 'basic', bg: 'campus', text: '김녕 땅속 소리, 다랑쉬에서 본 검은 기운, 숲 할망들 이야기… 전부 김녕굴을 가리켜요.' },
      { who: 'gansa', face: 'basic', text: '만장굴이랑 김녕굴은 땅속에서 이어진 하나의 용암 동굴이에요. 큰 뱀이 악령 기운에 물든 게 틀림없어요.' },
      { who: 'gansa', face: 'smile', text: '{이름} 씨라면 할 수 있어요. 대신 준비 단단히! 장비도 챙기고, 레벨도 올리고요.' },
      { who: 'sys', text: '⚠ 보스 의뢰! 김녕마을에서 만장굴로 가는 길 끝에 큰 뱀이 기다려요. (권장 Lv.6 이상)' },
    ],
    report: [
      { who: 'gansa', face: 'surprise', bg: 'campus', text: '돌아왔어요! 다친 데는 없어요?! 굴 쪽에서 쿵쿵 울리는 소리가 여기까지 들렸어요.' },
      { who: 'me', text: '큰 뱀은 다시 순해져서, 굴 깊은 곳으로 돌아갔어요. 김녕을 지키는 신으로요.' },
      { who: 'gansa', face: 'smile', text: '물든 신을 처음으로 되찾았네요…! 이건 사장님께 꼭 직접 전해 드려요. 엄청 기뻐하실 거예요.' },
    ] },
  { id: 'q-final', giver: 'gansa', spots: ['base'], reportAt: 'base', title: '[1장 마무리] 사장님께 소식 전하기',
    give: [
      { who: 'sys', text: '메인 퀘스트: 제주복진으로 돌아가 사장님께 소식을 전하자!' },
    ],
    report: [
      { who: 'owner', face: 'surprise', bg: 'shop', text: '김녕굴 큰 뱀을?! 진짜로 정신 차리게 했수과?!' },
      { who: 'owner', face: 'smile', text: '아이고, 우리 {이름} 용사님! 바당에서 건져 올릴 때만 해도 이런 날이 올 줄 몰랐수다.' },
      { who: 'owner', face: 'basic', text: '경헌디 악령들은 섬 곳곳에 이수다. 성산 쪽에서도 이상한 소문이 들려마씸.' },
      { who: 'owner', face: 'smile', text: '그래도 매일 아침엔 들릅서. 오늘 어디 가고 뭐 먹을지 나가 골라주쿠다!' },
      { who: 'sys', fx: 'flash', text: '🎉 1장 「표류, 함덕」 클리어! 섬 지도에 2장 「해 뜨는 동쪽」이 보이기 시작했다. (2장은 준비 중)' },
    ] },
];

// 열방대학에 처음 도착했을 때 (안의 시설은 나중에 추가)
const HOME_ARRIVE = [
  { who: 'nar', bg: 'campus', text: '서우봉을 넘어 조금 걸으니, 낮은 건물들이 모여 있는 넓은 캠퍼스가 나왔다.' },
  { who: 'nar', text: '처음 보는 얼굴들이 지나가며 웃는 얼굴로 인사를 건넨다. 여러 나라 말이 섞여 들린다.' },
  { who: 'me',  text: '여기가 제주열방대학… 이세계 용사들을 훈련시키는 곳이라고 했지.' },
  { who: 'nar', text: '안내받은 작은 방. 창밖으로 귤빛 노을이 번진다.' },
  { who: 'me',  text: '야근도, 보고서도 없는 밤이라니. 오늘은 그냥… 푹 자고 싶다.' },
  { who: 'sys', text: '🏠 첫 번째 베이스 「제주열방대학」을 찾았다! (안의 시설은 앞으로 하나씩 열려요)' },
];
const HOME_REVISIT = [
  { who: 'nar', bg: 'campus', text: '익숙해진 캠퍼스. 어디선가 기타 소리와 웃음소리가 들린다.' },
  { who: 'me',  text: '여기 오면 마음이 좀 놓인다. 좀 쉬었다 가자.' },
  { who: 'sys', text: '열방대학 안의 시설은 준비 중이에요.' },
];

const CHAPTER_CLEAR = [
  { who: 'owner', face: 'smile', bg: 'shop', text: '이제 함덕 근처는 다 꿰었수다. 대단하우다!' },
  { who: 'owner', face: 'basic', text: '경헌디 악령들은 섬 곳곳에 이수다. 성산 쪽에서도 이상한 소문이 들려마씸.' },
  { who: 'owner', face: 'smile', text: '그래도 매일 아침엔 들릅서. 오늘 어디 가고 뭐 먹을지 나가 골라주쿠다!' },
  { who: 'sys', text: '1장 「표류, 함덕」 클리어! 동쪽 지역은 계속 자유롭게 탐험할 수 있어요.' },
];

// 사장님 음식 추천용 (특정 가게가 아니라 제주 음식 종류)
// slots: breakfast | lunch | snack | dinner, months: 제철(없으면 연중), warm: 춥거나 비 올 때 가산, cool: 더울 때 가산
const FOODS = [
  { name: '전복죽', slots: ['breakfast'], warm: true, line: '속 편하게 하루를 시작하는 제주 아침이라.' },
  { name: '몸국', slots: ['breakfast', 'lunch'], warm: true, line: '모자반 넣고 푹 끓인 제주 국. 뜨끈하게 몸이 풀려요.' },
  { name: '고사리육개장', slots: ['breakfast', 'lunch'], warm: true, line: '고사리를 듬뿍 넣어 걸쭉하게 끓인 제주식 육개장이에요.' },
  { name: '고기국수', slots: ['lunch', 'dinner'], warm: true, line: '돼지 뼈 육수에 두툼한 고기 한 점. 제주 사람 소울푸드!' },
  { name: '보말칼국수', slots: ['lunch'], warm: true, line: '바다 고둥 보말로 낸 진한 국물이 일품이라.' },
  { name: '갈치조림', slots: ['lunch', 'dinner'], line: '칼칼하게 졸인 은갈치에 밥 한 공기 뚝딱.' },
  { name: '흑돼지 구이', slots: ['dinner'], line: '멜젓에 콕 찍어 먹는 흑돼지, 하루 마무리로 최고!' },
  { name: '방어회', slots: ['dinner'], months: [11, 12, 1, 2], line: '겨울 방어는 기름이 제대로 올랐어요. 지금 아니면 못 먹어!' },
  { name: '고등어회', slots: ['dinner'], months: [9, 10, 11, 12, 1, 2], line: '제주라서 먹을 수 있는 싱싱한 고등어회예요.' },
  { name: '한치물회', slots: ['lunch', 'dinner'], months: [6, 7, 8, 9], cool: true, line: '더운 날엔 시원한 한치물회가 답이라.' },
  { name: '성게미역국', slots: ['breakfast', 'lunch'], months: [4, 5, 6, 7, 8], line: '성게 듬뿍 넣은 미역국, 바다 맛이 그대로예요.' },
  { name: '오메기떡', slots: ['snack'], line: '차조로 빚은 제주 떡. 걷다가 하나씩 집어 먹기 좋아요.' },
  { name: '빙떡', slots: ['snack'], line: '메밀 전병에 무채를 말아 만든 담백한 제주 간식이에요.' },
  { name: '갓 딴 귤', slots: ['snack'], months: [10, 11, 12, 1, 2], line: '지금이 귤이 제일 맛있을 때! 길가 무인판매대도 많아요.' },
];

// 1장 보스(김녕굴 큰 뱀)를 이기고 만장굴에 처음 들어섰을 때
const SNAKE_AFTER = [
  { who: 'nar', bg: 'spot:manjang', text: '큰 뱀의 붉은 눈이 천천히 노란빛으로 돌아왔다. 굴을 채우던 검은 기운이 바람에 씻기듯 흩어진다.' },
  { who: 'nar', text: '뱀은 한참 동안 나를 바라보다가, 고개를 한 번 숙이고 굴 깊은 곳으로 미끄러져 들어갔다.' },
  { who: 'me', text: '…고맙다는 인사였을까. 원래는 이 굴을 지키던 신이었다고 했지.' },
  { who: 'sys', fx: 'flash', text: '🐍 물든 신 「김녕굴 큰 뱀」을 되찾았다!' },
];
