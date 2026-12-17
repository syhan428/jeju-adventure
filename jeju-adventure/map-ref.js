// 제주 도면 시안: 이미지 AI에 넘길 기준 그림(실루엣·외곽선·구역도·배치도)과 프롬프트를 만든다.
// 데이터: jeju-coast.js(실제 해안선), map-data.js(장 구역·마을·숲·항구), data.js(1장 장소)
(() => {
  'use strict';
  const $ = (s) => document.querySelector(s);
  const SIZES = { '3:2': [2048, 1365], '1:1': [2048, 2048], '9:16': [1152, 2048], '16:9': [2048, 1152] };
  const COS = Math.cos((33.37 * Math.PI) / 180);
  const REG = { 1: '#86c850', 2: '#da944c', 3: '#42a468', 4: '#e4c262', 5: '#9a8f86' };
  const REG_EN = { 1: 'Ch.1 Hamdeok·Gujwa (NE)', 2: 'Ch.2 Seongsan·Pyoseon·Namwon (E/SE)', 3: 'Ch.3 Seogwipo·Jungmun·Daejeong (S/SW)', 4: 'Ch.4 Hallim·Aewol·Jeju City (W/N)', 5: 'Final: Hallasan (center)' };
  const EN = {
    'v-hamdeok': 'Hamdeok', 'v-gimnyeong': 'Gimnyeong', 'v-woljeong': 'Woljeong·Sehwa', 'v-gujwa': 'Gujwa Oreums',
    'v-seongsan': 'Seongsan', 'v-pyoseon': 'Pyoseon', 'v-namwon': 'Namwon', 'v-seogwipo': 'Seogwipo', 'v-jungmun': 'Jungmun',
    'v-daejeong': 'Daejeong', 'v-hallim': 'Hallim', 'v-aewol': 'Aewol', 'v-jejusi': 'Jeju City', 'v-halla': 'Hallasan',
  };
  // 눈에 띄는 지형 (지도 위 그림 위치)
  const LANDMARKS = [
    { k: 'A', ko: '한라산 정상·백록담', en: 'Hallasan summit (crater lake)', lon: SUMMIT.lon, lat: SUMMIT.lat, shape: 'mountain' },
    { k: 'B', ko: '성산일출봉', en: 'Seongsan Ilchulbong (tuff cone on the east tip)', lon: 126.9425, lat: 33.4586, shape: 'crown' },
    { k: 'C', ko: '산방산', en: 'Sanbangsan (bell-shaped dome, SW)', lon: 126.311, lat: 33.239, shape: 'dome' },
    { k: 'D', ko: '우도', en: 'Udo island (NE)', lon: 126.952, lat: 33.505, shape: 'isle' },
    { k: 'E', ko: '제주공항', en: 'Jeju airport (north)', lon: AIRPORT.lon, lat: AIRPORT.lat, shape: 'plane' },
    { k: 'F', ko: '김녕 풍력발전기', en: 'Wind turbines on the NE coast', lon: 126.785, lat: 33.556, shape: 'turbine' },
  ];

  // ---------- 좌표 맞추기 ----------
  let rings = JEJU_COAST;
  const bboxOf = (rs) => {
    let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity;
    rs.forEach((r) => r.forEach(([x, y]) => { a = Math.min(a, x); c = Math.max(c, x); b = Math.min(b, y); d = Math.max(d, y); }));
    return { minLon: a, maxLon: c, minLat: b, maxLat: d };
  };
  const ringArea = (r) => { let s = 0; for (let i = 0; i < r.length; i++) { const [x1, y1] = r[i], [x2, y2] = r[(i + 1) % r.length]; s += x1 * y2 - x2 * y1; } return Math.abs(s / 2); };
  const MAIN = JEJU_COAST.reduce((m, r) => (ringArea(r) > ringArea(m) ? r : m));

  function makeProj(W, H, withIslets) {
    const bb = bboxOf(withIslets ? JEJU_COAST : [MAIN]);
    const pad = Math.min(W, H) * 0.08;
    const gw = (bb.maxLon - bb.minLon) * COS, gh = bb.maxLat - bb.minLat;
    const k = Math.min((W - pad * 2) / gw, (H - pad * 2) / gh);
    const ox = (W - gw * k) / 2, oy = (H - gh * k) / 2;
    const p = (lon, lat) => [ox + (lon - bb.minLon) * COS * k, oy + (bb.maxLat - lat) * k];
    p.k = k; // 1도(위도)당 픽셀
    p.km = k / 110.57; // 1km당 픽셀
    return p;
  }

  function coastPath(ctx, P) {
    ctx.beginPath();
    rings.forEach((r) => r.forEach(([lon, lat], i) => { const [x, y] = P(lon, lat); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }));
    ctx.closePath();
  }

  // 한라산 정상 기준 방위각 구역 (북=0°, 시계방향)
  function wedge(ctx, P, from, to) {
    const [sx, sy] = P(SUMMIT.lon, SUMMIT.lat), R = P.k * 2;
    ctx.beginPath(); ctx.moveTo(sx, sy);
    for (let a = from; a <= to + 0.01; a += 1) { const r = (a * Math.PI) / 180; ctx.lineTo(sx + Math.sin(r) * R, sy - Math.cos(r) * R); }
    ctx.closePath();
  }
  function hallaCore(ctx, P) {
    const [sx, sy] = P(SUMMIT.lon, SUMMIT.lat);
    ctx.beginPath(); ctx.ellipse(sx, sy + P.km * 0.6, P.km * 10, P.km * 6.5, 0, 0, Math.PI * 2);
  }

  // ---------- 그리기 도구 ----------
  function marker(ctx, x, y, label, r, fill = '#fff', stroke = '#222', color = '#222') {
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = fill; ctx.fill();
    ctx.lineWidth = Math.max(2, r * 0.16); ctx.strokeStyle = stroke; ctx.stroke();
    ctx.fillStyle = color; ctx.font = `700 ${Math.round(r * 1.05)}px system-ui, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(label, x, y + r * 0.05);
  }
  function tag(ctx, x, y, text, size, dy) {
    if (!text) return;
    ctx.font = `600 ${size}px system-ui, 'Malgun Gothic', sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = size * 0.28; ctx.strokeStyle = 'rgba(255,255,255,.95)'; ctx.lineJoin = 'round';
    ctx.strokeText(text, x, y + dy); ctx.fillStyle = '#222'; ctx.fillText(text, x, y + dy);
  }
  function shape(ctx, kind, x, y, s) {
    ctx.save(); ctx.translate(x, y); ctx.lineWidth = Math.max(2, s * 0.08); ctx.strokeStyle = '#333'; ctx.lineJoin = 'round';
    ctx.beginPath();
    if (kind === 'mountain') { ctx.moveTo(-s, s * 0.5); ctx.lineTo(-s * 0.2, -s * 0.6); ctx.lineTo(0, -s * 0.45); ctx.lineTo(s * 0.2, -s * 0.6); ctx.lineTo(s, s * 0.5); ctx.closePath(); ctx.fillStyle = '#c9c2b8'; ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.ellipse(0, -s * 0.5, s * 0.18, s * 0.07, 0, 0, Math.PI * 2); ctx.fillStyle = '#7fb6d9'; ctx.fill(); }
    else if (kind === 'crown') { ctx.moveTo(-s * 0.8, s * 0.4); ctx.lineTo(-s * 0.6, -s * 0.3); ctx.lineTo(-s * 0.3, -s * 0.1); ctx.lineTo(0, -s * 0.4); ctx.lineTo(s * 0.3, -s * 0.1); ctx.lineTo(s * 0.6, -s * 0.3); ctx.lineTo(s * 0.8, s * 0.4); ctx.closePath(); ctx.fillStyle = '#b8a27a'; ctx.fill(); ctx.stroke(); }
    else if (kind === 'dome') { ctx.moveTo(-s * 0.7, s * 0.4); ctx.bezierCurveTo(-s * 0.7, -s * 0.7, s * 0.7, -s * 0.7, s * 0.7, s * 0.4); ctx.closePath(); ctx.fillStyle = '#a89a86'; ctx.fill(); ctx.stroke(); }
    else if (kind === 'plane') { ctx.moveTo(0, -s * 0.6); ctx.lineTo(s * 0.12, -s * 0.1); ctx.lineTo(s * 0.6, s * 0.1); ctx.lineTo(s * 0.12, s * 0.1); ctx.lineTo(s * 0.1, s * 0.45); ctx.lineTo(s * 0.25, s * 0.6); ctx.lineTo(-s * 0.25, s * 0.6); ctx.lineTo(-s * 0.1, s * 0.45); ctx.lineTo(-s * 0.12, s * 0.1); ctx.lineTo(-s * 0.6, s * 0.1); ctx.lineTo(-s * 0.12, -s * 0.1); ctx.closePath(); ctx.fillStyle = '#ddd'; ctx.fill(); ctx.stroke(); }
    else if (kind === 'turbine') { ctx.moveTo(0, s * 0.6); ctx.lineTo(0, -s * 0.2); ctx.stroke(); for (let i = 0; i < 3; i++) { const a = (i * 2 * Math.PI) / 3 - Math.PI / 2; ctx.beginPath(); ctx.moveTo(0, -s * 0.2); ctx.lineTo(Math.cos(a) * s * 0.5, -s * 0.2 + Math.sin(a) * s * 0.5); ctx.stroke(); } }
    ctx.restore();
  }

  // ---------- 시트 ----------
  const SHEETS = [
    { id: 'silhouette', no: '①', title: '실루엣', desc: '검은 섬 / 흰 바탕. 해안선 모양만 지키게 할 때 (마스크·ControlNet 용).', draw: drawSilhouette },
    { id: 'outline', no: '②', title: '외곽선', desc: '선만 있는 도면. "이 선 안에 그려 줘" 용. 위에 직접 덧그리기 좋음.', draw: drawOutline },
    { id: 'regions', no: '③', title: '구역도', desc: '장(챕터)마다 다른 지형 색 + 가운데 한라산. 색 배치를 맡길 때.', draw: drawRegions },
    { id: 'layout', no: '④', title: '배치도', desc: '구역 + 마을 번호(1~14) + 큰 지형(A~F) + 마을 사이 길. 무엇이 어디 있는지 알려 줄 때.', draw: drawLayout },
  ];

  function opts() {
    return { size: SIZES[$('#ratio').value], text: $('#text').value, islets: $('#islets').checked };
  }

  function drawSilhouette(ctx, W, H, P) {
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H);
    coastPath(ctx, P); ctx.fillStyle = '#000'; ctx.fill('evenodd');
  }
  function drawOutline(ctx, W, H, P) {
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H);
    coastPath(ctx, P); ctx.lineWidth = Math.max(3, W / 500); ctx.strokeStyle = '#111'; ctx.lineJoin = 'round'; ctx.stroke();
  }
  function seaBg(ctx, W, H) {
    ctx.fillStyle = '#bfe0ee'; ctx.fillRect(0, 0, W, H);
  }
  function fillRegions(ctx, P, alpha) {
    ctx.save(); coastPath(ctx, P); ctx.clip('evenodd');
    ctx.globalAlpha = alpha;
    CHAPTERS.filter((c) => !c.core).forEach((c) => { wedge(ctx, P, c.from, c.to); ctx.fillStyle = REG[c.id]; ctx.fill(); });
    hallaCore(ctx, P); ctx.fillStyle = REG[5]; ctx.fill();
    // 구역 경계선
    ctx.globalAlpha = 1; ctx.setLineDash([P.km * 1.2, P.km * 0.8]); ctx.lineWidth = Math.max(2, P.km * 0.25); ctx.strokeStyle = 'rgba(0,0,0,.35)';
    const [sx, sy] = P(SUMMIT.lon, SUMMIT.lat);
    [15, 71.5, 140, 262].forEach((a) => { const r = (a * Math.PI) / 180; ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + Math.sin(r) * P.k * 2, sy - Math.cos(r) * P.k * 2); ctx.stroke(); });
    ctx.setLineDash([]);
    hallaCore(ctx, P); ctx.fillStyle = REG[5]; ctx.globalAlpha = alpha; ctx.fill(); ctx.globalAlpha = 1;
    hallaCore(ctx, P); ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.stroke();
    ctx.restore();
    coastPath(ctx, P); ctx.lineWidth = Math.max(3, P.km * 0.3); ctx.strokeStyle = '#2b2a27'; ctx.lineJoin = 'round'; ctx.stroke();
  }
  function drawRegions(ctx, W, H, P, o) {
    seaBg(ctx, W, H); fillRegions(ctx, P, 1);
    const r = Math.max(22, P.km * 2.2);
    CHAPTERS.forEach((c) => {
      const at = c.core ? [SUMMIT.lon, SUMMIT.lat] : c.label, [x, y] = P(at[0], at[1]);
      marker(ctx, x, y, c.core ? '★' : String(c.id), r, '#fff', '#2b2a27');
      tag(ctx, x, y, o.text === 'ko' ? `${c.name} ${c.area}` : o.text === 'en' ? REG_EN[c.id].replace(/ \(.*\)/, '') : '', r * 0.85, r * 1.75);
    });
  }
  function drawLayout(ctx, W, H, P, o) {
    seaBg(ctx, W, H); fillRegions(ctx, P, 0.45);
    const vs = VILLAGES.map((v, i) => ({ ...v, n: i + 1, xy: P(v.at[0], v.at[1]) }));
    const by = Object.fromEntries(vs.map((v) => [v.id, v]));
    // 길
    ctx.save(); ctx.setLineDash([P.km * 0.9, P.km * 0.6]); ctx.lineWidth = Math.max(2.5, P.km * 0.35); ctx.strokeStyle = '#8a5a2b'; ctx.lineCap = 'round';
    VILLAGE_EDGES.forEach(([a, b]) => { const p = by[a].xy, q = by[b].xy; ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); ctx.stroke(); });
    ctx.restore();
    // 큰 지형 (그림 먼저, 글자 배지는 마을 뒤에)
    const s = Math.max(18, P.km * 2.2), badges = [];
    LANDMARKS.forEach((l) => {
      const [x, y] = P(l.lon, l.lat), name = o.text === "ko" ? l.ko : o.text === "en" ? l.en.replace(/ \(.*\)/, "") : "";
      if (l.shape === "isle") { badges.push([x, y + s * 1.2, l.k, name]); return; }
      const big = l.shape === "mountain";
      shape(ctx, l.shape, x, big ? y - s * 0.9 : y, big ? s * 2.4 : s);
      badges.push(big ? [x - s * 2.7, y - s * 1.6, l.k, name] : [x + s * 1.3, y - s * 1.0, l.k, name]);
    });
    // 마을
    const r = Math.max(18, P.km * 1.7);
    vs.forEach((v) => {
      const [x, y] = v.xy;
      marker(ctx, x, y, String(v.n), r, v.base ? '#e07b1f' : '#fff', '#2b2a27', v.base ? '#fff' : '#222');
      tag(ctx, x, y, o.text === 'ko' ? v.name : o.text === 'en' ? EN[v.id] : '', r * 0.95, r * 1.7);
    });
    badges.forEach(([x, y, k, name]) => { marker(ctx, x, y, k, s * 0.6, "#ffe9a8", "#2b2a27"); tag(ctx, x, y, name, s * 0.6, s * 1.15); });
  }

  // ---------- 화면 ----------
  const canvases = {};
  function render() {
    const o = opts(), [W, H] = o.size;
    rings = o.islets ? JEJU_COAST : [MAIN];
    const P = makeProj(W, H, o.islets);
    SHEETS.forEach((sh) => {
      const cv = canvases[sh.id]; cv.width = W; cv.height = H;
      const ctx = cv.getContext('2d'); ctx.clearRect(0, 0, W, H);
      sh.draw(ctx, W, H, P, o);
    });
    renderPrompt();
  }
  function fileName(sh) { const o = opts(); return `jeju-${sh.id}-${o.size[0]}x${o.size[1]}${o.text === 'none' ? '' : '-' + o.text}.png`; }
  function download(sh) {
    canvases[sh.id].toBlob((b) => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = fileName(sh); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); });
  }

  const cards = $('#cards');
  SHEETS.forEach((sh) => {
    const el = document.createElement('div'); el.className = 'card';
    el.innerHTML = `<canvas></canvas><div class="meta"><div><h2>${sh.no} ${sh.title}</h2><p>${sh.desc}</p></div><button>PNG 받기</button></div>`;
    canvases[sh.id] = el.querySelector('canvas');
    el.querySelector('button').onclick = () => download(sh);
    cards.appendChild(el);
  });
  $('#all').onclick = () => SHEETS.forEach((sh, i) => setTimeout(() => download(sh), i * 400));
  ['#ratio', '#text', '#islets'].forEach((s) => $(s).addEventListener('change', render));

  // 번호표
  const lg = $('#legend');
  lg.innerHTML = '<tr><th>번호</th><th>이름</th><th>영어</th><th>장</th></tr>' +
    VILLAGES.map((v, i) => `<tr><td>${i + 1}</td><td>${v.name}${v.base ? ' <small>(시작·사장님 가게)</small>' : ''}</td><td>${EN[v.id]}</td><td><span class="sw" style="background:${REG[v.ch]}"></span>${v.ch === 5 ? '최종' : v.ch + '장'}</td></tr>`).join('') +
    LANDMARKS.map((l) => `<tr><td>${l.k}</td><td>${l.ko}</td><td>${l.en}</td><td></td></tr>`).join('') +
    CHAPTERS.map((c) => `<tr><td><span class="sw" style="background:${REG[c.id]}"></span></td><td>${c.name} ${c.title}</td><td>${REG_EN[c.id]}</td><td>${c.area}</td></tr>`).join('');

  // ---------- 프롬프트 ----------
  const STYLE = {
    fantasy: {
      en: 'a hand-painted fantasy RPG world map illustration, top-down with slight perspective, parchment-free full-color sea, cliffs along the coast, tiny trees, small volcanic cones (oreums), villages as tiny clustered houses, soft clouds',
      ko: '손으로 그린 판타지 RPG 월드맵 일러스트, 위에서 살짝 비스듬히 내려다본 시점, 바다는 진한 색, 해안 절벽, 작은 나무들, 작은 화산 언덕(오름), 작은 집이 모인 마을, 부드러운 구름',
    },
    pixel: {
      en: 'a 16-bit pixel art world map like a classic SNES JRPG overworld, limited palette, crisp pixels, no anti-aliasing, tiled sea with wave sparkles, pixel trees and hills',
      ko: '슈퍼패미컴 시절 JRPG 필드 같은 16비트 도트 월드맵, 적은 색, 또렷한 픽셀, 안티에일리어싱 없음, 물결 반짝이는 타일 바다, 도트 나무와 언덕',
    },
    clean: {
      en: 'a clean, flat, cute mobile-game map with simple shapes and soft shading, empty spaces left for icons, no text',
      ko: '단순한 모양과 부드러운 음영의 깔끔하고 귀여운 모바일 게임 지도, 아이콘을 올릴 빈자리를 남김, 글자 없음',
    },
  };
  function renderPrompt() {
    const o = opts(), st = $('#pstyle').value, lang = $('#plang').value, ratio = $('#ratio').value;
    const sty = STYLE[st][lang];
    const T = lang === 'en' ? [
      `Draw Jeju Island (South Korea) as ${sty}.`,
      '',
      'REFERENCE IMAGE: the attached image is an accurate map of Jeju\'s real coastline (north is up). Keep the island\'s outline, proportions and position exactly as in the reference. Do not add or remove land.',
      `Aspect ratio ${ratio}. Sea around the island fills the rest of the frame.`,
      '',
      'TERRAIN BY REGION (colors in the region map ③ are only a guide, not literal colors):',
      `- Green NE (Ch.1, Hamdeok/Gujwa): emerald beaches, black basalt rocks, many small grassy oreums, a dense forest (gotjawal), wind turbines on the coast.`,
      `- Orange E/SE (Ch.2, Seongsan/Pyoseon): sunrise coast, the crown-shaped Seongsan Ilchulbong tuff cone on the eastern tip, silver grass fields.`,
      `- Deep green S/SW (Ch.3, Seogwipo/Jungmun/Daejeong): waterfalls falling into the sea, columnar basalt cliffs, the bell-shaped Sanbangsan dome near the SW coast.`,
      `- Gold W/N (Ch.4, Hallim/Aewol/Jeju City): sunset beaches, small towns, the main city and airport on the north coast.`,
      `- Center: Hallasan, a broad gentle shield volcano covering the middle of the island, forest at the base, bare rock higher up, a small crater lake (Baengnokdam) at the summit, snow on top.`,
      '',
      'Small islands: Udo (NE), Biyangdo (W), Gapado and Marado (S of the SW tip).',
      o.text === 'none' ? 'NO text, NO labels, NO letters, NO compass labels anywhere in the image.' : 'Labels are optional; if you add any, keep them few and small.',
      'Leave a little empty space at each village position (numbered circles in the layout map ④) so game icons can be placed on top later.',
    ] : [
      `제주도를 ${sty}로 그려 줘.`,
      '',
      '기준 이미지: 첨부한 그림은 실제 제주 해안선을 정확히 딴 지도야 (위쪽이 북쪽). 섬의 외곽선·비율·위치를 그대로 지켜 줘. 땅을 더하거나 빼지 마.',
      `비율 ${ratio}. 섬 바깥은 모두 바다.`,
      '',
      '구역별 지형 (③ 구역도의 색은 위치 안내일 뿐, 그 색 그대로 칠하라는 뜻이 아님):',
      '- 초록 북동쪽 (1장 함덕·구좌): 에메랄드빛 해변, 검은 현무암, 풀 덮인 작은 오름이 많음, 울창한 숲(곶자왈), 해안의 풍력발전기.',
      '- 주황 동·남동쪽 (2장 성산·표선): 해 뜨는 해안, 동쪽 끝의 왕관 모양 성산일출봉, 억새 들판.',
      '- 진초록 남·남서쪽 (3장 서귀포·중문·대정): 바다로 떨어지는 폭포, 주상절리 절벽, 남서쪽 해안의 종 모양 산방산.',
      '- 금색 서·북쪽 (4장 한림·애월·제주시): 노을 해변, 작은 마을들, 북쪽 해안의 큰 도시와 공항.',
      '- 가운데: 한라산. 섬 한가운데를 넓고 완만하게 덮은 화산. 아래는 숲, 위로 갈수록 바위, 정상에 작은 화구호(백록담)와 눈.',
      '',
      '작은 섬: 우도(북동), 비양도(서), 가파도·마라도(남서쪽 끝 아래).',
      o.text === 'none' ? '그림 안에 글자, 지명, 알파벳, 방위 글자를 절대 넣지 마.' : '지명은 넣어도 되지만 적고 작게.',
      '마을 자리(④ 배치도의 번호 동그라미)에는 나중에 게임 아이콘을 올릴 수 있게 조금 비워 둬.',
    ];
    $('#prompt').value = T.join('\n');
  }
  ['#pstyle', '#plang'].forEach((s) => $(s).addEventListener('change', renderPrompt));
  $('#copy').onclick = () => { navigator.clipboard.writeText($('#prompt').value); $('#copy').textContent = '복사됨!'; setTimeout(() => ($('#copy').textContent = '복사'), 1200); };

  render();
  window.MAPREF = { render, canvases };
})();
