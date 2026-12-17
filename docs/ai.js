// AI 추천 연결 모듈. 설정은 config.js, 고정 지시는 prompts/system-prompt.md, 규칙 추천은 recommend.js.
// getRecommendations()는 항상 같은 모양의 결과를 돌려준다: { source: 'ai' | 'rule', note, fallbackReason, items }
// 연결이 꺼져 있거나, 시간이 넘었거나, AI 답이 약속한 형식이 아니면 규칙 추천으로 대신한다.
(function (root) {
  const RANK = { 쉬움: 1, 보통: 2, 어려움: 3 };
  const WALK_RANK = { '조금만요': 1, '적당히요': 2, '잘 걸어요': 3 };
  const FIELDS = ['id', 'name', 'region', 'minutes', 'difficulty', 'companions', 'tags', 'rainOk', 'intro', 'needsCheck'];

  // AI에게 보낼 요청 (입력 형식은 prompts/system-prompt.md와 같다)
  function buildRequest(list, answers, ctx, systemPrompt) {
    const cfg = root.AI_CONFIG;
    return {
      model: cfg.model || undefined,
      system: systemPrompt,
      input: {
        answers,
        weather: { rain: !!(ctx && ctx.rain) },
        oreums: list.map((o) => FIELDS.reduce((m, k) => { if (o[k] !== undefined) m[k] = o[k]; return m; }, {}))
      }
    };
  }

  // AI 답이 약속한 형식인지 검사한다. 통과하면 {ok:true, items, note}, 아니면 {ok:false, reason}
  function validate(res, list, answers, ctx) {
    const byId = new Map(list.map((o) => [o.id, o]));
    if (!res || !Array.isArray(res.recommendations)) return { ok: false, reason: 'recommendations 배열이 없어요' };
    const recs = res.recommendations;
    if (recs.length < 1 || recs.length > 3) return { ok: false, reason: '추천이 1~3곳이 아니에요 (' + recs.length + '곳)' };
    const seen = new Set(), items = [];
    for (const r of recs) {
      const o = r && byId.get(r.id);
      if (!o) return { ok: false, reason: '목록에 없는 id: ' + (r && r.id) };
      if (seen.has(r.id)) return { ok: false, reason: '같은 오름을 두 번 추천했어요: ' + r.id };
      if (typeof r.reason !== 'string' || !r.reason.trim() || typeof r.course !== 'string' || !r.course.trim()) return { ok: false, reason: '이유나 코스 설명이 비어 있어요: ' + r.id };
      if (RANK[o.difficulty] > WALK_RANK[answers.walk]) return { ok: false, reason: '걷는 힘보다 어려운 오름을 골랐어요: ' + o.name };
      if (ctx && ctx.rain && !o.rainOk) return { ok: false, reason: '비 오는 날 비추천 오름을 골랐어요: ' + o.name };
      seen.add(r.id);
      items.push({ id: o.id, name: o.name, reason: r.reason.trim(), course: r.course.trim(), o });
    }
    return { ok: true, items, note: typeof res.note === 'string' ? res.note.trim() : '' };
  }

  // 규칙 추천 결과를 AI 답과 같은 모양으로 바꾼다 (이유·코스 설명은 규칙으로 만든 문장)
  function ruleItems(list, answers, ctx) {
    return root.Recommend.recommend(list, answers, ctx, 3).map((x) => {
      const o = x.o, bits = [];
      if (x.why.some((w) => w.startsWith('동행 +'))) bits.push(answers.who.replace('요', '') + ' 가기 좋고');
      const seen = o.tags.filter((t) => root.Recommend.VIEW[answers.view].includes(t));
      if (seen.length) bits.push('고른 풍경(' + seen.slice(0, 2).join('·') + ')이 있고');
      bits.push('오르는 데 대략 ' + o.minutes + '분이에요.');
      return {
        id: o.id, name: o.name, o,
        reason: bits.join(' '),
        course: (o.region === '중산간' ? '중산간' : o.region + '쪽') + ', ' + o.difficulty + ' 코스예요. ' + o.intro
      };
    });
  }

  async function getRecommendations(list, answers, ctx) {
    const cfg = root.AI_CONFIG || { mode: 'off' };
    const rule = (why) => ({ source: 'rule', note: '', fallbackReason: why, items: ruleItems(list, answers, ctx) });
    if (cfg.mode !== 'endpoint' || !cfg.endpoint) return rule('AI 연결 안 함');
    const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), cfg.timeoutMs || 8000);
    try {
      const sys = await fetch(cfg.systemPromptPath).then((r) => { if (!r.ok) throw new Error('고정 지시 파일을 못 읽었어요'); return r.text(); });
      const resp = await fetch(cfg.endpoint, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: ctl.signal,
        body: JSON.stringify(buildRequest(list, answers, ctx, sys))
      });
      if (!resp.ok) throw new Error('서버 응답 ' + resp.status);
      let body; try { body = await resp.json(); } catch (_) { throw new Error('답이 JSON 형식이 아니에요'); }
      const v = validate(body, list, answers, ctx);
      if (!v.ok) throw new Error('답 형식 문제: ' + v.reason);
      return { source: 'ai', note: v.note, fallbackReason: '', items: v.items };
    } catch (e) {
      return rule(e.name === 'AbortError' ? '시간이 지나도 답이 없어요' : e.message);
    } finally { clearTimeout(timer); }
  }

  root.AIRecommend = { buildRequest, validate, ruleItems, getRecommendations };
})(window);
