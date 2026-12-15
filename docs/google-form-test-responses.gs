/**
 * 「제주 여행 경험 설문지」 구글폼에 시험용 응답 50개를 제출하는 Apps Script
 *
 * 쓰는 법
 *   1. 구글폼 편집 화면 ⋮ → Apps Script 를 열고 이 코드를 붙여 넣습니다.
 *   2. 위쪽 함수 목록에서 submitTestResponses 를 고르고 ▷ 실행 → 권한 허용.
 *   3. 지우고 싶으면 deleteTestResponses 를 실행합니다.
 *
 * 시험용 데이터입니다. 모든 응답의 10번 답이 "[테스트 #번호 · 여행자 유형]"으로
 * 시작하므로 실제 응답과 구별할 수 있습니다. 실제 설문을 받기 전에 꼭 지워 주세요.
 */

const TEST_TAG = '[테스트';

// 폼 ⋮ → Apps Script 에서 열었다면 비워 두면 됩니다.
// 따로 만든 프로젝트라면 폼 편집 주소의 /d/ 와 /edit 사이 값을 넣으세요.
const FORM_ID = '';

function getForm_() {
  const active = FormApp.getActiveForm();
  if (active) return active;
  if (FORM_ID) return FormApp.openById(FORM_ID);
  throw new Error('폼을 찾지 못했어요. 폼 ⋮ → Apps Script 에서 열거나 FORM_ID 를 넣어 주세요.');
}

