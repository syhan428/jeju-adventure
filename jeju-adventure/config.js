// 게임의 AI 연결 설정은 이 파일 한 곳에만 둔다. (docs/config.js와 같은 방식)
// 지금은 '연결 안 함'이라 사장님 추천은 규칙(날씨·시간 점수)으로만 나온다.
//
// 주의: 이 저장소는 공개라서 API 키·비밀번호를 여기에 절대 적지 않는다.
//       키는 endpoint 쪽 중간 서버에만 두고, 이 파일에는 서버 주소만 적는다.
//
// 내 컴퓨터에서만 쓸 설정은 jeju-adventure/config.local.js에 따로 적는다. (.gitignore로 올라가지 않음)
//   예) Object.assign(window.AI_CONFIG, { mode: 'endpoint', endpoint: 'http://localhost:8770/recommend', timeoutMs: 105000 });
window.AI_CONFIG = {
  mode: 'off',                 // 'off' = 규칙 추천만 / 'endpoint' = 아래 서버로 AI 추천 요청
  endpoint: '',
  model: '',
  timeoutMs: 12000,            // 이 시간 안에 답이 없으면 규칙 추천으로 대신한다
  ownerPromptPath: 'prompts/owner-daily.md',   // 사장님 추천 고정 지시
  oreumsPath: '../docs/oreums.json',           // 게임 밖 실제 오름 목록 (AI가 고를 수 있는 곳)
};
