// AI 연결 설정은 이 파일 한 곳에만 둔다.
// 지금은 '연결 안 함'이라 결과 화면은 규칙 추천(recommend.js)만 보여 준다.
//
// 주의: 이 저장소는 공개라서 API 키·비밀번호를 여기에 절대 적지 않는다.
//       키는 endpoint 쪽 서버(중간 서버)에만 두고, 이 파일에는 서버 주소만 적는다.
//
// 내 컴퓨터에서만 쓸 설정(서버 주소 등)은 docs/config.local.js에 따로 적는다.
//   예) Object.assign(window.AI_CONFIG, { mode: 'endpoint', endpoint: 'http://localhost:3000/recommend' });
//   config.local.js는 .gitignore에 들어 있어서 GitHub에 올라가지 않는다.
//   이 config.js는 항상 '연결 안 함'으로 두어서, 웹(GitHub Pages)에서는 규칙 추천만 나온다.
window.AI_CONFIG = {
  // 'off'      : 연결 안 함 (규칙 추천만)
  // 'endpoint' : 아래 endpoint 서버로 요청을 보내 AI 추천을 받는다
  mode: 'off',

  endpoint: '',            // 예: 'https://내-서버.example/recommend' (mode가 'endpoint'일 때만 씀)
  model: '',               // endpoint 서버가 쓸 모델 이름. 비워 두면 서버 기본값
  timeoutMs: 8000,         // 이 시간 안에 답이 없으면 규칙 추천으로 대신한다

  chatEndpoint: '',        // 오름 도우미 대화창(chat.html)이 질문을 보낼 서버 주소. 비워 두면 대화창은 내 컴퓨터 테스트에서만 답해요
  chatTimeoutMs: 105000,   // 대화 답을 기다리는 시간

  systemPromptPath: 'prompts/system-prompt.md', // 매번 똑같이 보낼 고정 지시
  oreumsPath: 'oreums.json'                     // AI가 고를 수 있는 오름 목록
};
