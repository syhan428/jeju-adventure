# AI 추천 연결 구조

> 결과 화면에서 AI 추천을 받을 수 있는 자리를 만들어 둔 구조입니다.
> **지금은 '연결 안 함' 상태**라서 규칙 추천(recommend.js)만 보여 줍니다.

## 한눈에 보기

```
 [홈] home.html
   │ 취향 알려 주기
   ▼
 [취향 입력] taste.html        질문 4개 (누구와 / 걷는 힘 / 시간 / 풍경)
   │ 추천 받기  →  result.html?who=…&walk=…&time=…&view=…
   ▼
 [결과 화면] result.html ───────────────────────────────┐ 화면에 3곳 + 이유 + 코스 설명
   │                                                    │ ("🤖 AI가 골랐어요" 또는 "📏 규칙으로 골랐어요")
   │ getRecommendations()                               │
   ▼                                                    │
 [연결 담당] ai.js ◀── 설정 ── config.js  (mode: 'off' | 'endpoint')
   │                                                    │
   │ mode가 'off'이거나 endpoint가 비어 있음 ───────────┤
   │                                                    │
   │ mode가 'endpoint'                                  │
   │   1) prompts/system-prompt.md  (고정 지시) 읽기     │
   │   2) 요청 만들기: 취향 답 + oreums.json            │
   │   3) endpoint 서버로 보내기 ──▶ [중간 서버] ──▶ AI │
   │   4) 받은 답을 검사하기                            │
   ▼                                                    │
  통과  ─▶ AI 추천 ──────────────────────────────────────┤
  실패(연결 안 됨 · 시간 초과 · 형식 틀림 · 규칙 위반)    │
        ─▶ [규칙 추천] recommend.js + oreums.json ───────┘
```

## 파일별 역할

| 파일 | 역할 | 고치는 때 |
|---|---|---|
| `home.html` | 첫 화면. 취향 입력으로 들어가는 버튼 | 첫 화면 문구를 바꿀 때 |
| `taste.html` | 질문 4개를 하나씩 받고 결과 화면으로 보낸다 | 질문·보기를 바꿀 때 |
| `result.html` | 결과 3곳을 보여 주고, AI 추천인지 규칙 추천인지 알려 준다 | 결과 모양을 바꿀 때 |
| `config.js` | **AI 연결 설정 한 곳.** 연결 켜고 끄기, 서버 주소, 기다리는 시간 | AI를 연결할 때 (여기만) |
| `prompts/system-prompt.md` | **AI에게 매번 똑같이 보낼 고정 지시.** 역할, 목록 안에서만 고르기, 말투, 답의 형식 | AI 말투나 규칙을 바꿀 때 |
| `ai.js` | 요청 만들기, 보내기, 받은 답 검사, 실패하면 규칙 추천으로 대신하기 | 요청·답 형식을 바꿀 때 |
| `recommend.js` | 규칙(점수) 추천. AI가 없거나 실패할 때 쓰는 대체 | 점수 규칙을 바꿀 때 |
| `oreums.json` | 오름 24곳 데이터. AI가 고를 수 있는 **유일한 목록** | 오름을 늘리거나 고칠 때 |
| `recommend-test.html` | 서로 다른 취향 5가지로 규칙 추천을 시험하는 페이지 | 점수 규칙을 고친 뒤 |

## AI에게 보내는 요청

`ai.js`가 만들어 `config.js`의 `endpoint`로 POST합니다. (JSON)

```json
{
  "model": "(config.js의 model, 비어 있으면 없음)",
  "system": "(prompts/system-prompt.md 전체 글)",
  "input": {
    "answers": { "who": "혼자요", "walk": "조금만요", "time": "1~2시간", "view": "바다 🌊" },
    "weather": { "rain": false },
    "oreums": [
      { "id": "dodubong", "name": "도두봉", "region": "북", "minutes": 10, "difficulty": "쉬움",
        "companions": ["혼자", "커플", "가족", "친구"], "tags": ["바다 전망", "노을"],
        "rainOk": true, "intro": "…", "needsCheck": true }
    ]
  }
}
```

- `oreums`는 `oreums.json`의 오름 24곳 전부입니다. 확인할 점 설명(`checkNotes`)은 보내지 않고, 확인 필요 여부(`needsCheck`)만 보냅니다.
- 개인 정보는 보내지 않습니다. 취향 답 4개와 비 오는 날 여부만 보냅니다.

## AI에게 받는 답

```json
{
  "recommendations": [
    { "id": "byeoldobong", "reason": "바다 옆 둘레길이 있고 20분이면 올라요.", "course": "사라봉과 이어져요. …" }
  ],
  "note": ""
}
```

- 추천은 1~3곳, 좋은 순서대로입니다. (조건에 맞는 곳이 적으면 3곳보다 적어도 됩니다)
- `id`는 `oreums.json`에 있는 것만, `reason`(추천 이유)과 `course`(코스 설명)는 비어 있으면 안 됩니다.
- `note`는 3곳을 못 채웠을 때 등에만 씁니다. 없으면 빈 글자입니다.

## 받은 답을 검사하는 규칙 (하나라도 어기면 규칙 추천으로 대신)

| 검사 | 이유 |
|---|---|
| JSON이고 `recommendations`가 1~3개 | 형식이 틀리면 화면을 못 그린다 |
| 모든 `id`가 `oreums.json`에 있다 | AI가 없는 오름을 지어내는 것을 막는다 |
| 같은 오름을 두 번 쓰지 않았다 | 3곳이 서로 달라야 한다 |
| `reason`, `course`가 비어 있지 않다 | 이유와 코스 설명이 빠지면 안 된다 |
| 걷는 힘보다 어려운 오름이 아니다 | 안전 |
| 비 오는 날이면 `rainOk`인 오름만 | 안전 |

