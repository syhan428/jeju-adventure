// AI 연결 설정은 이 파일 한 곳에만 둔다.
// 지금은 '연결 안 함'이라 결과 화면은 규칙 추천(recommend.js)만 보여 준다.
//
// 주의: 이 저장소는 공개라서 API 키·비밀번호를 여기에 절대 적지 않는다.
//       키는 endpoint 쪽 서버(중간 서버)에만 두고, 이 파일에는 서버 주소만 적는다.
window.AI_CONFIG = {
  // 'off'      : 연결 안 함 (규칙 추천만)
  // 'endpoint' : 아래 endpoint 서버로 요청을 보내 AI 추천을 받는다
  mode: 'off',

  endpoint: '',            // 예: 'https://내-서버.example/recommend' (mode가 'endpoint'일 때만 씀)
  model: '',               // endpoint 서버가 쓸 모델 이름. 비워 두면 서버 기본값
  timeoutMs: 8000,         // 이 시간 안에 답이 없으면 규칙 추천으로 대신한다

  systemPromptPath: 'prompts/system-prompt.md', // 매번 똑같이 보낼 고정 지시
  oreumsPath: 'oreums.json'                     // AI가 고를 수 있는 오름 목록
};