// 여행자 유형별 인원 (합계 50)과 문항별 보기 가중치.
// 배열 순서는 폼의 보기 순서와 같습니다. 숫자가 클수록 자주 고릅니다.
//  q1 연령대: 10대, 20대, 30대, 40대, 50대 이상
//  q2 방문 횟수: 1번, 2~3번, 4번 이상
//  q3 불편했던 점: 대중교통, 주차, 긴 이동 시간, 날씨 변화, 식당 고르기, 가 볼 곳 정보, 혼잡과 대기, 비용, 없었다
//  q4 이동 수단: 렌터카, 버스 등, 택시, 투어 버스, 자전거, 도보
//  q5 날씨로 일정 변경: 자주, 가끔, 없다
//  q6 일정 정하는 때: 모두 미리, 큰 틀만, 그날 아침, 즉흥
//  q7 정보 찾는 곳: 포털, SNS, 유튜브, 여행 앱, 지인
//  q8 정보 찾기 어려운 점: 너무 많음, 광고 구별, 최신 여부, 현지인 정보, 거리와 동선, 없음
//  q9 바라는 기능: 날씨 코스, 현지인 식당, 혼잡도, 동선, 방문 기록, 스탬프, 게임처럼, 없다
const PERSONAS = [
  {
    name: '20대 커플', count: 10,
    q1: [0, 9, 2, 0, 0], q2: [5, 4, 1], q3: [1, 2, 2, 3, 4, 2, 5, 4, 1],
    q4: [9, 1, 1, 0, 1, 1], q5: [3, 5, 2], q6: [2, 6, 3, 1], q7: [3, 9, 4, 2, 1],
    q8: [4, 7, 3, 4, 2, 1], q9: [5, 4, 4, 2, 4, 3, 3, 1], other: 0.08,
    notes: ['인스타에서 본 카페에 갔는데 웨이팅이 1시간이었어요.', '비 와서 계획한 해변 일정을 다 날렸어요.', '렌터카 반납 시간 맞추느라 마지막 날이 바빴어요.', '', ''],
  },
  {
    name: '가족 여행(아이 동반)', count: 9,
    q1: [0, 0, 5, 6, 1], q2: [2, 5, 3], q3: [0, 6, 4, 4, 4, 2, 4, 3, 1],
    q4: [10, 0, 1, 1, 0, 0], q5: [3, 5, 2], q6: [6, 4, 1, 0], q7: [7, 3, 3, 4, 3],
    q8: [5, 4, 3, 3, 5, 1], q9: [6, 3, 5, 4, 2, 2, 2, 1], other: 0.05,
    notes: ['아이들이 갈 만한 실내 장소를 찾기 어려웠어요.', '유명한 곳은 주차가 너무 힘들었습니다.', '바람이 세서 아이들과 오름에 못 올라갔어요.', '', ''],
  },
  {
    name: '혼자 여행', count: 9,
    q1: [0, 5, 5, 1, 0], q2: [3, 4, 3], q3: [7, 0, 5, 3, 3, 3, 1, 2, 1],
    q4: [2, 8, 1, 1, 2, 3], q5: [3, 4, 2], q6: [1, 4, 4, 3], q7: [5, 4, 4, 3, 1],
    q8: [3, 4, 4, 6, 4, 1], q9: [5, 4, 2, 4, 4, 3, 3, 1], other: 0.1,
    notes: ['버스 배차 간격이 길어서 하루에 두 곳밖에 못 갔어요.', '혼자 밥 먹기 편한 식당 정보가 부족했어요.', '현지인만 아는 조용한 곳에 가 보고 싶었어요.', '', ''],
  },
  {
    name: '외국인 여행자', count: 7,
    q1: [0, 4, 4, 2, 1], q2: [8, 2, 0], q3: [6, 0, 4, 2, 5, 6, 1, 1, 0],
    q4: [2, 5, 4, 4, 0, 1], q5: [2, 4, 3], q6: [5, 4, 1, 0], q7: [3, 5, 5, 6, 2],
    q8: [3, 2, 4, 5, 4, 0], q9: [4, 5, 2, 4, 2, 3, 3, 0], other: 0.15,
    notes: ['English bus info was hard to find.', 'Many restaurants had Korean-only menus.', 'Weather changed fast and we had no backup plan.', '지도 앱이 한국어라서 길 찾기가 어려웠어요.', ''],
  },
  {
    name: '50대 이상 부부·친구', count: 6,
    q1: [0, 0, 0, 1, 9], q2: [1, 3, 6], q3: [2, 4, 3, 3, 2, 3, 4, 2, 2],
    q4: [5, 1, 2, 5, 0, 1], q5: [2, 5, 3], q6: [5, 4, 1, 0], q7: [6, 1, 3, 1, 6],
    q8: [5, 6, 3, 2, 3, 2], q9: [5, 4, 3, 3, 2, 2, 0, 2], other: 0.05,
    notes: ['오름 입구를 찾기가 어려웠어요.', '사람 많은 관광지 말고 조용한 곳을 알고 싶어요.', '', ''],
  },
  {
    name: '한 달 살기', count: 4,
    q1: [0, 2, 5, 3, 1], q2: [0, 3, 7], q3: [2, 1, 2, 5, 3, 4, 1, 3, 1],
    q4: [6, 3, 0, 0, 2, 3], q5: [7, 3, 0], q6: [0, 2, 6, 3], q7: [3, 4, 3, 2, 5],
    q8: [2, 3, 5, 6, 2, 1], q9: [7, 4, 2, 2, 5, 4, 4, 0], other: 0.1,
    notes: ['날씨 따라 그날 갈 곳을 매일 아침 새로 정했어요.', '갔던 곳을 정리해 두는 게 귀찮았어요.', '휴무일 정보가 맞지 않아 헛걸음했어요.', ''],
  },
  {
    name: '대학생 친구 여행', count: 5,
    q1: [2, 9, 0, 0, 0], q2: [6, 3, 1], q3: [5, 1, 3, 2, 4, 2, 3, 7, 1],
    q4: [5, 5, 2, 0, 2, 2], q5: [2, 5, 3], q6: [1, 5, 4, 3], q7: [2, 9, 6, 2, 3],
    q8: [5, 6, 2, 3, 2, 1], q9: [3, 4, 2, 4, 3, 5, 6, 1], other: 0.08,
    notes: ['택시비가 생각보다 많이 나왔어요.', '숙소에서 먼 곳은 포기했어요.', '', ''],
  },
];

const OTHER_TEXT = {
  3: ['숙소 체크인 시간', '짐 보관', '영어 안내 부족', '반려견 동반 가능한 곳 찾기'],
  4: ['전기 자전거', '지인 차', '오토바이'],
  7: ['블로그 지도 앱', '숙소 사장님 추천', '여행 카페'],
  8: ['외국어 정보 부족', '아이와 갈 곳 정보 부족'],
  9: ['외국어 안내', '반려동물 동반 정보', '짐 보관 장소 안내'],
};

