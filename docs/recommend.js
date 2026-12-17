// 오름 추천 점수 규칙 (취향 입력 4개 답 + 선택 사항으로 날씨)
// 점수가 높을수록 더 잘 맞는다. why에는 점수가 붙은 이유를 적는다.
//
// 규칙 요약
//  1. 동행이 맞으면 +3, 안 맞으면 -3
//  2. 걷는 힘보다 어려운 오름은 -8 (사실상 제외), 편한 시간을 넘으면 10분마다 -1
//  3. 시간: 1~2시간이면 짧은 코스 +1·긴 코스 -2, 배편이 필요한 곳은 -6
//          반나절이면 25~60분 코스 +1 (시간을 알차게 쓰기)
//          하루 종일이면 20분마다 +1 (최대 +3)
//  4. 풍경 태그가 맞으면 +4, 겹치는 태그마다 +1 (최대 +6)
//  5. 비 오는 날(선택)에 rainOk가 아니면 -6
//  동점이면 풍경이 더 많이 겹치는 곳, 그다음 짧은 곳 순서
(function (root) {
  const WHO = { '혼자요': '혼자', '둘이요': '커플', '아이랑요': '가족', '친구랑요': '친구' };
  const WALK = { '조금만요': { rank: 1, min: 20 }, '적당히요': { rank: 2, min: 40 }, '잘 걸어요': { rank: 3, min: 90 } };
  const RANK = { 쉬움: 1, 보통: 2, 어려움: 3 };
  const VIEW = {
    '바다 🌊': ['바다 전망', '둘레길', '등대', '절벽'],
    '숲길 🌲': ['숲길', '삼나무', '휴양림', '습지'],
    '억새·들판 🌾': ['억새', '초원', '능선 전망'],
    '일출·노을 🌅': ['일출', '노을']
  };

  function score(o, a, ctx) {
    ctx = ctx || {};
    let s = 0; const why = [];
    // 1. 동행
    if (o.companions.includes(WHO[a.who])) { s += 3; why.push('동행 +3'); } else { s -= 3; why.push('동행 안 맞음 -3'); }
    // 2. 걷는 힘
    const w = WALK[a.walk];
    if (RANK[o.difficulty] > w.rank) { s -= 8; why.push('너무 어려움 -8'); }
    if (o.minutes > w.min) { const p = Math.ceil((o.minutes - w.min) / 10); s -= p; why.push('시간 초과 -' + p); }
    // 3. 가진 시간
    if (a.time === '1~2시간') {
      if (o.extraMinutes) { s -= 6; why.push('배편 등으로 오래 걸림 -6'); }
      else if (o.minutes > 30) { s -= 2; why.push('짧은 일정에 김 -2'); }
      else { s += 1; why.push('짧은 일정에 맞음 +1'); }
    }
    if (a.time === '반나절') {
      if (o.extraMinutes) { s -= 1; why.push('배편 등 이동 -1'); }
      if (o.minutes >= 25 && o.minutes <= 60) { s += 1; why.push('반나절에 알맞음 +1'); }
    }
    if (a.time === '하루 종일') { const p = Math.min(3, Math.floor(o.minutes / 20)); if (p) { s += p; why.push('하루라 긴 코스 +' + p); } }
    // 4. 풍경
    const hit = o.tags.filter((t) => VIEW[a.view].includes(t)).length;
    if (hit) { const p = Math.min(6, 4 + (hit - 1)); s += p; why.push('풍경 +' + p); }
    // 5. 날씨(선택)
    if (ctx.rain && !o.rainOk) { s -= 6; why.push('비 오는 날 비추천 -6'); }
    return { score: s, why, hit };
  }

  function recommend(list, a, ctx, n) {
    return list.map((o) => Object.assign({ o }, score(o, a, ctx)))
      .sort((x, y) => y.score - x.score || y.hit - x.hit || x.o.minutes - y.o.minutes)
      .slice(0, n || 3);
  }

  root.Recommend = { score, recommend, VIEW };
})(typeof window !== 'undefined' ? window : globalThis);
