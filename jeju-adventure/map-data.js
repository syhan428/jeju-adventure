// 지도 테스트용 데이터: 챕터 구역, 목적지, 길, 마을
// 1장 목적지는 data.js의 SPOTS를 그대로 쓰고, 2장~최종장 목적지는 임시(좌표는 대략)

// 구역은 한라산 정상 기준 방위각(북=0°, 시계방향)으로 나눔
const SUMMIT = { lat: 33.3617, lon: 126.5326 };
const CHAPTERS = [
  { id: 1, name: '1장', title: '표류, 함덕', area: '함덕 · 구좌', from: 15, to: 71.5, label: [126.775, 33.505] },
  { id: 2, name: '2장', title: '해 뜨는 동쪽', area: '성산 · 표선 · 남원', from: 71.5, to: 140, label: [126.80, 33.37] },
  { id: 3, name: '3장', title: '폭포의 남쪽', area: '서귀포 · 중문 · 대정', from: 140, to: 262, label: [126.43, 33.275] },
  { id: 4, name: '4장', title: '노을의 서쪽', area: '한림 · 애월 · 제주시', from: 262, to: 375, label: [126.36, 33.44] },
  { id: 5, name: '최종장', title: '한라산', area: '한라산', core: true, label: [126.5326, 33.385] },
];

const MORE_SPOTS = [
  // 2장
  { id: 'gwangchigi', ch: 2, name: '광치기해변', cat: 'sea', lat: 33.4510, lon: 126.9200 },
  { id: 'seongsan', ch: 2, name: '성산일출봉', cat: 'oreum', lat: 33.4586, lon: 126.9425 },
  { id: 'seopji', ch: 2, name: '섭지코지', cat: 'olle', lat: 33.4240, lon: 126.9300 },
  { id: 'pyoseon', ch: 2, name: '표선해수욕장', cat: 'sea', lat: 33.3265, lon: 126.8380 },
  { id: 'ttarabi', ch: 2, name: '따라비오름', cat: 'oreum', lat: 33.3940, lon: 126.7830 },
  { id: 'keuneong', ch: 2, name: '큰엉 해안', cat: 'olle', lat: 33.2790, lon: 126.7280 },
  // 3장
  { id: 'soesokkak', ch: 3, name: '쇠소깍', cat: 'sea', lat: 33.2520, lon: 126.6230 },
  { id: 'jeongbang', ch: 3, name: '정방폭포', cat: 'forest', lat: 33.2448, lon: 126.5717 },
  { id: 'cheonjiyeon', ch: 3, name: '천지연폭포', cat: 'forest', lat: 33.2470, lon: 126.5545 },
  { id: 'jusang', ch: 3, name: '중문 주상절리', cat: 'sea', lat: 33.2378, lon: 126.4250 },
  { id: 'sanbang', ch: 3, name: '산방산', cat: 'oreum', lat: 33.2390, lon: 126.3110 },
  { id: 'songak', ch: 3, name: '송악산', cat: 'olle', lat: 33.2000, lon: 126.2900 },
  // 4장
  { id: 'hyeopjae', ch: 4, name: '협재해수욕장', cat: 'sea', lat: 33.3940, lon: 126.2398 },
  { id: 'saebyeol', ch: 4, name: '새별오름', cat: 'oreum', lat: 33.3660, lon: 126.3570 },
  { id: 'gwakji', ch: 4, name: '곽지해수욕장', cat: 'sea', lat: 33.4505, lon: 126.3050 },
  { id: 'handam', ch: 4, name: '한담 해안산책로', cat: 'olle', lat: 33.4620, lon: 126.3110 },
  { id: 'iho', ch: 4, name: '이호테우해변', cat: 'sea', lat: 33.4980, lon: 126.4530 },
  { id: 'yongduam', ch: 4, name: '용두암', cat: 'olle', lat: 33.5160, lon: 126.5120 },
  { id: 'sarabong', ch: 4, name: '사라봉', cat: 'oreum', lat: 33.5170, lon: 126.5450 },
  // 최종장
  { id: 'witse', ch: 5, name: '윗세오름', cat: 'oreum', lat: 33.3610, lon: 126.5060 },
  { id: 'hallasan', ch: 5, name: '한라산 백록담', cat: 'boss', lat: 33.3617, lon: 126.5326 },
];

// 목적지끼리만 잇는 길 (1장은 data.js EDGES)
const MORE_EDGES = [
  ['yongnuni', 'gwangchigi'], ['gwangchigi', 'seongsan'], ['gwangchigi', 'seopji'], ['seopji', 'pyoseon'],
  ['pyoseon', 'ttarabi'], ['pyoseon', 'keuneong'],
  ['keuneong', 'soesokkak'], ['soesokkak', 'jeongbang'], ['jeongbang', 'cheonjiyeon'], ['cheonjiyeon', 'jusang'],
  ['jusang', 'sanbang'], ['sanbang', 'songak'],
  ['sanbang', 'hyeopjae'], ['hyeopjae', 'gwakji'], ['gwakji', 'handam'], ['handam', 'saebyeol'], ['handam', 'iho'],
  ['iho', 'yongduam'], ['yongduam', 'sarabong'], ['sarabong', 'olle19'],
  ['saebyeol', 'witse'], ['witse', 'hallasan'], ['sarabong', 'hallasan'],
];

