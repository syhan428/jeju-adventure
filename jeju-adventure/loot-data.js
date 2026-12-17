// 보상·재화 데이터 (설계: docs/보상-재화-설계.md)
// 재화: 🍊 귤(흔함), 🗿 하르방 조각(귀함)

// 몬스터 도감: 별 기준과 별 보상
const DEX_TIERS = [5, 15, 30];
const MOB_DEX = {
  crab:   { desc: '함덕 모래사장을 옆으로 걷는 게. 집게가 은근 아프다.', hat: 'crab' },
  gull:   { desc: '관광객 김밥을 노리는 바다 갈매기. 위에서 휙 내려온다.', hat: 'gull' },
  bee:    { desc: '유채꽃밭을 지키는 벌. 작지만 빠르다.', hat: 'bee' },
  kid:    { desc: '검은 기운에 물든 아기 돌하르방. 원래는 순하다.', hat: 'kid' },
  crow:   { desc: '돌담 위에서 반짝이는 걸 노리는 까마귀.', cape: 'crow' },
  pig:    { desc: '제주 흑돼지 새끼. 화나면 돌진한다!', hat: 'pig' },
  bat:    { desc: '만장굴 천장에 매달려 사는 박쥐. 어둠 속에서 휙 날아든다.', cape: 'cave' },
  shubar: { desc: '악령에 물든 큰 돌하르방. 쓰러뜨리면 순한 하르방으로 돌아온다.', boss: true },
  snake:  { desc: '김녕굴 깊은 곳에 산다는 전설의 큰 뱀. 검은 기운에 물들어 날뛰었다.', boss: true },
};

// 제주 특산물: 몹이 가끔 떨어뜨린다
const SPECIALTIES = [
  { id: 'boma',   name: '보말',       mob: 'crab',   rate: 0.08, col: '#4b5b6e', desc: '바위에 붙어 사는 고둥. 보말죽이 유명하다.',
    owner: '보말이네! 이걸로 보말죽 끓이면 속이 확 풀려마씸.' },
  { id: 'okdom',  name: '옥돔',       mob: 'gull',   rate: 0.06, col: '#e88a7a', desc: '제주를 대표하는 생선. 구이로 먹는다.',
    owner: '옥돔이우꽈?! 갈매기가 물고 가던 걸 뺏어 왔구나. 잘했수다!' },
  { id: 'honey',  name: '유채꿀',     mob: 'bee',    rate: 0.08, col: '#ffcf3a', desc: '봄 유채꽃에서 모은 꿀.',
    owner: '유채꿀 냄새 좋다~ 커피에 한 숟가락 넣어 줄게요.' },
  { id: 'omegi',  name: '오메기떡',   mob: 'kid',    rate: 0.06, col: '#6a8f4a', desc: '차조로 빚은 제주 떡. 팥고물이 듬뿍.',
    owner: '오메기떡! 꼬마르방이 이걸 품고 있었다고? 참 신기하다양.' },
  { id: 'gosari', name: '고사리',     mob: 'crow',   rate: 0.08, col: '#5a7a2a', desc: '4월 한라산 들판에서 꺾는 고사리.',
    owner: '고사리네. 고사리 육개장은 제주 사람 소울푸드우다.' },
  { id: 'pork',   name: '흑돼지',     mob: 'pig',    rate: 0.06, col: '#c0606a', desc: '제주 흑돼지. 두툼하게 구워야 맛있다.',
    owner: '흑돼지?! 오늘 저녁은 근고기다! …아, 도새기한테는 비밀로 해요.' },
  { id: 'hallabong', name: '한라봉',  mob: 'shubar', rate: 1,    col: '#ff8a1e', desc: '꼭지가 볼록한 귤. 슈바르방이 품고 있던 보물.',
    owner: '한라봉! 슈바르방을 이겨서 받은 거라고요? 진짜 용사네, 용사!' },
  { id: 'carrot', name: '구좌 당근', mob: 'bat', rate: 0.08, col: '#ff7a1e', desc: '구좌 검은 흙에서 자란 달큰한 당근.',
    owner: '구좌 당근! 이걸로 당근주스 갈아 줄게요. 눈이 반짝반짝해질 거우다.' },
  { id: 'obunja', name: '오분자기', mob: 'snake', rate: 1, col: '#7a8a6a', desc: '전복을 닮은 작은 조개. 큰 뱀이 굴 속에 모아 두었다.',
    owner: '오분자기?! 큰 뱀이 이걸 지키고 있었다고? 오분자기 뚝배기 끓여야겠다!' },
  { id: 'choco',  name: '감귤 초콜릿', secret: true, col: '#ff9d2e', desc: '숨은 상자에 들어 있던 제주 기념품.',
    owner: '감귤 초콜릿! 어디서 찾았수과? 나 이거 진짜 좋아하는데…' },
];
const SPEC_BY_MOB = Object.fromEntries(SPECIALTIES.filter((s) => s.mob).map((s) => [s.mob, s]));