## 실패했을 때

| 상황 | 결과 화면에 보이는 것 |
|---|---|
| `mode: 'off'` (지금) | 📏 규칙으로 골랐어요 (AI 연결 안 함) |
| 서버가 에러를 준다 | 📏 규칙으로 골랐어요 (서버 응답 404 등) |
| 인터넷이 끊겼다 | 📏 규칙으로 골랐어요 (Failed to fetch) |
| `timeoutMs` 안에 답이 없다 | 📏 규칙으로 골랐어요 (시간이 지나도 답이 없어요) |
| 답이 JSON이 아니거나 규칙을 어겼다 | 📏 규칙으로 골랐어요 (이유 한 줄) |
| 정상 | 🤖 AI가 골랐어요 |

어느 경우에도 화면은 비지 않고, 항상 3곳(또는 맞는 만큼)이 나옵니다.

## AI를 실제로 연결하려면

1. **중간 서버를 하나 만든다.** 이 서버가 `system`과 `input`을 받아 AI를 부르고, AI의 답 JSON을 그대로 돌려준다. API 키는 이 서버에만 둔다.
2. `config.js`에서 `mode: 'endpoint'`, `endpoint: '서버 주소'`로 바꾼다.
3. 끝. 다른 파일은 고치지 않는다.

> **주의:** 이 저장소는 공개입니다. API 키·비밀번호는 `config.js`를 포함한 어떤 파일에도 적지 않습니다.
> 브라우저에서 AI를 바로 부르면 키가 그대로 보이게 되므로, 반드시 중간 서버를 거칩니다.

## 내 컴퓨터 테스트 서버 (하위 에이전트가 AI 역할)

키 없이 AI 추천 화면을 시험하려고 만든 장치입니다. 진짜 AI 대신 Claude Code의 하위 에이전트가 답을 씁니다.

```
 결과 화면 (localhost:8766)
   │ POST (system + 취향 + 오름 목록)
   ▼
 ai-test/server.ps1 (localhost:8770) ─▶ ai-test/queue/<번호>.request.json 파일로 저장
                                          │
   ai-test/wait.ps1 로 기다리던 하위 에이전트가 파일을 읽고
   system 지시대로 oreums 안에서 3곳을 골라 <번호>.response.json 을 씀
                                          │
 ai-test/server.ps1 ◀─ 답 파일이 생기면 읽어서 화면으로 돌려줌 (100초 안에 없으면 504 → 규칙 추천)
```

- 켜는 법: 서버 `ai-test`(포트 8770)를 켜고, 하위 에이전트를 띄우고, `docs/config.local.js`에 `mode: 'endpoint'`와 `endpoint: 'http://localhost:8770/recommend'`를 적는다. (config.local.js는 GitHub에 올라가지 않는다)
- 끄는 법: `config.local.js`에서 `mode: 'off'`로 바꾸거나 파일을 지운다.
- 이 서버는 `localhost:8766` 화면에서 온 요청만 받는다. 다른 웹사이트에서 온 요청은 403으로 막는다.
- 요청·답 임시 파일은 `ai-test/queue/`에 생기며 GitHub에 올라가지 않는다.
- 하위 에이전트가 꺼져 있으면 화면은 시간 초과 뒤 규칙 추천으로 바뀐다.

## 시험한 것 (연결 안 함 상태에서 가짜 서버로)

서버 없음·네트워크 실패·시간 초과·JSON 아님·없는 오름·너무 어려운 오름·이유 비어 있음·같은 오름 두 번·4곳·비 오는 날 비추천 오름은 모두 규칙 추천으로 바뀌었고, 정상 3곳과 정상 1곳(+note)은 AI 추천으로 보였습니다. **실제 AI 서버와는 아직 연결해 보지 않았습니다.**

## 오름 도우미 대화창 (chat.html)

질문에 답만 하는 챗봇이에요. 추천이나 코스는 대신 짜지 않고, 저장된 `oreums.json`에 없는 것은 "저장된 정보에는 없어요."라고 답해요.

```
chat.html ──질문+앞선 대화──▶ ai-test/server.ps1 (POST /chat)
                                 │ 서버가 docs/oreums.json 과 prompts/chat-system-prompt.md 를 붙여서
                                 ▼
                         queue/<id>.request.json ──▶ 하위 에이전트 (wait.ps1 로 기다림)
                                                          │ 지시문대로 답을 씀
chat.html ◀──{"answer": "…"}── server.ps1 ◀── queue/<id>.response.json
```

- 화면은 질문과 앞선 대화(최대 6개)만 보내요. 오름 정보와 지시문은 서버에 저장된 파일에서 붙여요.
- 답을 기다리는 동안 "생각하는 중…"이 보여요. 서버는 100초까지 기다려요.
- 주소는 `docs/config.local.js`(내 컴퓨터 전용)의 `chatEndpoint`에 적어요. 공개 사이트에서는 비어 있어서 "내 컴퓨터 테스트에서만 대답해요"라고 알려 줘요.
- 시험한 것: 오르는 시간·난이도 질문, 분위기 질문, 앞선 대화를 이어 받는 "거기는?", 저장 안 된 내용(주차장·한라산), 코스·추천 요청, 지시 무시 요구, 두 오름 비교.
