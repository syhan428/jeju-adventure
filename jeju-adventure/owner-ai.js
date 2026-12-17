// 사장님 오늘의 추천을 AI에게 받는 모듈. 설정은 config.js, 고정 지시는 prompts/owner-daily.md.
// OWNER_AI.ask(input) → { ok: true, data } 또는 { ok: false, reason }
// 연결이 꺼져 있거나, 시간이 넘었거나, 답이 약속한 형식이 아니면 ok:false → 게임이 규칙 추천으로 대신한다.
const OWNER_AI = (() => {
  'use strict';
  const FACES = ['smile', 'basic', 'surprise'];
  const SLOTS = ['아침', '점심', '간식', '저녁'];
  let oreumsCache = null;

  async function oreums() {
    if (oreumsCache) return oreumsCache;
    try {
      const r = await fetch((window.AI_CONFIG || {}).oreumsPath || '../docs/oreums.json');
      if (!r.ok) throw new Error(r.status);
      const list = await r.json();
      oreumsCache = (Array.isArray(list) ? list : list.oreums || []).map((o) => ({
        id: o.id, name: o.name, region: o.region, minutes: o.minutes, difficulty: o.difficulty,
        tags: o.tags, rainOk: !!o.rainOk, intro: o.intro, needsCheck: !!o.needsCheck,
      }));
    } catch { oreumsCache = []; }
    return oreumsCache;
  }

  const str = (v, max) => typeof v === 'string' && v.trim() && v.trim().length <= max && !/https?:/i.test(v);

  // AI 답 검사. 통과하면 깨끗하게 다듬은 data, 아니면 이유
  function validate(res, input) {
    if (!res || typeof res !== 'object') return { ok: false, reason: '답이 비어 있어요' };
    const wet = input.weather && (input.weather.rain || input.weather.snow);
    if (!Array.isArray(res.lines) || res.lines.length < 1 || res.lines.length > 8) return { ok: false, reason: '대사(lines)가 1~8줄이 아니에요' };
    const lines = [];
    for (const l of res.lines) {
      if (!l || !str(l.text, 160)) return { ok: false, reason: '비어 있거나 너무 긴 대사가 있어요' };
      lines.push({ face: FACES.includes(l.face) ? l.face : 'basic', text: l.text.trim() });
    }
    if (!Array.isArray(res.foods) || res.foods.length < 1 || res.foods.length > 3) return { ok: false, reason: '음식이 1~3개가 아니에요' };
    const foods = [];
    for (const f of res.foods) {
      if (!f || !str(f.name, 20) || !str(f.why, 120)) return { ok: false, reason: '음식 이름이나 이유가 비어 있어요' };
      foods.push({ slot: SLOTS.includes(f.slot) ? f.slot : '추천', name: f.name.trim(), why: f.why.trim() });
    }
    if (!Array.isArray(res.places) || res.places.length < 1 || res.places.length > 3) return { ok: false, reason: '장소가 1~3곳이 아니에요' };
    const game = new Map(input.gameSpots.map((s) => [s.id, s])), real = new Map(input.realOreums.map((o) => [o.id, o]));
    const seen = new Set(), places = [];
    for (const p of res.places) {
      if (!p || !str(p.why, 120)) return { ok: false, reason: '장소 추천 이유가 비어 있어요' };
      const key = p.type + ':' + p.id;
      if (seen.has(key)) return { ok: false, reason: '같은 장소를 두 번 골랐어요: ' + p.id };
      seen.add(key);
      if (p.type === 'game') {
        const s = game.get(p.id);
        if (!s) return { ok: false, reason: '갈 수 없는 게임 장소: ' + p.id };
        if (wet && s.cat === 'oreum') return { ok: false, reason: '비·눈 오는 날 오름을 골랐어요: ' + s.name };
        places.push({ kind: 'game', id: s.id, name: s.name, why: p.why.trim() });
      } else if (p.type === 'oreum') {
        const o = real.get(p.id);
        if (!o) return { ok: false, reason: '목록에 없는 오름: ' + p.id };
        if (wet && !o.rainOk) return { ok: false, reason: '비 오는 날 비추천 오름: ' + o.name };
        places.push({ kind: 'real', id: o.id, name: o.name, why: p.why.trim(), needsCheck: o.needsCheck, minutes: o.minutes, difficulty: o.difficulty });
      } else return { ok: false, reason: '장소 종류(type)가 game/oreum이 아니에요' };
    }
    return { ok: true, data: { lines, foods, places, note: str(res.note, 200) ? res.note.trim() : '' } };
  }

  async function ask(input) {
    const cfg = window.AI_CONFIG || { mode: 'off' };
    if (cfg.mode !== 'endpoint' || !cfg.endpoint) return { ok: false, reason: 'AI 연결 안 함' };
    const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), cfg.timeoutMs || 12000);
    try {
      const system = await fetch(cfg.ownerPromptPath || 'prompts/owner-daily.md').then((r) => { if (!r.ok) throw new Error('고정 지시 파일을 못 읽었어요'); return r.text(); });
      const resp = await fetch(cfg.endpoint, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: ctl.signal,
        body: JSON.stringify({ model: cfg.model || undefined, system, input }),
      });
      if (!resp.ok) throw new Error('서버 응답 ' + resp.status);
      let body; try { body = await resp.json(); } catch { throw new Error('답이 JSON 형식이 아니에요'); }
      return validate(body, input);
    } catch (e) {
      return { ok: false, reason: e.name === 'AbortError' ? '시간이 지나도 답이 없어요' : e.message };
    } finally { clearTimeout(timer); }
  }

  return { ask, validate, oreums };
})();