/** 시험 응답 50개를 제출합니다. */
function submitTestResponses() {
  const form = getForm_();
  if (!form.isAcceptingResponses()) throw new Error('폼이 응답을 받지 않는 상태입니다. 응답 탭에서 "응답 받기"를 켜 주세요.');

  const q = questionsByNumber_(form);
  for (const n of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]) {
    if (!q[n]) throw new Error(`${n}번 문항을 찾지 못했어요. 문항 제목이 "${n}. "으로 시작하는지 확인해 주세요.`);
  }

  const rand = seededRandom_(20261215);
  const people = [];
  PERSONAS.forEach((p) => { for (let i = 0; i < p.count; i++) people.push(p); });
  shuffle_(people, rand);

  let done = 0;
  people.forEach((p, idx) => {
    const res = form.createResponse();
    for (const n of [1, 2, 4, 5, 6, 8]) {
      const item = q[n].asMultipleChoiceItem();
      res.withItemResponse(item.createResponse(pickOne_(item, p['q' + n], p.other, n, rand)));
    }
    for (const n of [3, 7, 9]) {
      const item = q[n].asCheckboxItem();
      res.withItemResponse(item.createResponse(pickMany_(item, p['q' + n], p.other, n, rand)));
    }
    const note = p.notes[Math.floor(rand() * p.notes.length)];
    const text = `${TEST_TAG} #${idx + 1} · ${p.name}]` + (note ? ' ' + note : '');
    res.withItemResponse(q[10].asParagraphTextItem().createResponse(text));
    res.submit();
    done++;
    Utilities.sleep(150);
  });
  Logger.log(`시험 응답 ${done}개를 제출했어요. 응답 탭에서 확인하세요.`);
}

/** 10번 답이 "[테스트"로 시작하는 응답만 지웁니다. */
function deleteTestResponses() {
  const form = getForm_();
  const q10 = questionsByNumber_(form)[10];
  let n = 0;
  form.getResponses().forEach((r) => {
    const ir = q10 && r.getResponseForItem(q10);
    if (ir && String(ir.getResponse()).startsWith(TEST_TAG)) { form.deleteResponse(r.getId()); n++; }
  });
  Logger.log(`시험 응답 ${n}개를 지웠어요.`);
}

// ---------- 도움 함수 ----------

function questionsByNumber_(form) {
  const map = {};
  form.getItems().forEach((it) => {
    const m = it.getTitle().match(/^\s*(\d+)\s*[.)]/);
    if (m) map[Number(m[1])] = it;
  });
  return map;
}

function weightedIndex_(weights, rand, exclude) {
  const w = weights.map((v, i) => (exclude && exclude.has(i) ? 0 : v));
  const total = w.reduce((a, b) => a + b, 0);
  if (total <= 0) return -1;
  let r = rand() * total;
  for (let i = 0; i < w.length; i++) { r -= w[i]; if (r < 0) return i; }
  return w.length - 1;
}

function weightsFor_(choices, weights) {
  return weights && weights.length === choices.length ? weights : choices.map(() => 1);
}

function otherText_(n, rand) {
  const list = OTHER_TEXT[n] || ['기타'];
  return list[Math.floor(rand() * list.length)];
}

function pickOne_(item, weights, otherRate, n, rand) {
  const choices = item.getChoices().map((c) => c.getValue());
  if (item.hasOtherOption() && rand() < otherRate) return otherText_(n, rand);
  return choices[weightedIndex_(weightsFor_(choices, weights), rand)];
}

// 1~2개를 고릅니다(최대 2개 제한). 마지막 보기("없다/없었다")는 혼자만 고릅니다.
function pickMany_(item, weights, otherRate, n, rand) {
  const choices = item.getChoices().map((c) => c.getValue());
  const w = weightsFor_(choices, weights);
  const noneIdx = /없/.test(choices[choices.length - 1]) ? choices.length - 1 : -1;
  const first = weightedIndex_(w, rand);
  if (first === noneIdx) return [choices[first]];
  const picked = [choices[first]];
  if (rand() < 0.75) {
    if (item.hasOtherOption() && rand() < otherRate) {
      picked.push(otherText_(n, rand));
    } else {
      const ex = new Set([first]);
      if (noneIdx >= 0) ex.add(noneIdx);
      const second = weightedIndex_(w, rand, ex);
      if (second >= 0) picked.push(choices[second]);
    }
  }
  return picked;
}

function seededRandom_(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle_(arr, rand) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
}
