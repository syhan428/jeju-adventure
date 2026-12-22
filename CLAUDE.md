# CLAUDE.md

이 파일은 Claude Code가 이 프로젝트에서 일할 때 가장 먼저 읽는 안내입니다.

## 프로젝트가 무엇인가
제주 AI 부트캠프의 **개인(1인) 과제** 저장소입니다. 세 가지를 함께 담고 있습니다.

| 이름 | 무엇인가 | 위치 |
|---|---|---|
| **오늘 제주 · Jeju Today** (오름 메이트) | 조건을 고르거나 말하면 오름 코스를 추천하는 여행 도우미 웹앱. 안내 캐릭터는 "고 사장님" | `docs/` |
| **제주 대모험** (제주 어드벤쳐) | 함덕에 떨어진 직장인이 제주를 정복해 가는 세로 화면 16비트 RPG 웹 게임. 안내 캐릭터는 "복진 사장님" | `jeju-adventure/` |
| **제주 침공** | 관광객 악당이 제주를 정복하는 뱀서라이크 게임 (제주 대모험과 별개) | `jeju-survivors/` |

대화창마다 맡은 프로젝트가 다르고, **여러 대화창이 같은 폴더에서 동시에 일할 수 있습니다.**
- 지금 맡은 프로젝트의 파일만 고칩니다. 다른 프로젝트 파일은 사용자가 시킬 때만 건드립니다.
- `CLAUDE.md`, `개발일지.md`, `continue.md`는 함께 쓰는 파일입니다. 고치기 직전에 다시 읽고, 통째로 새로 쓰지 말고 필요한 부분만 고칩니다.
- 안내 캐릭터를 섞지 않습니다: 오늘 제주는 **고 사장님**, 제주 대모험은 **복진 사장님**입니다.

## 먼저 읽을 것
1. `개발일지.md` — 날짜별로 무엇을 만들었고 무엇이 남았는지
2. `continue.md` — 새 대화창에서 이어 갈 때 붙여 넣는 안내

**오늘 제주**를 할 때

3. `docs/콘셉트.md` — 이름, 색, 말투(고 사장님), 피할 것
4. `docs/AI연결구조.md` — 추천과 챗봇이 AI와 이어지는 방식
5. `docs/prompts/system-prompt.md`(추천 결과용), `docs/prompts/chat-system-prompt.md`(오름 도우미 대화창용)
6. `docs/oreums.json` — 오름 24곳 데이터 (모든 답의 유일한 근거)

**제주 대모험**을 할 때 (필요한 것만)

- `docs/상세기획-0-기초.md`, `docs/상세기획-1-게임시스템.md` — 누구를 위한 게임인지, 한 바퀴의 흐름
- `docs/보상-재화-설계.md`, `docs/필드-설계.md` — 도감·재화·장비, 사냥 필드
- `docs/story-data.js`(스토리 보드 `docs/story.html`), `docs/대화스크립트.md` — 이야기와 대사
- `docs/기능명세-사장님-오늘의추천.md`, `docs/AI-참고자료-사장님추천.md`, `docs/AI-적용-후보.md` — 게임 안의 AI 기능

**제주 침공**을 할 때: `jeju-survivors/기획서.md`

## 폴더 안내
- `docs/` — 여행 도우미 화면과 문서. GitHub Pages가 이 저장소를 그대로 공개함
  - 화면: `home.html`, `taste.html`, `result.html`, `chat.html`(오름 도우미), `landing.html`, `slides.html`(발표 슬라이드)
  - 로직: `recommend.js`(점수 규칙), `ai.js`(AI 요청 검사·대체), `config.js`
  - 기획 문서: 기획서, 페르소나, 콘셉트, 스토리, 화면목록 등
- `jeju-adventure/` — 제주 대모험. 빌드 없이 HTML·CSS·JS만 씀 (이 폴더의 `README.md`는 v0.2 때 내용이라 오래됨)
  - `index.html`, `style.css`, `game.js`(화면·퀘스트·저장), `data.js`(장소·대사·퀘스트·음식)
  - `worldmap.js`, `map-data.js`, `jeju-coast.js`(지도), `field.js`, `field-data.js`(사냥 필드), `minigame.js`, `loot-data.js`(특산물·장비), `art.js`(도트 그림)
  - `owner-ai.js`, `config.js`, `prompts/owner-daily.md`(사장님 오늘의 추천)
  - 시안: `map-test.html`, `map-v2.html`, `map-v3.html`, `map-ref.html`