// 섬 전체 지도에 보이는 마을(지역). 누르면 그 부근 상세 지도로 들어감
const VILLAGES = [
  { id: 'v-hamdeok', ch: 1, name: '함덕마을', icon: 'village', at: [126.668, 33.541], spots: ['hamdeok', 'seoubong', 'olle19', 'dongbaek'], base: true },
  { id: 'v-gimnyeong', ch: 1, name: '김녕마을', icon: 'village', at: [126.758, 33.551], spots: ['gimnyeong', 'olle20', 'manjang'] },
  { id: 'v-woljeong', ch: 1, name: '월정·세화 해변', icon: 'beach', at: [126.826, 33.543], spots: ['woljeong', 'sehwa'] },
  { id: 'v-gujwa', ch: 1, name: '구좌 오름군락', icon: 'oreum', at: [126.823, 33.477], spots: ['bijarim', 'darangshi', 'akkeun', 'yongnuni'] },
  { id: 'v-seongsan', ch: 2, name: '성산마을', icon: 'oreum', at: [126.930, 33.448], spots: ['gwangchigi', 'seongsan', 'seopji'] },
  { id: 'v-pyoseon', ch: 2, name: '표선마을', icon: 'beach', at: [126.82, 33.345], spots: ['pyoseon', 'ttarabi'] },
  { id: 'v-namwon', ch: 2, name: '남원 큰엉', icon: 'village', at: [126.728, 33.282], spots: ['keuneong'] },
  { id: 'v-seogwipo', ch: 3, name: '서귀포', icon: 'village', at: [126.585, 33.249], spots: ['soesokkak', 'jeongbang', 'cheonjiyeon'] },
  { id: 'v-jungmun', ch: 3, name: '중문', icon: 'beach', at: [126.425, 33.240], spots: ['jusang'] },
  { id: 'v-daejeong', ch: 3, name: '대정·안덕', icon: 'oreum', at: [126.300, 33.222], spots: ['sanbang', 'songak'] },
  { id: 'v-hallim', ch: 4, name: '한림', icon: 'beach', at: [126.240, 33.394], spots: ['hyeopjae'] },
  { id: 'v-aewol', ch: 4, name: '애월', icon: 'village', at: [126.320, 33.440], spots: ['gwakji', 'handam', 'saebyeol'] },
  { id: 'v-jejusi', ch: 4, name: '제주시', icon: 'village', at: [126.505, 33.510], spots: ['iho', 'yongduam', 'sarabong'] },
  { id: 'v-halla', ch: 5, name: '한라산', icon: 'mountain', at: [126.5326, 33.3617], spots: ['witse', 'hallasan'] },
];
// 섬 전체 지도의 마을 사이 길
const VILLAGE_EDGES = [
  ['v-hamdeok', 'v-gimnyeong'], ['v-gimnyeong', 'v-woljeong'], ['v-gimnyeong', 'v-gujwa'], ['v-woljeong', 'v-gujwa'],
  ['v-gujwa', 'v-seongsan'], ['v-seongsan', 'v-pyoseon'], ['v-pyoseon', 'v-namwon'], ['v-namwon', 'v-seogwipo'],
  ['v-seogwipo', 'v-jungmun'], ['v-jungmun', 'v-daejeong'], ['v-daejeong', 'v-hallim'], ['v-hallim', 'v-aewol'],
  ['v-aewol', 'v-jejusi'], ['v-jejusi', 'v-hamdeok'], ['v-aewol', 'v-halla'], ['v-jejusi', 'v-halla'],
];
// 곶자왈·큰 숲 [경도, 위도, 반지름 km]
const FORESTS_GEO = [
  [126.712, 33.515, 1.4], [126.66, 33.43, 2.2], [126.808, 33.490, 0.9], [126.25, 33.30, 2.0], [126.27, 33.335, 1.2],
  [126.77, 33.528, 0.6], [126.58, 33.258, 0.5],
];
// 배가 떠 있는 항구 근처 [경도, 위도]
const HARBORS = [[126.66, 33.556], [126.95, 33.474], [126.56, 33.233], [126.25, 33.205], [126.24, 33.418], [126.53, 33.528], [126.79, 33.567]];

// 마을 [경도, 위도, 집 수]
const TOWNS = [
  [126.52, 33.500, 46], [126.48, 33.486, 16], [126.43, 33.490, 8], [126.33, 33.463, 8], [126.27, 33.410, 10],
  [126.18, 33.300, 6], [126.25, 33.218, 10], [126.33, 33.240, 5], [126.41, 33.252, 9], [126.56, 33.252, 28],
  [126.66, 33.272, 6], [126.72, 33.282, 7], [126.83, 33.328, 8], [126.91, 33.462, 9], [126.86, 33.522, 7],
  [126.795, 33.553, 5], [126.757, 33.553, 7], [126.665, 33.540, 10], [126.635, 33.538, 7], [126.955, 33.505, 3],
];
const TURBINES_GEO = [[126.744, 33.557], [126.770, 33.5565], [126.800, 33.5535], [126.815, 33.549]];
const AIRPORT = { lon: 126.493, lat: 33.5105 };