// 장비: slot hat(모자, 체력), cape(망토, 모양), sword(칼, 공격)
// from: shop(귤) / dex(도감 ★★★) / boss / gacha(뽑기)
const EQUIPS = {
  // 칼
  wood:     { slot: 'sword', name: '나무칼',      atk: 0, col: '#c8a060', from: 'start' },
  basalt:   { slot: 'sword', name: '현무암 칼',   atk: 1, col: '#6d6f82', from: 'shop', price: 60 },
  gyul:     { slot: 'sword', name: '귤빛 칼',     atk: 2, col: '#ff9a1f', from: 'shop', price: 200 },
  harusword:{ slot: 'sword', name: '돌하르방 칼', atk: 1, col: '#a6a8b4', from: 'gacha' },
  serpent:  { slot: 'sword', name: '뱀비늘 칼',   atk: 3, col: '#7ad05a', from: 'boss' },
  // 망토
  red:      { slot: 'cape', name: '빨간 망토',   cape: ['#c8312b', '#e85046', '#951f1b'], from: 'start' },
  sea:      { slot: 'cape', name: '바당 망토',   cape: ['#2f6fbf', '#4f9be6', '#1f4f8f'], from: 'shop', price: 40 },
  oreum:    { slot: 'cape', name: '오름 망토',   cape: ['#3f8a34', '#62b04a', '#2a6424'], from: 'shop', price: 40 },
  yuchae:   { slot: 'cape', name: '유채 망토',   cape: ['#e8b820', '#ffe14a', '#a8820c'], from: 'gacha' },
  sunset:   { slot: 'cape', name: '노을 망토',   cape: ['#e0607a', '#ff9aa8', '#a83a54'], from: 'gacha' },
  crow:     { slot: 'cape', name: '까마귀 망토', cape: ['#2f2f42', '#4a4a66', '#1c1c2a'], from: 'dex' },
  cave:     { slot: 'cape', name: '용암굴 망토', cape: ['#4a3a5a', '#6a5a80', '#2a2036'], from: 'dex' },
  // 모자
  none:     { slot: 'hat', name: '모자 없음',     hp: 0, from: 'start' },
  galot:    { slot: 'hat', name: '갈옷 두건',     hp: 1, from: 'shop', price: 80 },
  crab:     { slot: 'hat', name: '꽃게 모자',     hp: 1, from: 'dex' },
  gull:     { slot: 'hat', name: '갈매기 깃털',   hp: 1, from: 'dex' },
  bee:      { slot: 'hat', name: '꿀벌 더듬이',   hp: 1, from: 'dex' },
  kid:      { slot: 'hat', name: '꼬마르방 모자', hp: 1, from: 'dex' },
  pig:      { slot: 'hat', name: '도새기 귀',     hp: 1, from: 'dex' },
  stonehat: { slot: 'hat', name: '하르방 돌모자', hp: 2, from: 'boss' },
  goggles:  { slot: 'hat', name: '해녀 물안경',   hp: 1, from: 'gacha' },
  gyulhat:  { slot: 'hat', name: '귤 모자',       hp: 1, from: 'gacha' },
};
const GACHA_COST = 3;          // 🗿 3개에 1번
const GACHA_DUP_REFUND = 30;   // 중복이면 🍊 30
const GACHA_POOL = Object.keys(EQUIPS).filter((k) => EQUIPS[k].from === 'gacha');
const START_EQUIP = { sword: 'wood', cape: 'red', hat: 'none' };
const SECRET_REWARD = { shards: 1, tangerine: 10 };
const BOSS_REWARD = { shubar: { shards: 3, equip: 'stonehat' }, snake: { shards: 5, equip: 'serpent' } };