- `jeju-survivors/` — 제주 침공. `game.html`(프로토타입), `map.html`, `moodboard.html`
- `ai-test/` — 내 컴퓨터 AI 시험 서버(`server.ps1`, `wait.ps1`). 하위 에이전트가 AI 역할을 함
- `images/` — 오름 그림 16장, 랜딩 캡처, `demo/`(발표 시연 사진, 사용자가 넣음)
- `audio/` — 음성 비교용 테스트 파일
- `form-filler-extension/` — 구글폼 자동 입력 크롬 확장프로그램 (설문용)
- `.claude/launch.json` — 미리보기 서버 목록 (`survey` 8766 = docs, `repo` 8767 = 저장소 루트, `ai-test` 8770)

## 일할 때 지킬 것

### 작업 방식
- 사용자에게는 **한국어**로 답합니다. 쉬운 말로, 짧게.
- 사용자에게 묻는 질문은 **고를 수 있는 선택지**로 하고, 추천하는 것을 첫 번째에 "(추천)"으로 표시합니다. 질문은 한 번에 1~2개까지만.
- 과제용 프로젝트라서 **대충 빠르게** 하되, 거짓 정보와 보안 문제만은 만들지 않습니다.

### 개발일지 규칙 (꼭 지키기)
- **작업이 하나 끝날 때마다 `개발일지.md`에 내용을 이어서 씁니다.**
  - **맨 아래**에 그날 날짜 구역(`## YYYY-MM-DD (한 줄 제목)`)을 쌓습니다. 이미 오늘 날짜 구역이 있으면 그 안에 항목을 더합니다. 작업 갈래별로 `**오늘 제주**`, `**제주 어드벤쳐**`, `**제주 침공**` 제목 아래에 적습니다.
  - 적을 것: 무엇을 만들거나 고쳤는지, 결정한 것과 이유, 알아 둘 점(남은 문제, 확인하지 못한 것).
  - 지난 날짜의 내용은 고치지 않습니다. 틀린 것이 있으면 새 항목으로 바로잡습니다.
  - 남은 일 목록은 일지가 아니라 `continue.md`의 "남은 일"에 둡니다. 일지를 고칠 때 `continue.md`의 "지금 상태"와 "남은 일"도 같이 갱신합니다.
- 일지만 고친 경우에도 커밋합니다.

### 저장(커밋)과 올리기(푸시)
- 파일을 바꾸면 **내가 한국어 제목을 정해서 커밋하고 바로 푸시**합니다. 사용자에게 묻지 않습니다.
- 커밋 메시지 끝에 `Co-Authored-By: Claude (실제로 쓴 모델 이름) <noreply@anthropic.com>`를 붙입니다.
- 내가 바꾸지 않은 파일(특히 다른 프로젝트 파일, 사용자가 넣은 사진)은 함께 올리지 않습니다. 필요한 파일만 골라서 `git add` 합니다.
- 올리기 전에 비밀 정보 검사를 합니다: `grep -Ec "[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[a-z]{2,}|sk-[A-Za-z0-9]{10,}"` 결과가 0이어야 합니다(메일 형태와 `sk-` 키 형태). 사용자 본인 이메일의 아이디 조각도 검색어에 넣어 검사하되, 그 조각을 이 파일 같은 저장소 파일에 적지 않습니다. 커밋 메시지의 `noreply@anthropic.com`은 예외입니다.

### 공개 저장소 보안 (가장 중요)
- 이 저장소는 **공개(public)** 입니다. https://github.com/syhan428/jeju-adventure
- 올리면 안 되는 것: API 키, 비밀번호, 토큰, 사용자의 이메일·구글 계정·폼 ID, 다른 사람의 개인 정보, 원본 대화 기록(요약만 허용).
- **API 키는 화면 코드(`config.js`, `result.html` 등)에 절대 넣지 않습니다.** 키는 중간 서버의 환경 변수(`ANTHROPIC_API_KEY`)나 `.gitignore`에 든 파일에만 둡니다. 사용자가 키를 채팅에 붙여 넣으면 유출된 것으로 보고 재발급을 안내합니다.
- `docs/config.local.js`는 내 컴퓨터 전용이라 `.gitignore`에 들어 있습니다. 올라가지 않게 지킵니다.
- 비밀번호를 대신 입력하지 않습니다. 가입, 로그인, 결제, 인증 번호는 사용자가 직접 합니다.
- 사용자 동의 없이 프로그램을 설치하지 않습니다. 설치 전에 이름, 공식 출처, 이유를 알립니다.
- 내가 시작한 프로그램(서버, 에이전트)만 끕니다.

### 데이터와 내용
- **오름에 대한 사실은 `docs/oreums.json`에 있는 것만 말합니다.** 없는 정보는 "저장된 정보에는 없어요."
- 이 데이터는 **미검증 초안**입니다(24곳 중 21곳이 `needsCheck`). `checkNotes`에 적힌 확인 필요 내용(예약, 휴무, 입장료 등)은 사실처럼 말하지 않습니다.
- 설문 응답은 AI가 만든 **가상 데이터**입니다. 실제 설문 결과라고 말하지 않습니다.
- AI로 만든 이미지에는 "AI로 만든 이미지"를 표시합니다.
- 말투: 고 사장님 = **짧고 다정한 존댓말**("~해요"). 오름 도우미 대화창과 슬라이드는 존댓말, 추천 이유 글(시스템 지시문)은 친근한 친구형으로 정했습니다. 긴 설명, 반말(추천 이유 제외), 과장 표현은 피합니다.
- 색은 귤 주황 `#F08A24`, 바다 파랑 `#1E6FB8`, 현무암 회색 `#3B3F45`, 돌담 크림 `#FBF6EE`. 주황 버튼의 글자는 흰색이 아니라 짙은 회색.

### 제주 대모험 규칙
- 게임을 재미있게 만드는 일은 **먼저 제안하며 이끕니다.** 자잘한 모양은 알아서 정하고, 보상·재화·성장 같은 시스템만 선택지로 묻습니다.
- 세로 화면, 16비트 도트로 만듭니다. 사장님 눈은 **실눈**, 첫 화면은 일러스트(`img/title.webp`)를 유지합니다.
- 제주열방대학은 잠가 두고, 아직 안 열린 곳은 **???**로 표시합니다.
- 지도는 장소를 한 번 누르면 작은 말풍선, 두 번 누르면 바로 이동입니다.
- 저장 키는 `jejuAdventure.v5`입니다. 저장 모양을 바꾸면 옛 저장도 이어지게 하고, 시험할 때 사용자의 저장을 지우지 않습니다.
- 사장님 추천은 AI가 꺼져 있거나 답이 검사에 걸리면 규칙 추천으로 대신합니다. 공개용 `config.js`는 항상 `mode: 'off'`로 둡니다.
- 실제 인물(가게 사장님, 열방대학 사람들)의 이름과 얼굴은 본인 동의를 확인하지 못했습니다. 그분들에 대한 사실을 지어내지 않습니다.
- 확인은 `repo`(8767)로 `http://localhost:8767/jeju-adventure/index.html`에서 합니다. `127.0.0.1`은 열리지 않습니다.

## 개발 환경 (Windows 11)
- 셸은 PowerShell 5.1과 Git Bash. 한글이 들어간 PowerShell 스크립트(.ps1)는 **UTF-8 BOM**으로 저장해야 깨지지 않습니다.
- 한글 파일은 `perl -pi` 같은 바이트 치환으로 고치지 말고 편집 도구로 고칩니다(깨진 적이 있음).
- 설치된 도구: ffmpeg 9.1, Python 3.12, `edge-tts` (모두 winget, 사용자 폴더). 새 터미널이 아니면 경로가 안 잡힐 수 있음.
  - ffmpeg: `%LOCALAPPDATA%\Microsoft\WinGet\Packages\Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe\ffmpeg-9.1-full_build\bin\`
  - Python: `%LOCALAPPDATA%\Programs\Python\Python312\python.exe`
- 미리보기: `survey`(8766)는 `docs`만 보여 줘서 `../images/…`가 안 보입니다. 그림이 필요한 화면은 `repo`(8767)로 `http://localhost:8767/docs/…`를 엽니다.
- 화면 테스트 URL에는 `?v=숫자`를 붙여 캐시를 피합니다.

## AI 챗봇 시험 방식 (진짜 API 없이)
1. `ai-test` 서버를 켭니다(8770). `docs/config.local.js`에 `chatEndpoint: 'http://localhost:8770/chat'`가 있어야 함.
2. 하위 에이전트를 띄워 `ai-test/wait.ps1`로 요청을 기다리다가, 요청의 `system` 지시문대로 답 파일을 쓰게 합니다.
3. 에이전트는 요청이 오래 없으면 스스로 끝납니다. 끝나면 대화창이 답하지 않으므로 다시 띄웁니다.
4. 공개 사이트(GitHub Pages)에서는 이 방식이 안 되므로 챗봇이 답하지 않습니다.

## 주소
- 저장소: https://github.com/syhan428/jeju-adventure (main)
- 서비스 시작: https://syhan428.github.io/jeju-adventure/docs/home.html
- 랜딩: https://syhan428.github.io/jeju-adventure/docs/landing.html
- 제주 대모험: https://syhan428.github.io/jeju-adventure/jeju-adventure/
- 제주 침공: https://syhan428.github.io/jeju-adventure/jeju-survivors/game.html
