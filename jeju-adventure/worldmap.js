// 2단 지도 (섬 전체 ↔ 마을 상세). map-v2.js 시안을 게임에 붙인 것.
// WORLDMAP.init({ view, canvas, fade, back, place, zoomIn, zoomOut, zoomMe, hooks })
// hooks: active() / worldOpen() / spotView(id) → { show, state: locked|open|done|verified, quest } /
//        playerAt() / walk() → { from, to, k } | null / cape() / onSelect(id|null) / onLockedVillage(v)
const WORLDMAP = (() => {
  'use strict';

  // ----- 게임용 마을 구성 -----
  const REMOTE_IDS = ['dongbaek', 'manjang'];
  const VSPOTS = {
    'v-hamdeok': ['hamdeok', 'seoubong', 'bukchon', 'olle19', 'uofn'],
    'v-gimnyeong': ['gimnyeong', 'olle20'],
    'v-woljeong': ['woljeong', 'sehwa'],
    'v-gujwa': ['bijarim', 'darangshi', 'akkeun', 'yongnuni'],
  };
  VILLAGES.forEach((v) => { if (VSPOTS[v.id]) v.spots = VSPOTS[v.id].slice(); else v.spots = v.spots.filter((id) => !REMOTE_IDS.includes(id)); });
  const REMOTE_ICON = { dongbaek: 'forest', manjang: 'cave' };

  // ================= 공통 도구 =================
  function hash(x, y, s) {
    let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 982451653)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  }
  function noise(x, y, s) {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const a = hash(xi, yi, s), b = hash(xi + 1, yi, s), c = hash(xi, yi + 1, s), d = hash(xi + 1, yi + 1, s);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  const fbm = (x, y, s) => noise(x, y, s) * 0.6 + noise(x * 2.1, y * 2.1, s + 1) * 0.3 + noise(x * 4.3, y * 4.3, s + 2) * 0.1;
  const U = (hex) => { const n = parseInt(hex.slice(1), 16); return (0xff000000 | ((n & 255) << 16) | (n & 0xff00) | (n >> 16)) >>> 0; };
  function plotLine(x0, y0, x1, y1, cb) {
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    for (;;) { cb(x0, y0); if (x0 === x1 && y0 === y1) break; const e2 = 2 * err; if (e2 >= dy) { err += dy; x0 += sx; } if (e2 <= dx) { err += dx; y0 += sy; } }
  }
  function rng(seed) { return () => (seed = (seed * 16807) % 2147483647) / 2147483647; }
  const mkCanvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

  // 땅/바다 경계까지 거리
  function coastDist(land, W, H, maxD) {
    const N = W * H, dist = new Uint8Array(N).fill(255), q = new Int32Array(N);
    let qh = 0, qt = 0;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x, l = land[i];
      if ((x > 0 && land[i - 1] !== l) || (x < W - 1 && land[i + 1] !== l) || (y > 0 && land[i - W] !== l) || (y < H - 1 && land[i + W] !== l)) { dist[i] = 1; q[qt++] = i; }
    }
    while (qh < qt) {
      const i = q[qh++], x = i % W, d = dist[i] + 1;
      if (d > maxD) continue;
      const t = (j) => { if (dist[j] === 255 && land[j] === land[i]) { dist[j] = d; q[qt++] = j; } };
      if (x > 0) t(i - 1); if (x < W - 1) t(i + 1); if (i >= W) t(i - W); if (i < N - W) t(i + W);
    }
    return dist;
  }

  // ---------- 도트 소품 (픽셀 좌표에 그림) ----------
  function spr(c, x, y, rows, pal) {
    x = Math.round(x); y = Math.round(y);
    rows.forEach((row, j) => { for (let i = 0; i < row.length; i++) { const col = pal[row[i]]; if (col) { c.fillStyle = col; c.fillRect(x + i, y + j, 1, 1); } } });
  }
  function tree(c, x, y, dense) {
    const pal = dense ? { l: '#4b9445', m: '#2f7039', d: '#22552f' } : { l: '#6cb557', m: '#4b9445', d: '#2f7039' };
    spr(c, x - 2, y - 5, [' lmm ', 'llmmd', 'lmmmd', ' mdd '], pal);
    spr(c, x, y - 1, ['t'], { t: '#6b4a2f' });
  }
  function cedar(c, x, y) { spr(c, x - 1, y - 7, [' L ', ' L ', 'LCC', 'LCC', 'LCC', 'CCC', ' t '], { L: '#3e7a4a', C: '#2a5e3b', t: '#6b4a2f' }); }
  const ROOFS = [['#e0763a', '#b85a26'], ['#3f7fc9', '#2e5f99'], ['#d94f4f', '#a83838'], ['#4fa36b', '#367a4e'], ['#e8b84a', '#b88d2c']];
  function house(c, x, y, k) {
    const [r, rd] = ROOFS[k % ROOFS.length];
    spr(c, x - 3, y - 6, ['  rrr  ', ' rrrrr ', 'RRRRRRR', ' wwwww ', ' wdwvw ', ' wdwww '], { r, R: rd, w: '#f4ecd8', d: '#5b3a24', v: '#7fc8f8' });
  }
  function shop(c, x, y) {
    spr(c, x - 6, y - 11, [
      '    rrrrr    ', '   rrrrrrr   ', '  rrrrrrrrr  ', ' RRRRRRRRRRR ', ' wwSySySySww ', ' wwSSSSSSSww ',
      ' wwwwwwwwwww ', ' wvvwdddwvvw ', ' wvvwdddwvvw ', ' wwwwdddwwww ', 'ggggggggggggg',
    ], { r: '#e5534b', R: '#a83838', w: '#f4ecd8', S: '#2b2f55', y: '#ffcf4a', v: '#7fc8f8', d: '#5b3a24', g: '#4b8f3a' });
  }
  const MOUND_LOW = ['#3c7a32', '#4f973b', '#69bb4a', '#8fda66', '#bdf191'];
  const MOUND_HIGH = ['#1f4d2a', '#2a6634', '#3a7f3f', '#4f9a48', '#6cb557'];
  function mound(c, cx, cy, rx, ry, o = {}) {
    const tones = o.tones || MOUND_LOW;
    cx = Math.round(cx); cy = Math.round(cy);
    for (let y = -ry; y <= ry; y++) for (let x = -rx; x <= rx; x++) {
      const nx = x / rx, ny = y / ry, d = nx * nx + ny * ny;
      if (d > 1) continue;
      const l = -nx * 0.6 - ny * 0.5 + (1 - d) * 0.55 + (noise((cx + x) / 3, (cy + y) / 3, 5) - 0.5) * 0.3;
      let col = tones[l > 0.75 ? 4 : l > 0.42 ? 3 : l > 0.1 ? 2 : l > -0.25 ? 1 : 0];
      if (o.crater && rx >= 4) {
        const kx = x / (rx * 0.5), ky = (y + ry * 0.36) / (ry * 0.32), kd = kx * kx + ky * ky;
        if (kd <= 1) { const cl = kx * 0.5 + ky * 0.6; col = kd > 0.75 && ky < 0.2 ? '#b4ea8f' : cl > 0.25 ? tones[2] : cl > -0.2 ? tones[1] : tones[0]; }
      }
      if (o.grass && hash(cx + x, cy + y, 3) < 0.3 && l > -0.2) col = hash(cx + x, cy + y, 4) < 0.5 ? '#eadfb6' : '#cfc08c';
      // 테두리: 그늘진 쪽은 진하게
      const rim = 1 - 1.6 / Math.max(rx, ry);
      if (rx >= 4 && d > rim) col = (nx > -0.1 || ny > 0.3) ? '#2b5a26' : tones[1];
      c.fillStyle = col; c.fillRect(cx + x, cy + y, 1, 1);
    }
    c.fillStyle = 'rgba(30,70,30,.55)';
    for (let x = -Math.round(rx * 0.8); x <= Math.round(rx * 0.85); x++) { c.fillRect(cx + x + 1, cy + ry + 1, 1, 1); if (rx >= 6 && Math.abs(x) < rx * 0.6) c.fillRect(cx + x + 2, cy + ry + 2, 1, 1); }
    if (o.stairs) {
      let px = cx - 1, py = cy + ry - 1;
      c.fillStyle = '#d1ad6f';
      for (let i = 0; i < ry * 1.3; i++) { c.fillRect(px, py, 1, 1); py--; if (i % 3 === 0) px += i % 6 === 0 ? 1 : -1; }
    }
  }
  function boatSprite(c, x, y, k) { spr(c, x, y, ['  w  ', ' ww  ', 'rrrrr', ' rrr '], { w: '#ffffff', r: k % 2 ? '#3f7fc9' : '#e5534b' }); }

  // ================= 좌표와 지형 =================
  const M_LON = 111320 * Math.cos(33.4 * Math.PI / 180), M_LAT = 111000; // 1도당 미터
  const LON0 = 126.12, LON1 = 127.00, LAT0 = 33.08, LAT1 = 33.60;
  const WMPP = 100; // 섬 전체 지도 1px = 100m
  const wproj = (lat, lon) => ({ x: (lon - LON0) * M_LON / WMPP, y: (LAT1 - lat) * M_LAT / WMPP });
  const winv = (x, y) => ({ lon: LON0 + x * WMPP / M_LON, lat: LAT1 - y * WMPP / M_LAT });
  const S = wproj(SUMMIT.lat, SUMMIT.lon);
  function elev(x, y) { // 섬 전체 지도 좌표 기준 고도(m)
    const dx = (x - S.x) / 360, dy = (y - S.y) / (y < S.y ? 200 : 135);
    const n = Math.sqrt(dx * dx + dy * dy) + (fbm(x / 55, y / 55, 3) - 0.5) * 0.32 + (noise(x / 18, y / 18, 4) - 0.5) * 0.08;
    return n >= 1 ? 0 : 1950 * Math.pow(1 - n, 2.2);
  }
  const bearing = (x, y) => (Math.atan2(x - S.x, -(y - S.y)) * 180 / Math.PI + 360) % 360;
  const forestAt = (lat, lon, scale) => FORESTS_GEO.some(([flon, flat, km]) => {
    const dx = (lon - flon) * M_LON, dy = (lat - flat) * M_LAT;
    return Math.hypot(dx, dy) < km * 1000 * (0.75 + noise(lon * 300, lat * 300, 33) * 0.5);
  });

  // 목적지
  const DEST = [...SPOTS.map((s) => ({ ...s, ch: 1 })), ...MORE_SPOTS];
  const destById = Object.fromEntries(DEST.map((d) => [d.id, d]));
  const base = { ...BASE, ch: 1 };
  destById.base = base;
  destById.uofn = { ...HOME, cat: 'home', ch: 1 };
  const REMOTE = REMOTE_IDS.map((id) => destById[id]);
  const ALL_EDGES = [...EDGES, ...MORE_EDGES];
  const CAT_COLOR = { sea: '#3ab7e8', oreum: '#6cc04a', olle: '#f28c28', forest: '#2e9e6a', boss: '#e5534b', home: '#ffb38a', village: '#c9a46f' };
  const villageById = Object.fromEntries(VILLAGES.map((v) => [v.id, v]));

  // 구불구불한 길 좌표
  function windingPath(a, b, seed, isLand, toward) {
    const L = Math.hypot(b.x - a.x, b.y - a.y) || 1, n = Math.max(2, Math.ceil(L / 2));
    const nx = -(b.y - a.y) / L, ny = (b.x - a.x) / L, amp = Math.min(9, L * 0.12);
    const pts = [];
    for (let k = 0; k <= n; k++) {
      const t = k / n, off = Math.sin(Math.PI * t) * amp * (noise(t * L / 14, seed, 50) - 0.5) * 2;
      let x = a.x + (b.x - a.x) * t + nx * off, y = a.y + (b.y - a.y) * t + ny * off;
      for (let s = 0; s < 40 && !isLand(x, y); s++) { const dx = toward.x - x, dy = toward.y - y, dd = Math.hypot(dx, dy) || 1; x += dx / dd; y += dy / dd; }
      pts.push({ x, y });
    }
    const cells = [];
    for (let k = 0; k < pts.length - 1; k++) plotLine(pts[k].x, pts[k].y, pts[k + 1].x, pts[k + 1].y, (x, y) => cells.push([x, y]));
    return cells;
  }
  function drawPath(c, cells, top, under) {
    c.fillStyle = under; cells.forEach(([x, y]) => c.fillRect(x, y + 1, 2, 1));
    c.fillStyle = top; cells.forEach(([x, y]) => c.fillRect(x, y, 2, 1));
  }

  // 오름 목록 (섬 전체 기준, 마을 지도에서도 같은 위치에 다시 그림)
  const OREUM_SPEC = {
    seoubong: { m: 320, stairs: true }, darangshi: { m: 480, crater: true, stairs: true }, akkeun: { m: 230, crater: true, grass: true },
    yongnuni: { m: 420, twin: true }, seongsan: { m: 520, crater: true }, sanbang: { m: 520 }, songak: { m: 380, crater: true },
    sarabong: { m: 220 }, saebyeol: { m: 420, grass: true, stairs: true }, ttarabi: { m: 320, crater: true, grass: true }, witse: { m: 300, grass: true },
  };

  // ================= 섬 전체 지도 =================
  function buildWorld() {
    const W = Math.round((LON1 - LON0) * M_LON / WMPP), H = Math.round((LAT1 - LAT0) * M_LAT / WMPP), N = W * H;
    const land = new Uint8Array(N);
    {
      const c = mkCanvas(W, H).getContext('2d');
      c.fillStyle = '#fff';
      JEJU_COAST.forEach((ring) => { c.beginPath(); ring.forEach(([lon, lat], i) => { const p = wproj(lat, lon); i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y); }); c.closePath(); c.fill(); });
      const d = c.getImageData(0, 0, W, H).data;
      for (let i = 0; i < N; i++) land[i] = d[i * 4 + 3] > 127 ? 1 : 0;
    }
    const dist = coastDist(land, W, H, 60);
    const isLand = (x, y) => x >= 0 && y >= 0 && x < W && y < H && land[(y | 0) * W + (x | 0)] === 1;

    // 구역 + 안개 걷힘 노이즈
    const region = new Uint8Array(N), dn = new Float32Array(N), hgt = new Float32Array(N);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x;
      dn[i] = fbm(x / 9, y / 9, 41) * 0.8 + hash(x, y, 42) * 0.2;
      if (land[i]) hgt[i] = elev(x, y);
      const ex = (x - S.x) / 95, ey = (y - S.y) / 62;
      if (land[i] && ex * ex + ey * ey < 1 + (noise(x / 12, y / 12, 30) - 0.5) * 0.35) { region[i] = 5; continue; }
      const b = (bearing(x, y) + (noise(x / 16, y / 16, 31) - 0.5) * 6 + 360) % 360;
      region[i] = b < 15 || b >= 262 ? 4 : b < 71.5 ? 1 : b < 140 ? 2 : 3;
    }

    const beaches = DEST.filter((d) => d.cat === 'sea').map((d) => wproj(d.lat, d.lon));
    const nearBeach = (x, y, r) => beaches.some((b) => (b.x - x) ** 2 + (b.y - y) ** 2 < r * r);
    const isForest = (x, y) => { const h = hgt[(y | 0) * W + (x | 0)]; if (h > 430 && h < 1300) return true; if (h > 430) return false; const g = winv(x, y); return forestAt(g.lat, g.lon); };

    // 바탕 (밭 무늬 없이 깔끔하게)
    const det = new Uint32Array(N);
    const C = {
      deep: U('#1c5f96'), deep2: U('#1a5689'), mid: U('#2a86c4'), shallow: U('#56c6e2'), emerald: U('#7fe0d6'),
      sand: U('#f1dfa6'), rock: U('#34333b'), rockL: U('#55545c'),
      g1: U('#8fd36a'), g2: U('#7cc45a'), g3: U('#6db54e'), g4: U('#a3e27e'),
      floor: U('#2a6234'), shrub: U('#5f7d4c'), shrub2: U('#6f8a55'), alp: U('#8a7f6e'), alp2: U('#77705f'),
    };
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x, d = dist[i];
      if (!land[i]) {
        let c = d <= 2 ? C.shallow : d <= 7 ? C.mid : C.deep;
        if (d > 7 && noise(x / 16, y / 7, 3) > 0.7) c = C.deep2;
        if (d <= 5 && nearBeach(x, y, 10)) c = d <= 2 ? C.emerald : C.shallow;
        det[i] = c; continue;
      }
      const h = hgt[i] + (hash(x, y, 4) - 0.5) * 60;
      let c;
      if (d === 1) c = nearBeach(x, y, 7) ? C.sand : (hash(x, y, 5) < 0.3 ? C.rockL : C.rock);
      else if (d <= 3 && nearBeach(x, y, 7)) c = C.sand;
      else if (h > 1650) c = hash(x, y, 16) < 0.5 ? C.alp : C.alp2;
      else if (h > 1250) c = hash(x, y, 15) < 0.5 ? C.shrub : C.shrub2;
      else if (isForest(x, y)) c = C.floor;
      else { const n = fbm(x / 14, y / 14, 11); c = n < 0.36 ? C.g4 : n < 0.55 ? C.g1 : n < 0.7 ? C.g2 : C.g3; }
      det[i] = c;
    }
    const cv = mkCanvas(W, H), c = cv.getContext('2d');
    c.putImageData(new ImageData(new Uint8ClampedArray(det.buffer), W, H), 0, 0);

    // 백록담
    for (let y = -5; y <= 5; y++) for (let x = -6; x <= 6; x++) {
      const e = (x / 6) ** 2 + (y / 5) ** 2;
      if (e <= 1) { c.fillStyle = e < 0.35 ? '#4fb9de' : e < 0.6 ? '#6e6458' : e < 0.8 ? '#5a5248' : '#c9bda5'; c.fillRect(Math.round(S.x + x), Math.round(S.y + y), 1, 1); }
    }

    // 오름 + 숲 나무를 아래쪽부터
    const props = [];
    const oreums = [];
    DEST.filter((d) => OREUM_SPEC[d.id]).forEach((d) => {
      const p = wproj(d.lat, d.lon), sp = OREUM_SPEC[d.id];
      const rx = Math.max(3, Math.round(sp.m / WMPP * 1.5));
      oreums.push({ x: p.x, y: p.y, rx, ry: Math.max(2, Math.round(rx * 0.65)), o: { crater: sp.crater && rx >= 4 }, named: d.id, lat: d.lat, lon: d.lon, m: sp.m });
    });
    {
      const r = rng(11);
      for (let t = 0; t < 8000 && oreums.length < 85; t++) {
        const x = Math.round(r() * W), y = Math.round(r() * H);
        if (!isLand(x, y)) continue;
        const i = y * W + x, h = hgt[i], b = bearing(x, y);
        if (dist[i] < 7 || h < 40 || h > 420 || isForest(x, y)) continue;
        if (r() > (b > 20 && b < 135 ? 1 : 0.3)) continue;
        if (oreums.some((o) => Math.abs(o.x - x) < 12 && Math.abs(o.y - y) < 9)) continue;
        if (VILLAGES.some((v) => { const p = wproj(v.at[1], v.at[0]); return Math.abs(p.x - x) < 6 && Math.abs(p.y - y) < 6; })) continue;
        const rx = 3 + Math.round(r() * 3), g = winv(x, y);
        oreums.push({ x, y, rx, ry: Math.max(2, Math.round(rx * 0.65)), o: { crater: r() < 0.5 }, lat: g.lat, lon: g.lon, m: rx * WMPP * 0.75 });
      }
    }
    oreums.forEach((o) => props.push({ by: o.y + o.ry, draw: () => mound(c, o.x, o.y, o.rx, o.ry, o.o) }));
    for (let y = 2; y < H; y += 3) for (let x = 2 + ((y / 3) % 2) * 2; x < W; x += 4) {
      const jx = x + Math.round((hash(x, y, 70) - 0.5) * 2), jy = y + Math.round((hash(y, x, 71) - 0.5) * 2);
      if (!isLand(jx, jy) || dist[jy * W + jx] < 3 || !isForest(jx, jy)) continue;
      if (oreums.some((o) => ((jx - o.x) / (o.rx + 1)) ** 2 + ((jy - o.y) / (o.ry + 1)) ** 2 < 1)) continue;
      props.push({ by: jy, draw: () => tree(c, jx, jy, true) });
    }
    props.sort((a, b) => a.by - b.by).forEach((p) => p.draw());

    // 마을 사이 길
    VILLAGE_EDGES.forEach(([a, b], k) => {
      const pa = wproj(villageById[a].at[1], villageById[a].at[0]), pb = wproj(villageById[b].at[1], villageById[b].at[0]);
      drawPath(c, windingPath(pa, pb, k + 3, isLand, S), '#efd9a0', '#8a6238');
    });
    // 풍력발전기 기둥
    const turbines = TURBINES_GEO.map(([lon, lat]) => { const p = wproj(lat, lon); return { x: Math.round(p.x), y: Math.round(p.y) }; });
    c.fillStyle = '#eef2f4'; turbines.forEach((t) => c.fillRect(t.x, t.y - 8, 1, 9));

    const detData = new Uint32Array(c.getImageData(0, 0, W, H).data.buffer.slice(0));

    // 안개 낀 땅: 윤곽 + 한라산 실루엣
    const fogData = new Uint32Array(N);
    {
      const L = [U('#3a4166'), U('#434b72'), U('#4e5680'), U('#5b648f'), U('#6c76a0')];
      for (let i = 0; i < N; i++) {
        if (!land[i]) continue;
        const x = i % W, y = (i / W) | 0;
        if (dist[i] === 1) { fogData[i] = U('#d6cfea'); continue; }
        if (dist[i] === 2) { fogData[i] = U('#9e98bf'); continue; }
        const h = hgt[i], hn = h + (hash(x, y, 71) - 0.5) * 30;
        let k = h < 150 ? 0 : h < 450 ? 1 : h < 900 ? 2 : h < 1450 ? 3 : 4;
        if ([150, 450, 900, 1450].some((v) => Math.abs(hn - v) < 9)) k = Math.min(4, k + 1);
        fogData[i] = L[k];
      }
      const sx = Math.round(S.x), sy = Math.round(S.y);
      for (let y = -4; y <= 4; y++) for (let x = -5; x <= 5; x++) { const e = (x / 5) ** 2 + (y / 4) ** 2; if (e <= 1 && e > 0.45) fogData[(sy + y) * W + sx + x] = U('#8f98c0'); }
    }

    // 움직이는 것들 준비
    const sparkles = [], foam = [];
    for (let i = 0; i < N; i++) {
      if (!land[i] && dist[i] > 5 && hash(i, 0, 80) < 0.006) sparkles.push(i);
      if (!land[i] && dist[i] === 1) foam.push(i);
    }
    const boats = [];
    HARBORS.forEach(([lon, lat], k) => {
      const p = wproj(lat, lon);
      for (let tries = 0; tries < 20; tries++) {
        const x = Math.round(p.x + (hash(k, tries, 81) - 0.5) * 20), y = Math.round(p.y + (hash(tries, k, 82) - 0.5) * 12);
        if (!isLand(x, y) && !isLand(x - 9, y) && !isLand(x + 14, y) && !isLand(x, y + 4) && dist[y * W + x] > 3) { boats.push({ x, y, k }); break; }
      }
    });

    return { kind: 'world', W, H, land, region, dn, detData, fogData, sparkles, foam, boats, turbines, oreums, scale: 1, minScale: 1, camX: 0, camY: 0 };
  }

  // ================= 마을 상세 지도 =================
  function buildVillage(v) {
    const pts = v.spots.map((id) => destById[id]).concat(v.base ? [base] : []);
    let lonMin = Math.min(...pts.map((p) => p.lon)) - 0.011, lonMax = Math.max(...pts.map((p) => p.lon)) + 0.011;
    let latMin = Math.min(...pts.map((p) => p.lat)) - 0.0085, latMax = Math.max(...pts.map((p) => p.lat)) + 0.0085;
    // 화면 비율에 맞춰 범위를 넓힘 (0.9~1.6)
    const aspect = VW && VH ? Math.max(0.9, Math.min(1.6, VW / VH)) : 1;
    let wM = (lonMax - lonMin) * M_LON, hM = (latMax - latMin) * M_LAT;
    if (wM / hM < aspect) { const add = (hM * aspect - wM) / M_LON / 2; lonMin -= add; lonMax += add; wM = hM * aspect; }
    else { const add = (wM / aspect - hM) / M_LAT / 2; latMin -= add; latMax += add; hM = wM / aspect; }
    const mpp = Math.max(Math.sqrt((wM * hM) / (300 * 220)), 12);
    const W = Math.round(wM / mpp), H = Math.round(hM / mpp), N = W * H;
    const proj = (lat, lon) => ({ x: (lon - lonMin) * M_LON / mpp, y: (latMax - lat) * M_LAT / mpp });
    const inv = (x, y) => ({ lon: lonMin + x * mpp / M_LON, lat: latMax - y * mpp / M_LAT });
    const toWorld = (x, y) => { const g = inv(x, y); return wproj(g.lat, g.lon); };
    const M = (m) => m / mpp; // 미터 → 픽셀
    const seed = v.id.split('').reduce((a, ch) => a + ch.charCodeAt(0), 0);

    // 해안선: 실제 데이터 + 잔잔한 울퉁불퉁
    const land = new Uint8Array(N);
    {
      const c = mkCanvas(W, H).getContext('2d');
      c.fillStyle = '#fff';
      JEJU_COAST.forEach((ring, ri) => {
        const P = ring.map(([lon, lat]) => proj(lat, lon));
        if (ri > 0 && P.every((p) => p.x < -60 || p.x > W + 60 || p.y < -60 || p.y > H + 60)) return;
        c.beginPath(); c.moveTo(P[0].x, P[0].y);
        for (let k = 0; k < P.length - 1; k++) {
          const a = P[k], b = P[k + 1];
          const near = [a, b].some((p) => p.x > -40 && p.x < W + 40 && p.y > -40 && p.y < H + 40);
          const len = Math.hypot(b.x - a.x, b.y - a.y);
          if (!near || len < 1) { c.lineTo(b.x, b.y); continue; }
          const n = Math.ceil(len / 3), nx = -(b.y - a.y) / len, ny = (b.x - a.x) / len;
          for (let s = 1; s <= n; s++) {
            const t = s / n, x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t;
            const off = s === n ? 0 : (noise(x / 6, y / 6, 11) - 0.5) * 4.5;
            c.lineTo(x + nx * off, y + ny * off);
          }
        }
        c.closePath(); c.fill();
      });
      const d = c.getImageData(0, 0, W, H).data;
      for (let i = 0; i < N; i++) land[i] = d[i * 4 + 3] > 127 ? 1 : 0;
    }
    const dist = coastDist(land, W, H, 40);
    const isLand = (x, y) => x >= 0 && y >= 0 && x < W && y < H && land[(y | 0) * W + (x | 0)] === 1;
    const hgt = new Float32Array(N);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (land[y * W + x]) { const w = toWorld(x, y); hgt[y * W + x] = elev(w.x, w.y); }

    const spots = v.spots.map((id) => ({ ...destById[id], ...proj(destById[id].lat, destById[id].lon) }));
    const bp = v.base ? proj(base.lat, base.lon) : null;
    const beaches = spots.filter((s) => s.cat === 'sea');
    const bR = M(480);
    const nearBeach = (x, y, k) => beaches.some((b) => (b.x - x) ** 2 + (b.y - y) ** 2 < (bR * k) ** 2);
    const forestSpots = spots.filter((s) => s.cat === 'forest').map((s) => ({ x: s.x, y: s.y, r: M({ dongbaek: 950, bijarim: 650, manjang: 420 }[s.id] || 300) }));
    const isForest = (x, y) => {
      const h = hgt[(y | 0) * W + (x | 0)];
      if (h > 430 && h < 1300) return true;
      if (forestSpots.some((f) => Math.hypot(f.x - x, f.y - y) < f.r * (0.75 + noise(x / 8, y / 8, 34) * 0.5))) return true;
      const g = inv(x, y); return h <= 430 && forestAt(g.lat, g.lon);
    };

    // 바탕
    const C = {
      deep: '#1d6fa5', deep2: '#1a5f93', sea: '#2a8fc9', sea2: '#3aa8d8', shallow: '#56c6e2', emerald: '#7fe0d6', foam: '#e9fbff',
      sand: '#f1dfa6', sandD: '#dcc487', rock: '#34333b', rockL: '#55545c',
      g1: '#79c35a', g2: '#6ab34d', g3: '#8fd36a', g4: '#4f9a3d', gD: '#4b8f3a', floor: '#2f6b38',
    };
    const PU = Object.fromEntries(Object.entries(C).map(([k, h]) => [k, U(h)]));
    const det = new Uint32Array(N);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x, d = dist[i];
      if (!land[i]) {
        let c = d <= 2 ? PU.shallow : d <= 6 ? PU.sea2 : d <= 14 ? PU.sea : PU.deep;
        if (d > 14 && noise(x / 14, y / 6, 3) > 0.72) c = PU.deep2;
        if (d <= 7 && nearBeach(x, y, 1.3)) c = d <= 3 ? PU.emerald : PU.shallow;
        det[i] = c; continue;
      }
      const h = hgt[i];
      let c;
      if (d <= 4 && nearBeach(x, y, 1)) c = hash(x, y, 8) < 0.12 ? PU.sandD : PU.sand;
      else if (d <= 2) c = hash(x, y, 5) < 0.3 ? PU.rockL : PU.rock;
      else if (h > 1650) c = hash(x, y, 16) < 0.5 ? U('#8a7f6e') : U('#77705f');
      else if (h > 1250) c = hash(x, y, 15) < 0.5 ? U('#5f7d4c') : U('#6f8a55');
      else if (isForest(x, y)) c = PU.floor;
      else {
        const n = noise(x / 10, y / 10, 1) * 0.6 + noise(x / 3.5, y / 3.5, 2) * 0.4;
        c = hash(x, y, 7) < 0.03 ? PU.gD : n < 0.38 ? PU.g3 : n < 0.55 ? PU.g1 : n < 0.72 ? PU.g2 : PU.g4;
      }
      det[i] = c;
    }
    const cv = mkCanvas(W, H), c = cv.getContext('2d');
    c.putImageData(new ImageData(new Uint8ClampedArray(det.buffer), W, H), 0, 0);

    // 피할 곳들
    const keep = spots.map((s) => ({ x: s.x, y: s.y, r: 11 }));
    if (bp) keep.push({ x: bp.x, y: bp.y, r: 13 });
    const towns = TOWNS.map(([lon, lat, n]) => ({ ...proj(lat, lon), n })).filter((t) => t.x > -30 && t.x < W + 30 && t.y > -30 && t.y < H + 30);
    towns.forEach((t) => keep.push({ x: t.x, y: t.y, r: M(320 + Math.sqrt(t.n) * 115) + 4 }));
    // 오름 (지명 오름 + 섬 지도의 장식 오름)
    const oreumsHere = [];
    WORLD.oreums.forEach((o) => {
      const p = proj(o.lat, o.lon);
      const named = o.named && v.spots.includes(o.named);
      if (o.named && !named) { if (p.x < -40 || p.x > W + 40 || p.y < -40 || p.y > H + 40) return; }
      const sp = o.named ? OREUM_SPEC[o.named] : null;
      const rx = Math.max(4, Math.round(M(o.m * (o.named ? 1.35 : 1)))), ry = Math.max(3, Math.round(rx * 0.62));
      if (p.x + rx < 0 || p.x - rx > W || p.y + ry < 0 || p.y - ry > H) return;
      oreumsHere.push({ x: p.x, y: p.y, rx, ry, sp: sp || { crater: o.o.crater }, named: o.named });
    });
    // 오름군락 같은 곳엔 주변 오름을 더
    {
      const r2 = rng(seed + 99), want = v.icon === 'oreum' ? 9 : 2;
      for (let t = 0, added = 0; t < 900 && added < want; t++) {
        const x = Math.round(r2() * W), y = Math.round(r2() * H);
        if (!isLand(x, y) || dist[y * W + x] < 10 || hgt[y * W + x] > 430 || isForest(x, y)) continue;
        const rx = Math.round(M(220 + r2() * 260)), ry = Math.max(3, Math.round(rx * 0.62));
        if (oreumsHere.some((o) => Math.abs(o.x - x) < o.rx + rx + 4 && Math.abs(o.y - y) < o.ry + ry + 4)) continue;
        if (spots.some((s) => Math.hypot(s.x - x, s.y - y) < rx + 14) || (bp && Math.hypot(bp.x - x, bp.y - y) < rx + 14)) continue;
        if (towns.some((tw) => Math.hypot(tw.x - x, tw.y - y) < M(400) + rx)) continue;
        oreumsHere.push({ x, y, rx, ry, sp: { crater: r2() < 0.5, grass: r2() < 0.3 } });
        added++;
      }
    }
    // 오름 목적지는 깃발을 꼭대기에
    spots.forEach((s) => { const o = oreumsHere.find((q) => q.named === s.id); s.fy = o ? -Math.round(o.ry * 0.75) : 0; });
    oreumsHere.forEach((o) => keep.push({ x: o.x, y: o.y, r: o.rx + 3 }));
    const blocked = (x, y, pad = 0) => keep.some((k) => Math.hypot(k.x - x, k.y - y) < k.r + pad);

    // 돌담 밭과 귤밭
    const south = bearing(toWorld(W / 2, H / 2).x, toWorld(W / 2, H / 2).y);
    const isSouth = south > 115 && south < 245;
    const r = rng(seed);
    const fields = [];
    for (let i = 0; i < (W * H) / 60 && fields.length < (W * H) / 1300; i++) {
      const w = 6 + (r() * 9 | 0), h = 5 + (r() * 7 | 0), x = r() * (W - w) | 0, y = r() * (H - h) | 0;
      if (![[x, y], [x + w, y], [x, y + h], [x + w, y + h]].every(([a, b]) => isLand(a, b) && dist[b * W + a] > 4 && hgt[b * W + a] < 430 && !isForest(a, b))) continue;
      if (blocked(x + w / 2, y + h / 2, 3)) continue;
      if (fields.some((p) => x < p.x + p.w + 2 && x + w + 2 > p.x && y < p.y + p.h + 2 && y + h + 2 > p.y)) continue;
      fields.push({ x, y, w, h });
      const kind = r(), orchard = isSouth ? kind < 0.55 : kind < 0.12;
      if (orchard) {
        for (let xx = x; xx <= x + w; xx++) { c.fillStyle = '#3e7a4a'; c.fillRect(xx, y, 1, 1); c.fillStyle = '#2a5e3b'; c.fillRect(xx, y + h, 1, 1); }
        for (let yy = y; yy <= y + h; yy++) { c.fillStyle = '#2a5e3b'; c.fillRect(x, yy, 1, 1); c.fillRect(x + w, yy, 1, 1); }
        c.fillStyle = '#6aa94a'; c.fillRect(x + 1, y + 1, w - 1, h - 1);
        for (let yy = y + 2; yy < y + h - 1; yy += 3) for (let xx = x + 2; xx < x + w - 1; xx += 3) { c.fillStyle = '#2f7039'; c.fillRect(xx, yy, 2, 2); c.fillStyle = '#ff9d2e'; c.fillRect(xx + 1, yy, 1, 1); }
        continue;
      }
      const [b1, row] = kind < 0.45 ? ['#a9774a', '#8e6038'] : kind < 0.78 ? ['#9fd067', '#7fb24f'] : ['#b8de80', '#98c562'];
      c.fillStyle = b1; c.fillRect(x, y, w, h);
      c.fillStyle = row; for (let yy = y + 1; yy < y + h; yy += 2) c.fillRect(x + 1, yy, w - 2, 1);
      for (let xx = x; xx <= x + w; xx++) { c.fillStyle = xx % 3 ? '#77727e' : '#4b4852'; c.fillRect(xx, y, 1, 1); c.fillRect(xx, y + h, 1, 1); }
      for (let yy = y; yy <= y + h; yy++) { c.fillStyle = yy % 3 ? '#77727e' : '#4b4852'; c.fillRect(x, yy, 1, 1); c.fillRect(x + w, yy, 1, 1); }
    }
    const inField = (x, y) => fields.some((q) => x >= q.x - 2 && x <= q.x + q.w + 2 && y >= q.y - 1 && y <= q.y + q.h + 6);

    // 백록담 (한라산 지도)
    const sp = proj(SUMMIT.lat, SUMMIT.lon);
    if (sp.x > -20 && sp.x < W + 20 && sp.y > -20 && sp.y < H + 20) {
      const rx = M(320), ry = M(250);
      for (let y = -ry; y <= ry; y++) for (let x = -rx; x <= rx; x++) {
        const e = (x / rx) ** 2 + (y / ry) ** 2; if (e > 1) continue;
        c.fillStyle = e < 0.35 ? (y < 0 ? '#3fa6cc' : '#56c6e2') : e < 0.6 ? '#6e6458' : e < 0.82 ? '#5a5248' : '#c9bda5';
        c.fillRect(Math.round(sp.x + x), Math.round(sp.y + y), 1, 1);
      }
      keep.push({ x: sp.x, y: sp.y, r: rx + 4 });
    }

    // 소품: 오름, 숲, 나무, 집, 풍력발전기, 가게
    const props = [];
    oreumsHere.forEach((o) => {
      const tones = hgt[Math.max(0, Math.min(N - 1, Math.round(o.y) * W + Math.round(o.x)))] > 430 ? MOUND_HIGH : MOUND_LOW;
      if (o.sp.twin) {
        props.push({ by: o.y + o.ry, draw: () => { mound(c, o.x - o.rx * 0.45, o.y, Math.round(o.rx * 0.7), Math.round(o.ry * 0.85), { tones }); mound(c, o.x + o.rx * 0.45, o.y + 1, Math.round(o.rx * 0.6), Math.round(o.ry * 0.8), { crater: true, tones }); } });
      } else props.push({ by: o.y + o.ry, draw: () => mound(c, o.x, o.y, o.rx, o.ry, { crater: o.sp.crater, grass: o.sp.grass, stairs: o.sp.stairs, tones }) });
    });
    for (let y = 2; y < H; y += 2) for (let x = 1 + (y % 4 === 0 ? 1 : 0); x < W; x += 3) {
      const jx = x + Math.round((hash(x, y, 72) - 0.5) * 2), jy = y + Math.round((hash(y, x, 73) - 0.5) * 2);
      if (!isLand(jx, jy) || dist[jy * W + jx] < 3 || !isForest(jx, jy) || blocked(jx, jy, -6) || inField(jx, jy)) continue;
      if (oreumsHere.some((o) => ((jx - o.x) / (o.rx + 1)) ** 2 + ((jy - o.y) / (o.ry + 1)) ** 2 < 1)) continue;
      props.push({ by: jy, draw: () => tree(c, jx, jy, true) });
    }
    for (let i = 0; i < (W * H) / 120; i++) {
      const x = r() * W | 0, y = r() * H | 0;
      if (isLand(x, y) && isLand(x, y - 6) && dist[y * W + x] > 3 && hgt[y * W + x] < 430 && !isForest(x, y) && !blocked(x, y) && !inField(x, y)) {
        const ced = r() < 0.35;
        props.push({ by: y, draw: () => (ced ? cedar(c, x, y) : tree(c, x, y, false)) });
      }
    }
    towns.forEach((t, ti) => {
      const n = Math.round(t.n * 2.4), spread = M(300 + Math.sqrt(t.n) * 110), placed = [];
      for (let k = 0; k < n * 15 && placed.length < n; k++) {
        const a = hash(k, ti, 60) * Math.PI * 2, rr = Math.sqrt(hash(k, ti, 61)) * spread;
        const x = Math.round(t.x + Math.cos(a) * rr * 1.3), y = Math.round(t.y + Math.sin(a) * rr);
        if (!isLand(x, y) || !isLand(x, y - 6) || dist[y * W + x] < 3) continue;
        if (spots.some((s) => Math.hypot(s.x - x, s.y - y) < 9) || (bp && Math.hypot(bp.x - x, bp.y - y) < 10)) continue;
        if (placed.some((q) => Math.abs(q.x - x) < 8 && Math.abs(q.y - y) < 7)) continue;
        placed.push({ x, y });
        props.push({ by: y, draw: () => house(c, x, y, ti + k) });
      }
    });
    const turbines = TURBINES_GEO.map(([lon, lat]) => proj(lat, lon)).filter((p) => p.x > 2 && p.x < W - 2 && p.y > 14 && p.y < H).map((p) => ({ x: Math.round(p.x), y: Math.round(p.y) }));
    turbines.forEach((t) => props.push({ by: t.y, draw: () => { c.fillStyle = '#e8eef2'; c.fillRect(t.x, t.y - 12, 1, 11); c.fillStyle = '#77727e'; c.fillRect(t.x, t.y - 1, 1, 2); } }));
    if (bp) props.push({ by: bp.y, draw: () => shop(c, bp.x, bp.y) });
    props.sort((a, b) => a.by - b.by).forEach((p) => p.draw());

    // 길: 이 마을 목적지끼리만
    const ids = new Set(v.spots.concat(v.base ? ['base'] : []));
    const ptOf = (id) => (id === 'base' ? bp : spots.find((s) => s.id === id));
    const center = { x: W / 2, y: H / 2 };
    const inland = toWorld(0, 0); // 안쪽(한라산) 방향
    const towardSummit = proj(SUMMIT.lat, SUMMIT.lon);
    ALL_EDGES.filter(([a, b]) => ids.has(a) && ids.has(b)).forEach(([a, b], k) => {
      drawPath(c, windingPath(ptOf(a), ptOf(b), seed + k, (x, y) => isLand(x, y) && dist[(y | 0) * W + (x | 0)] > 1, towardSummit), '#d8c08a', '#a8875a');
    });
    void center; void inland;

    // 움직이는 것들
    const sparkles = [], foam = [];
    for (let i = 0; i < N; i++) {
      if (!land[i] && dist[i] > 3 && hash(i, 1, 80) < 0.012) sparkles.push(i);
      if (!land[i] && dist[i] <= 2 && dist[i] >= 1) foam.push(i);
    }
    const boats = [];
    for (let t = 0; t < 400 && boats.length < 3; t++) {
      const x = Math.round(r() * (W - 40)) + 20, y = Math.round(r() * (H - 10)) + 4;
      const ok = [-22, -10, 0, 10, 26].every((dx) => !isLand(x + dx, y) && !isLand(x + dx, y + 4) && dist[y * W + Math.max(0, Math.min(W - 1, x + dx))] > 5);
      if (ok && boats.every((b) => Math.abs(b.y - y) > 8 || Math.abs(b.x - x) > 40)) boats.push({ x, y, k: boats.length });
    }
    const gulls = land.some((l) => !l) ? [0, 1] : [];

    return {
      kind: 'village', v, W, H, mpp, canvas: cv, oreumCount: oreumsHere.length, fieldCount: fields.length, spots, base: bp, sparkles, foam, boats, turbines, gulls,
      life: mkCanvas(W, H), scale: 1, minScale: 1, camX: 0, camY: 0,
    };
  }

  // ================= 화면 / 카메라 =================
  const WORLD = buildWorld();
  let viewEl = null, cv = null, ctx = null, fadeEl = null, backEl = null, placeEl = null, H = {};
  const MAX_SCALE = { world: 7, village: 6 };
  let cur = WORLD, dpr = 1, VW = 0, VH = 0;
  let level = 1, anim = null, dirty = true;
  const villageCache = new Map();
  const villageById2 = Object.fromEntries(VILLAGES.map((v) => [v.id, v]));
  const villageOf = {};
  VILLAGES.forEach((v) => { v.spots.forEach((id) => { villageOf[id] = v.id; }); if (v.base) villageOf.base = v.id; });

  function fitScale(v) { return Math.min(VW / v.W, VH / v.H) * (v.kind === 'village' ? 1 : 0.97); }
  function clampCam(v = cur) {
    const ww = v.W * v.scale, wh = v.H * v.scale;
    v.camX = ww <= VW ? (VW - ww) / 2 : Math.min(0, Math.max(VW - ww, v.camX));
    v.camY = wh <= VH ? (VH - wh) / 2 : Math.min(0, Math.max(VH - wh, v.camY));
  }
  function resize() {
    if (!viewEl) return;
    dpr = window.devicePixelRatio || 1;
    const nw = viewEl.clientWidth, nh = viewEl.clientHeight;
    if (!nw || !nh) return;
    VW = nw; VH = nh;
    cv.width = Math.round(VW * dpr); cv.height = Math.round(VH * dpr);
    cv.style.width = VW + 'px'; cv.style.height = VH + 'px';
    [WORLD, ...villageCache.values()].forEach((v) => {
      const was = v.minScale; v.minScale = fitScale(v);
      if (v.scale === was || v.scale < v.minScale) v.scale = v.minScale;
      clampCam(v);
    });
  }
  function zoomAt(sx, sy, ns) {
    ns = Math.max(cur.minScale, Math.min(MAX_SCALE[cur.kind], ns));
    const wx = (sx - cur.camX) / cur.scale, wy = (sy - cur.camY) / cur.scale;
    cur.scale = ns; cur.camX = sx - wx * ns; cur.camY = sy - wy * ns; clampCam();
  }
  let tween = null;
  function flyTo(wx, wy, ns, ms = 600, done) {
    tween = { v: cur, from: { s: cur.scale, cx: (VW / 2 - cur.camX) / cur.scale, cy: (VH / 2 - cur.camY) / cur.scale },
      to: { s: Math.max(cur.minScale, Math.min(MAX_SCALE[cur.kind], ns)), cx: wx, cy: wy }, start: performance.now(), ms, done };
  }
  const centerView = () => ({ x: (VW / 2 - cur.camX) / cur.scale, y: (VH / 2 - cur.camY) / cur.scale });
  const canExit = () => cur.kind === 'village' && H.worldOpen();

  function bindInput() {
    let outPush = 0;
    viewEl.addEventListener('wheel', (e) => {
      e.preventDefault(); if (busy) return; tween = null;
      const r = viewEl.getBoundingClientRect();
      if (canExit() && e.deltaY > 0 && cur.scale <= cur.minScale * 1.001) {
        outPush += e.deltaY; if (outPush > 260) { outPush = 0; exitVillage(); } return;
      }
      outPush = 0;
      zoomAt(e.clientX - r.left, e.clientY - r.top, cur.scale * Math.pow(1.0018, -e.deltaY));
    }, { passive: false });
    const pointers = new Map();
    let drag = null, moved = false;
    viewEl.addEventListener('pointerdown', (e) => {
      if (e.target.closest('button, #bubble')) return;
      viewEl.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      tween = null; moved = false; follow = false;
      if (pointers.size === 1) drag = { x: e.clientX, y: e.clientY, cx: cur.camX, cy: cur.camY };
      if (pointers.size === 2) { const [a, b] = [...pointers.values()]; drag = { pinch: Math.hypot(a.x - b.x, a.y - b.y), s: cur.scale }; }
    });
    viewEl.addEventListener('pointermove', (e) => {
      const r = viewEl.getBoundingClientRect();
      if (!pointers.has(e.pointerId)) return;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (busy) return;
      if (pointers.size === 2 && drag && drag.pinch) {
        const [a, b] = [...pointers.values()];
        zoomAt((a.x + b.x) / 2 - r.left, (a.y + b.y) / 2 - r.top, drag.s * Math.hypot(a.x - b.x, a.y - b.y) / drag.pinch); moved = true;
      } else if (pointers.size === 1 && drag && !drag.pinch) {
        const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
        if (Math.hypot(dx, dy) > 5) moved = true;
        if (moved) { cur.camX = drag.cx + dx; cur.camY = drag.cy + dy; clampCam(); viewEl.classList.add('dragging'); }
      }
    });
    const endPointer = (e) => {
      if (!pointers.has(e.pointerId)) return;
      const r = viewEl.getBoundingClientRect(), wasTap = !moved && pointers.size === 1;
      pointers.delete(e.pointerId);
      if (pointers.size === 1) { const [a] = [...pointers.values()]; drag = { x: a.x, y: a.y, cx: cur.camX, cy: cur.camY }; } else drag = null;
      viewEl.classList.remove('dragging');
      if (wasTap && e.type === 'pointerup' && !busy) tap(e.clientX - r.left, e.clientY - r.top);
    };
    viewEl.addEventListener('pointerup', endPointer);
    viewEl.addEventListener('pointercancel', endPointer);
  }

  // ---------- 아이콘 (화면 크기 고정) ----------
  function drawRows(rows, x, y, u, pal) {
    rows.forEach((row, j) => { for (let i = 0; i < row.length; i++) { const col = pal[row[i]]; if (col) { ctx.fillStyle = col; ctx.fillRect(x + i * u, y + j * u, u, u); } } });
  }
  const ICONS = {
    village: { rows: [
      '....kkkk........', '...krrrrk.......', '..krrrrrrk.kkkk.', '.kRRRRRRRRkbbbbk', '..kwwwwwwkBBBBBBk', '..kwdwwvwk.kwwwk.',
      '..kwdwwwwk.kwdwk.', '.kkkkkkkkkkkkkkk.'], pal: { k: '#1b1f3b', r: '#e5534b', R: '#a83838', b: '#3f7fc9', B: '#2e5f99', w: '#f4ecd8', d: '#5b3a24', v: '#7fc8f8' } },
    beach: { rows: [
      '......kkk......', '....kkrwrkk....', '..kkrwrwrwrkk..', '.kkkkkkpkkkkkk.', '.......p.......', '.......p.......',
      '.cccsssspsssccc.', 'ccsssssssssssscc', '.kkkkkkkkkkkkkk.'], pal: { k: '#1b1f3b', r: '#e5534b', w: '#ffffff', p: '#8a5a3b', s: '#f1dfa6', c: '#56c6e2' } },
    oreum: { rows: [
      '.......p.......', '.......pff.....', '.......pf......', '.....kkkkk.....', '...kkllllgkk...', '..klllllgggdk..',
      '.kllllgggggddk.', 'kkkkkkkkkkkkkkk'], pal: { k: '#1b1f3b', p: '#8a5a3b', f: '#ffcf4a', l: '#a3e27e', g: '#6db54e', d: '#46883a' } },
    mountain: { rows: [
      '.....y.y.y.....', '.....yyyyy.....', '......kkk......', '.....kwwwk.....', '....kwwwwgk....', '...kggwwgggk...',
      '..kgggggggddk..', '.kgggggddddddk.', 'kkkkkkkkkkkkkkk'], pal: { k: '#1b1f3b', y: '#ffcf4a', w: '#f4f6fa', g: '#4b9445', d: '#2f7039' } },
  };
  ICONS.forest = { rows: [
    '.....kkk.......', '....kgggk.kkk..', '...kgGggGkgggk.', '..kgggGgggkgGgk', '..kgGgggGgkgggk', '...kkgggkkkGkk.',
    '.....ktk...kt..', '.....ktk...kt..', 'kkkkkkkkkkkkkkk'], pal: { k: '#1b1f3b', g: '#3f9a5a', G: '#2a6e3f', t: '#6b4a2f' } };
  ICONS.cave = { rows: [
    '.....kkkkk.....', '...kkrrrrrkk...', '..krrRRRRRrrk..', '.krrRkkkkkRrrk.', '.krRkdddddkRrk.', 'krrkdddddddkrrk',
    'krrkdddddddkrrk', 'kkkkkkkkkkkkkkk'], pal: { k: '#1b1f3b', r: '#6d6a74', R: '#55525c', d: '#0b0d1e' } };
  const FLAG = [
    '.kkkkkkkk..', '.kffffffk..', '.kfffffffk.', '.kffffffffk', '.kfffffffk.', '.kffffffk..', '.kkkkkkkk..',
    '.kp........', '.kp........', '.kp........', '.kp........', '.kp........', 'kkpkk......', 'kssssk.....',
  ];
  const STAR = ['..k..', '.kyk.', 'kyyyk', '.kyk.', 'k.k.k'];
  const CROWN = ['k.k.k', 'kykyk', 'kyyyk', 'kkkkk'];
  const HERO = ['..hhh..', '.hhhhh.', '.hsesh.', '..sss..', '.cbbbc.', 'cbbybbc', '.bbbbb.', '..b.b..', '..k.k..'];
  const HERO_PAL = { h: '#3a2a22', s: '#f2c49b', e: '#1b1f3b', c: '#c2412d', b: '#2f6fbf', y: '#ffcf4a', k: '#4a3527' };
  const toScreen = (x, y) => ({ x: cur.camX + x * cur.scale, y: cur.camY + y * cur.scale });
  function plate(text, x, y, color = '#f4e9d0', sub) {
    ctx.font = '12px Galmuri11, monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    const w = Math.max(ctx.measureText(text).width, sub ? ctx.measureText(sub).width * 0.85 : 0) + 12, h = sub ? 30 : 18;
    ctx.fillStyle = 'rgba(27,31,59,.92)'; ctx.fillRect(Math.round(x - w / 2), Math.round(y), Math.round(w), h);
    ctx.fillStyle = color; ctx.fillText(text, Math.round(x), Math.round(y + 3));
    if (sub) { ctx.font = '10px Galmuri11, monospace'; ctx.fillStyle = '#a9a6c9'; ctx.fillText(sub, Math.round(x), Math.round(y + 17)); }
  }

  // ---------- 섬 전체 지도 그리기 ----------
  const comp = mkCanvas(WORLD.W, WORLD.H), cc = comp.getContext('2d');
  const compImg = cc.createImageData(WORLD.W, WORLD.H), comp32 = new Uint32Array(compImg.data.buffer);
  const fogMask = mkCanvas(WORLD.W, WORLD.H), fm = fogMask.getContext('2d');
  const fmImg = fm.createImageData(WORLD.W, WORLD.H), fm32 = new Uint32Array(fmImg.data.buffer);
  const worldLife = mkCanvas(WORLD.W, WORLD.H), wl = worldLife.getContext('2d');
  const isOpen = (ch) => ch <= level;
  function compose(t) {
    const p = anim ? Math.min(1, (t - anim.start) / 1400) : 1;
    const { region, dn, detData, fogData, land } = WORLD;
    for (let i = 0; i < region.length; i++) {
      const r = region[i];
      let open = isOpen(r);
      if (anim && anim.regions.has(r)) open = dn[i] < p * 1.05;
      const fogged = !open && land[i];
      comp32[i] = fogged ? fogData[i] : detData[i];
      fm32[i] = fogged ? 0xffffffff : 0;
    }
    cc.putImageData(compImg, 0, 0); fm.putImageData(fmImg, 0, 0);
    if (anim && p >= 1) anim = null;
  }
  const clouds = Array.from({ length: 14 }, (_, k) => ({ x: hash(k, 1, 90) * WORLD.W, y: hash(k, 2, 90) * WORLD.H, r: 18 + hash(k, 3, 90) * 30, v: 0.004 + hash(k, 4, 90) * 0.006 }));
  function seaLife(c, v, t, big) {
    const { W } = v;
    const step = Math.floor(t / 650);
    c.fillStyle = '#9fd8f2';
    const n = big ? 90 : 170;
    for (let k = 0; k < n && v.sparkles.length; k++) { const i = v.sparkles[(k * 7919 + step * 131) % v.sparkles.length]; c.fillRect(i % W, (i / W) | 0, big ? 3 : 2, 1); }
    const ph = Math.floor(t / 320);
    c.fillStyle = '#e9fbff';
    v.foam.forEach((i) => { const x = i % W, y = (i / W) | 0; if ((x + y + ph) % (big ? 6 : 7) === 0) c.fillRect(x, y, 1, 1); });
    v.boats.forEach((b, k) => boatSprite(c, Math.round(b.x + Math.sin(t / 2600 + k * 2) * (big ? 14 : 5)), b.y + (Math.floor(t / 600 + k) % 2), b.k));
    v.turbines.forEach((tb, k) => {
      const len = big ? 5 : 3.4, hx = tb.x, hy = tb.y - (big ? 12 : 8);
      c.fillStyle = '#ffffff';
      for (let b = 0; b < 3; b++) { const a = t / 420 + k + b * 2.094; plotLine(hx, hy, hx + Math.cos(a) * len, hy + Math.sin(a) * len, (x, y) => c.fillRect(x, y, 1, 1)); }
      c.fillStyle = '#4b4852'; c.fillRect(hx, hy, 1, 1);
    });
    // 갈매기
    [[0.016, 0.18, 40], [0.012, 0.33, 260], [0.02, 0.1, 500]].slice(0, big ? 2 : 3).forEach(([sp, fy, off], k) => {
      const x = ((t * sp * (big ? 1 : 1.6) + off) % (W + 30)) - 15, y = Math.round(v.H * fy + Math.sin(t / 900 + k) * 3);
      const f = Math.floor(t / 220 + k) % 2;
      spr(c, x, y, f ? ['w w', ' w '] : [' w ', 'w w'], { w: '#ffffff' });
    });
  }
  // ================= 시안 v2: 섬 전체 지도 효과 (화면 크기로 그려서 축소해도 보임) =================
  const MONTH = new Date().getMonth() + 1;
  let season = MONTH >= 3 && MONTH <= 5 ? 'spring' : MONTH <= 8 && MONTH >= 6 ? 'summer' : MONTH >= 9 && MONTH <= 11 ? 'autumn' : 'winter';
  const g2s = (lon, lat) => { const p = wproj(lat, lon); return toScreen(p.x, p.y); };
  const regionOpen = (wx, wy) => {
    const x = Math.round(wx), y = Math.round(wy);
    if (x < 0 || y < 0 || x >= WORLD.W || y >= WORLD.H) return true;
    return isOpen(WORLD.region[y * WORLD.W + x]);
  };
  const onScreen = (s, m = 20) => s.x > -m && s.y > -m && s.x < VW + m && s.y < VH + m;
  // 좌표는 모두 근사값 (시안용)
  const FX = {
    turbines: [...TURBINES_GEO, [126.752, 33.392], [126.762, 33.384], [126.742, 33.380], [126.163, 33.352], [126.170, 33.345], [126.177, 33.338]],
    haenyeo: [[126.672, 33.549], [126.762, 33.563], [126.866, 33.532], [126.935, 33.470], [126.510, 33.230], [126.255, 33.205]],
    dolphins: [[126.150, 33.300], [126.200, 33.225]],
    canola: [[126.905, 33.446], [126.755, 33.392], [126.305, 33.247], [126.420, 33.252]],
    tangerine: [[126.600, 33.272], [126.640, 33.282], [126.560, 33.282], [126.680, 33.290]],
  };
  // 겨울 한라산 눈 (고도 1300m 위)
  const snowPix = [];
  for (let y = Math.round(S.y - 45); y < S.y + 45; y++) for (let x = Math.round(S.x - 70); x < S.x + 70; x++) {
    if (x < 0 || y < 0 || x >= WORLD.W || y >= WORLD.H || !WORLD.land[y * WORLD.W + x]) continue;
    const h = elev(x, y) + (hash(x, y, 77) - 0.5) * 140;
    if (h > 1300) snowPix.push([x, y, h > 1600 ? 1 : 0]);
  }
  function px(x, y, s, col) { ctx.fillStyle = col; ctx.fillRect(Math.round(x), Math.round(y), s, s); }
  function sprAt(x, y, rows, pal, u) {
    rows.forEach((row, j) => { for (let i = 0; i < row.length; i++) { const c = pal[row[i]]; if (c) { ctx.fillStyle = c; ctx.fillRect(Math.round(x + i * u), Math.round(y + j * u), u, u); } } });
  }
  function worldFx(t) {
    const sc = cur.scale, u = Math.max(2, Math.min(4, Math.round(sc * 0.9))), W = WORLD.W;
    // 겨울: 한라산 눈 모자 (한라산이 열렸을 때만 진하게, 안개 속이면 희미하게)
    if (season === 'winter') {
      const open5 = isOpen(5), s = Math.max(1, Math.ceil(sc));
      ctx.globalAlpha = open5 ? 0.9 : 0.35;
      snowPix.forEach(([x, y, hi]) => { const p = toScreen(x, y); px(p.x, p.y, s, hi ? '#ffffff' : '#e3ecf7'); });
      ctx.globalAlpha = 1;
    }
    // 윤슬: 바다 위 반짝임 (반짝 → 사라짐을 반복)
    const many = season === 'summer' ? 260 : 170;
    for (let k = 0; k < many && WORLD.sparkles.length; k++) {
      const per = 2200 + (k % 7) * 260, off = hash(k, 3, 91) * per, cyc = Math.floor((t + off) / per);
      const i = WORLD.sparkles[(k * 7919 + cyc * 131) % WORLD.sparkles.length];
      const ph = ((t + off) % per) / per, b = Math.sin(ph * Math.PI);
      const s = toScreen(i % W, (i / W) | 0);
      if (!onScreen(s)) continue;
      const a = Math.max(0, b) * (season === 'summer' ? 1 : 0.85);
      ctx.fillStyle = `rgba(230,250,255,${a.toFixed(2)})`;
      const q = Math.max(1, Math.round(u / 2));
      if (b > 0.75) { ctx.fillRect(Math.round(s.x - q * 2), Math.round(s.y), q * 5, q); ctx.fillRect(Math.round(s.x), Math.round(s.y - q * 2), q, q * 5); }
      else ctx.fillRect(Math.round(s.x - q), Math.round(s.y), q * 3, q);
    }
    // 등대 (항구) 깜빡임
    HARBORS.forEach(([lon, lat], k) => {
      const p = wproj(lat, lon); if (!regionOpen(p.x, p.y)) return;
      const s = toScreen(p.x, p.y); if (!onScreen(s)) return;
      px(s.x, s.y - 3 * u, u, '#f4f1ea'); px(s.x, s.y - 2 * u, u, '#e5534b'); px(s.x, s.y - u, u, '#f4f1ea');
      if (Math.floor(t / 700 + k) % 3 === 0) { ctx.fillStyle = 'rgba(255,230,120,.85)'; ctx.fillRect(Math.round(s.x - u), Math.round(s.y - 4 * u), u * 3, u); }
    });
    // 배
    WORLD.boats.forEach((b, k) => {
      const s = toScreen(b.x + Math.sin(t / 2600 + k * 2) * 6, b.y); if (!onScreen(s)) return;
      const bob = (Math.floor(t / 600 + k) % 2) * Math.max(1, u / 2);
      ctx.fillStyle = 'rgba(233,251,255,.6)'; ctx.fillRect(Math.round(s.x - 3 * u), Math.round(s.y + 3 * u), 2 * u, Math.max(1, u / 2));
      sprAt(s.x - 2 * u, s.y - 2 * u + bob, ['  w  ', ' ww  ', 'rrrrr', ' rrr '], { w: '#ffffff', r: k % 2 ? '#3f7fc9' : '#e5534b' }, u);
    });
    // 해녀 테왁 (주황 공이 동동, 가끔 물 위로 고개)
    FX.haenyeo.forEach(([lon, lat], k) => {
      const p = wproj(lat, lon); if (!regionOpen(p.x, p.y)) return;
      for (let j = 0; j < 3; j++) {
        const s = toScreen(p.x + (j - 1) * 2.2, p.y + (j % 2) * 1.2); if (!onScreen(s)) continue;
        const bob = Math.round(Math.sin(t / 500 + j + k) * u / 2);
        px(s.x, s.y + bob, u, '#ff9d2e'); px(s.x + u, s.y + bob, u, '#ff9d2e'); px(s.x, s.y + bob + u, u * 2, '#c96a1a');
        if (Math.floor(t / 1700 + j * 3 + k) % 5 === 0) { px(s.x + 3 * u, s.y + bob, u, '#2a2230'); px(s.x + 3 * u, s.y + bob + u, u, '#e9fbff'); }
      }
    });
    // 돌고래 (서쪽·남서쪽 바다에서 점프)
    FX.dolphins.forEach(([lon, lat], k) => {
      const p = wproj(lat, lon); if (!regionOpen(p.x, p.y)) return;
      const per = 5200, ph = ((t + k * 2100) % per) / per; if (ph > 0.35) return;
      const q = ph / 0.35, s = toScreen(p.x - 6 + q * 12, p.y), h = Math.sin(q * Math.PI) * 8 * u;
      if (!onScreen(s)) return;
      const rows = q < 0.5 ? ['..dd', '.ddd', 'dddw', 'd...'] : ['dd..', 'ddd.', 'wddd', '...d'];
      sprAt(s.x, s.y - h - 3 * u, rows, { d: '#7a8396', w: '#dfe5ee' }, u);
      if (q < 0.12 || q > 0.88) { ctx.fillStyle = 'rgba(233,251,255,.9)'; ctx.fillRect(Math.round(s.x - u), Math.round(s.y), u * 5, u); }
    });
    // 풍력발전기 (기둥 + 도는 날개, 화면 크기로)
    FX.turbines.forEach(([lon, lat], k) => {
      const p = wproj(lat, lon), s = toScreen(p.x, p.y); if (!onScreen(s, 40) || !regionOpen(p.x, p.y)) return;
      const h = Math.max(16, 12 * sc), len = h * 0.6, hx = Math.round(s.x), hy = Math.round(s.y - h), lw = Math.max(2, Math.round(u * 0.75));
      const blades = (col, ox, oy) => {
        ctx.fillStyle = col;
        for (let b = 0; b < 3; b++) {
          const a = t / 380 + k * 0.7 + b * 2.094;
          plotLine(hx, hy, Math.round(hx + Math.cos(a) * len), Math.round(hy + Math.sin(a) * len), (x, y) => ctx.fillRect(x + ox, y + oy, lw, lw));
        }
      };
      ctx.fillStyle = 'rgba(20,30,40,.45)'; ctx.fillRect(hx + 1, hy + 1, lw, h); // 그림자
      blades('rgba(20,30,40,.45)', 1, 1);
      ctx.fillStyle = '#f4f7f9'; ctx.fillRect(hx, hy, lw, h);
      blades('#ffffff', 0, 0);
      ctx.fillStyle = '#4b4852'; ctx.fillRect(hx - 1, hy - 1, lw + 1, lw + 1);
    });
    // 계절 효과
    if (season === 'spring') FX.canola.forEach(([lon, lat], k) => {
      const p = wproj(lat, lon); if (!regionOpen(p.x, p.y)) return;
      for (let j = 0; j < 26; j++) {
        const wx = p.x + (hash(j, k, 93) - 0.5) * 9, wy = p.y + (hash(k, j, 94) - 0.5) * 6;
        const i = Math.round(wy) * W + Math.round(wx); if (!WORLD.land[i]) continue;
        const s = toScreen(wx + Math.sin(t / 700 + j) * 0.3, wy); px(s.x, s.y, Math.max(1, u - 1), j % 3 ? '#ffe14a' : '#f2c21b');
      }
    });
    if (season === 'autumn') WORLD.oreums.forEach((o, k) => {
      if (!regionOpen(o.x, o.y)) return;
      for (let j = 0; j < 4; j++) {
        if ((Math.floor(t / 300) + j + k) % 4) continue;
        const s = toScreen(o.x + (hash(j, k, 95) - 0.5) * o.rx * 1.6, o.y - o.ry * 0.4 + (hash(k, j, 96) - 0.5) * o.ry);
        px(s.x, s.y, Math.max(1, u - 1), '#f3eedf');
      }
    });
    if (season === 'winter') FX.tangerine.forEach(([lon, lat], k) => {
      const p = wproj(lat, lon); if (!regionOpen(p.x, p.y)) return;
      for (let j = 0; j < 16; j++) {
        const wx = p.x + (j % 4 - 1.5) * 2, wy = p.y + (Math.floor(j / 4) - 1.5) * 1.6, s = toScreen(wx, wy);
        px(s.x, s.y, u, '#2f6b3a'); px(s.x, s.y, Math.max(1, u - 1), (j + k) % 3 ? '#ff9d2e' : '#ffb347');
      }
    });
    // 한라산 구름 모자
    for (let k = 0; k < 4; k++) {
      const a = t / 9000 + k * 1.57, cx = S.x + Math.cos(a) * 14, cy = S.y - 4 + Math.sin(a) * 6, s = toScreen(cx, cy);
      ctx.fillStyle = 'rgba(255,255,255,.55)';
      const r = Math.max(6, 5 * sc);
      ctx.fillRect(Math.round(s.x - r), Math.round(s.y), Math.round(r * 2), Math.round(r * 0.6));
      ctx.fillRect(Math.round(s.x - r * 0.6), Math.round(s.y - r * 0.4), Math.round(r * 1.2), Math.round(r * 0.5));
    }
    // 비행기 (공항에서 북쪽 바다로)
    {
      const per = 16000, ph = (t % per) / per;
      if (ph < 0.5) {
        const q = ph / 0.5, a0 = wproj(AIRPORT.lat, AIRPORT.lon), wx = a0.x - q * 60, wy = a0.y - q * 90, s = toScreen(wx, wy), sh = toScreen(wx + 4 + q * 6, wy + 6 + q * 8);
        ctx.fillStyle = 'rgba(14,16,36,.25)'; ctx.fillRect(Math.round(sh.x), Math.round(sh.y), u * 3, u);
        sprAt(s.x, s.y, ['..w..', 'wwwww', '..w..', '.www.'], { w: '#ffffff' }, Math.max(1, u - 1));
      }
    }
    // 갈매기
    for (let k = 0; k < 3; k++) {
      const x = ((t * (0.03 + k * 0.008) + k * 300) % (VW + 60)) - 30, y = VH * (0.12 + k * 0.1) + Math.sin(t / 900 + k) * 6;
      sprAt(x, y, Math.floor(t / 220 + k) % 2 ? ['w...w', '.w.w.', '..w..'] : ['.....', 'ww.ww', '..w..'], { w: '#ffffff' }, Math.max(1, u - 1));
    }
    // 바람 줄기 (제주 = 바람)
    for (let k = 0; k < 9; k++) {
      const per = 4200 + k * 330, ph = ((t + k * 977) % per) / per;
      const y0 = (hash(k, Math.floor((t + k * 977) / per), 97)) * VH, x0 = VW * (1.1 - ph * 1.3), len = 50 + (k % 3) * 25;
      const a = Math.sin(ph * Math.PI) * 0.5;
      ctx.fillStyle = `rgba(255,255,255,${a.toFixed(2)})`;
      for (let j = 0; j < len; j += 2) ctx.fillRect(Math.round(x0 + j), Math.round(y0 + Math.sin(j / 14 + k) * 4), 2, 1);
    }
    // 떨어지는 것 (봄 벚꽃잎, 겨울 눈)
    if (season === 'spring' || season === 'winter') for (let k = 0; k < 28; k++) {
      const per = 7000 + (k % 5) * 900, ph = ((t + k * 613) % per) / per;
      const x = (hash(k, 5, 98) * VW + Math.sin(t / 800 + k) * 12 - ph * 60 + VW) % VW, y = ph * (VH + 20) - 10;
      px(x, y, 2, season === 'spring' ? '#ffc6d9' : '#ffffff');
    }
  }

  // ================= 게임용 그리기 =================
  const vName = (v) => (v.ch > 1 ? '???' : v.name);   // 아직 안 열린 장(챕터)의 마을은 이름을 숨김
  const sv = (id) => (H.spotView ? H.spotView(id) : { show: true, state: 'open' });
  const remotes = () => REMOTE.filter((d) => sv(d.id).show);
  function drawRemote(t) {
    if (!isOpen(1)) return;
    const u = cur.scale < 1.2 ? 2 : 3;
    remotes().forEach((d) => {
      const p = wproj(d.lat, d.lon), s = toScreen(p.x, p.y), ic = ICONS[REMOTE_ICON[d.id]], st = sv(d.id);
      const w = ic.rows[0].length * u, h = ic.rows.length * u;
      ctx.globalAlpha = st.state === 'locked' ? 0.55 : 1;
      drawRows(ic.rows, Math.round(s.x - w / 2), Math.round(s.y - h), u, ic.pal);
      ctx.globalAlpha = 1;
      if (st.state === 'done' || st.state === 'verified') drawRows(STAR, Math.round(s.x + w / 2 - 2 * u), Math.round(s.y - h - 3 * u), u, { k: '#1b1f3b', y: st.state === 'verified' ? '#ffcf4a' : '#f4e9d0' });
      if (st.quest) bang(s.x, s.y - h - 4 * u, t, u);
      plate(st.name || d.name, s.x, s.y + 3, d.id === selectedId ? '#ffcf4a' : st.state === 'locked' ? '#8f8aa8' : '#cfe8d6', cur.scale >= 1.6 ? '외딴 명소' : null);
    });
  }
  // 느낌표 (퀘스트 목표)
  const BANG = ['.kkk.', '.kyk.', '.kyk.', '.kyk.', '.kkk.', '.....', '.kkk.', '.kyk.', '.kkk.'];
  function bang(x, y, t, u) { drawRows(BANG, Math.round(x - 2.5 * u), Math.round(y - 9 * u - (Math.floor(t / 250) % 2) * u), u, { k: '#1b1f3b', y: '#ffe14a' }); }
  // 주인공 (외곽선 있는 16비트 미니)
  const HERO16 = ['..hhh..', '.hhhhh.', '.hsesh.', '..sss..', '.cwwwc.', 'cwwbwwc', '.cwwwc.', '..p.p..', '..k.k..'];
  function heroAt(x, y, u, t, walking) {
    const f = walking ? Math.floor(t / 140) % 2 : 0;
    const rows = HERO16.slice(); if (f) { rows[7] = '.p...p.'; rows[8] = '.k...k.'; }
    const pal = { h: '#6b3f22', s: '#f2c49b', e: '#1b1f3b', c: H.cape ? H.cape() : '#c8312b', w: '#f1ece0', b: '#8a5a2b', p: '#3b3346', k: '#3b3346' };
    const ox = Math.round(x - 3.5 * u), oy = Math.round(y - 9 * u + (walking ? 0 : (Math.floor(t / 450) % 2) * Math.max(1, u / 2)));
    ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.fillRect(Math.round(x - 3 * u), Math.round(y), 6 * u, u);
    const O = '#1a1426';
    rows.forEach((row, j) => { for (let i = 0; i < row.length; i++) if (pal[row[i]]) { ctx.fillStyle = O; ctx.fillRect(ox + (i - 1) * u, oy + j * u, u * 3, u); ctx.fillRect(ox + i * u, oy + (j - 1) * u, u, u * 3); } });
    drawRows(rows, ox, oy, u, pal);
  }
  const villageDone = (v) => v.spots.every((id) => { const s = sv(id); return !s.show || s.state === 'done' || s.state === 'verified' || s.state === 'locked'; }) && v.spots.some((id) => ['done', 'verified'].includes(sv(id).state));

  function drawWorld(t) {
    if (dirty || anim) { compose(t); dirty = false; }
    wl.clearRect(0, 0, WORLD.W, WORLD.H);
    { const ph = Math.floor(t / 320); wl.fillStyle = '#e9fbff';
      WORLD.foam.forEach((i) => { const x = i % WORLD.W, y = (i / WORLD.W) | 0; if ((x + y + ph) % 7 === 0) wl.fillRect(x, y, 1, 1); }); }
    wl.save();
    clouds.forEach((c) => {
      const x = ((c.x + t * c.v) % (WORLD.W + 120)) - 60;
      wl.fillStyle = 'rgba(205,210,235,.16)';
      for (let k = 0; k < 4; k++) { wl.beginPath(); wl.arc(x + k * c.r * 0.5, c.y + (k % 2) * c.r * 0.25, c.r * (0.55 + (k % 3) * 0.15), 0, Math.PI * 2); wl.fill(); }
    });
    wl.globalCompositeOperation = 'destination-in'; wl.drawImage(fogMask, 0, 0); wl.restore();
    blit(comp, worldLife);
    worldFx(t);
    drawRemote(t);
    CHAPTERS.forEach((c) => {
      if (isOpen(c.id) && !(anim && anim.regions.has(c.id))) return;
      const p = wproj(c.label[1], c.label[0]), s = toScreen(p.x, p.y);
      const big = Math.max(14, Math.min(26, 10 + cur.scale * 6));
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = `${big}px Galmuri14, Galmuri11, monospace`;
      ctx.fillStyle = 'rgba(14,16,36,.55)'; ctx.fillText(`${c.name} ???`, s.x + 2, s.y + 2);
      ctx.fillStyle = 'rgba(244,233,208,.85)'; ctx.fillText(`${c.name} ???`, s.x, s.y);
      ctx.font = `${Math.round(big * 0.6)}px Galmuri11, monospace`;
      ctx.fillStyle = 'rgba(214,207,234,.75)'; ctx.fillText(`🔒 아직 알 수 없는 땅`, s.x, s.y + big * 0.95);
    });
    const u = cur.scale < 1.2 ? 2 : 3;
    const taken = [];
    const vis = visibleVillages();
    vis.forEach((v) => {
      const p = wproj(v.at[1], v.at[0]), s = toScreen(p.x, p.y);
      ctx.font = '12px Galmuri11, monospace';
      const w = ctx.measureText(vName(v)).width + 12, rect = { x: s.x - w / 2, y: s.y + 3, w, h: cur.scale >= 1.6 ? 30 : 18 };
      v._label = !taken.some((q) => rect.x < q.x + q.w + 2 && rect.x + rect.w + 2 > q.x && rect.y < q.y + q.h + 2 && rect.y + rect.h + 2 > q.y);
      if (v._label) taken.push(rect);
    });
    const pAt = H.playerAt ? H.playerAt() : null, pv = villageOf[pAt];
    const questV = H.questSpot ? villageOf[H.questSpot()] : null;
    vis.slice().reverse().forEach((v) => {
      const p = wproj(v.at[1], v.at[0]), s = toScreen(p.x, p.y), ic = ICONS[v.icon];
      const w = ic.rows[0].length * u, h = ic.rows.length * u, locked = v.ch > 1;
      ctx.globalAlpha = locked ? 0.6 : 1;
      drawRows(ic.rows, Math.round(s.x - w / 2), Math.round(s.y - h), u, ic.pal);
      ctx.globalAlpha = 1;
      if (!locked && villageDone(v)) drawRows(STAR, Math.round(s.x + w / 2 - 2 * u), Math.round(s.y - h - 3 * u), u, { k: '#1b1f3b', y: '#ffcf4a' });
      if (questV === v.id) bang(s.x - w / 2, s.y - h, t, u);
      if (pv === v.id) heroAt(s.x + w / 2 + 3 * u, s.y, 2, t, false);
      if (v._label) plate(vName(v), s.x, s.y + 3, locked ? '#8f8aa8' : '#f4e9d0', cur.scale >= 1.6 ? (locked ? '🔒 준비 중' : `${v.spots.length}곳`) : null);
    });
    if (REMOTE.some((d) => d.id === pAt)) { const d = destById[pAt], p = wproj(d.lat, d.lon), s = toScreen(p.x, p.y); heroAt(s.x + 9 * u, s.y, 2, t, false); }
  }
  const visibleVillages = () => VILLAGES.filter((v) => isOpen(v.ch) && !(anim && anim.regions.has(v.ch) && performance.now() - anim.start < 900));

  let follow = false;
  function ptOf(v, id) { return id === 'base' ? v.base : v.spots.find((s) => s.id === id); }
  function drawVillage(t) {
    const v = cur, lc = v.life.getContext('2d');
    lc.clearRect(0, 0, v.W, v.H);
    seaLife(lc, v, t, true);
    blit(v.canvas, v.life);
    const u = cur.scale < 2 ? 3 : 4;
    const items = [];
    v.spots.forEach((d) => {
      const st = sv(d.id); if (!st.show) return;
      items.push({ y: d.y + d.fy, draw: () => {
        const s = toScreen(d.x, d.y + d.fy), x = Math.round(s.x - 2.5 * u), y = Math.round(s.y - 13.5 * u);
        const locked = st.state === 'locked';
        drawRows(FLAG, x, y, u, { k: '#1b1f3b', f: locked ? '#8f8aa8' : CAT_COLOR[d.cat] || '#ffb38a', p: '#8a5a3b', s: 'rgba(0,0,0,.35)' });
        if (!locked && Math.floor(t / 300 + d.x) % 2) { ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(x + 3 * u, y + 2 * u, 4 * u, u); }
        if (locked) drawRows(['.kkk.', 'k...k', 'kkkkk', 'kyyyk', 'kkkkk'], x + 3 * u, y + u, u, { k: '#1b1f3b', y: '#d8d4e8' });
        else if (st.state === 'done' || st.state === 'verified') drawRows(STAR, x + 3 * u, y + u, u, { k: '#1b1f3b', y: st.state === 'verified' ? '#ffcf4a' : '#f4e9d0' });
        if (d.id === selectedId) { ctx.strokeStyle = '#ffcf4a'; ctx.lineWidth = 2; ctx.strokeRect(x - u, y - u, 13 * u, 16 * u); }
        if (st.quest) bang(x + 5 * u, y - u, t, u);
      } });
    });
    if (v.base) items.push({ y: v.base.y, draw: () => { if (sv('base').quest) { const s = toScreen(v.base.x, v.base.y); bang(s.x, s.y - 13 * cur.scale, t, u); } } });
    // 주인공
    let hp = null, walking = false;
    const wk = H.walk ? H.walk() : null;
    if (wk && villageOf[wk.from] === v.v.id && villageOf[wk.to] === v.v.id) {
      const a = ptOf(v, wk.from), b = ptOf(v, wk.to), e = wk.k < 0.5 ? 2 * wk.k * wk.k : 1 - (-2 * wk.k + 2) ** 2 / 2;
      hp = { x: a.x + (b.x - a.x) * e, y: a.y + (b.y - a.y) * e }; walking = true;
    } else { const at = H.playerAt && H.playerAt(), p = at && villageOf[at] === v.v.id ? ptOf(v, at) : null; if (p) hp = { x: p.x + (at === 'base' ? 0 : 4), y: p.y + 2 }; }
    if (hp) items.push({ y: hp.y + 0.5, draw: () => { const s = toScreen(hp.x, hp.y); heroAt(s.x, s.y, Math.max(2, u - 1), t, walking); } });
    if (walking && cur.scale > cur.minScale * 1.05) {
      const want = { x: VW / 2 - hp.x * cur.scale, y: VH / 2 - hp.y * cur.scale };
      cur.camX += (want.x - cur.camX) * 0.1; cur.camY += (want.y - cur.camY) * 0.1; clampCam();
    }
    items.sort((a, b) => a.y - b.y).forEach((o) => o.draw());
    v.spots.forEach((d) => { const st = sv(d.id); if (!st.show) return; const s = toScreen(d.x, d.y + d.fy); plate(st.name || d.name, s.x, s.y + 3, d.id === selectedId ? '#ffcf4a' : st.state === 'locked' ? '#8f8aa8' : '#f4e9d0'); });
    if (v.base) { const s = toScreen(v.base.x, v.base.y); plate('제주복진', s.x, s.y + 3, selectedId === 'base' ? '#ffcf4a' : '#ffb38a'); }
  }

  function blit(staticCv, lifeCv) {
    ctx.imageSmoothingEnabled = cur.scale * dpr < 1;
    const x = Math.round(cur.camX), y = Math.round(cur.camY), w = cur.W * cur.scale, h = cur.H * cur.scale;
    ctx.drawImage(staticCv, x, y, w, h);
    ctx.drawImage(lifeCv, x, y, w, h);
    ctx.imageSmoothingEnabled = false;
  }

  function frame(t) {
    requestAnimationFrame(frame);
    if (!viewEl || !(H.active && H.active())) return;
    if (!VW || VW !== viewEl.clientWidth || VH !== viewEl.clientHeight) resize();
    if (!VW) return;
    if (tween && tween.v === cur) {
      const k = Math.min(1, (t - tween.start) / tween.ms), e = 1 - (1 - k) ** 3, f = tween.from, to = tween.to;
      cur.scale = f.s + (to.s - f.s) * e;
      cur.camX = VW / 2 - (f.cx + (to.cx - f.cx) * e) * cur.scale; cur.camY = VH / 2 - (f.cy + (to.cy - f.cy) * e) * cur.scale; clampCam();
      if (k >= 1) { const d = tween.done; tween = null; d && d(); }
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#1c5f96'; ctx.fillRect(0, 0, VW, VH);
    if (cur.kind === 'world') drawWorld(t); else drawVillage(t);
  }

  // ---------- 누르기 ----------
  let hoverId = null, selectedId = null, busy = false;
  function pick(sx, sy) {
    if (cur.kind === 'world') {
      let best = null, bd = 1e9;
      visibleVillages().forEach((v) => {
        const p = wproj(v.at[1], v.at[0]), s = toScreen(p.x, p.y);
        const dd = Math.hypot(sx - s.x, sy - (s.y - 6));
        if (dd < 32 && dd < bd) { bd = dd; best = { village: v }; }
      });
      if (isOpen(1)) remotes().forEach((d) => {
        const p = wproj(d.lat, d.lon), s = toScreen(p.x, p.y);
        const dd = Math.hypot(sx - s.x, sy - (s.y - 6));
        if (dd < 26 && dd < bd) { bd = dd; best = { id: d.id }; }
      });
      return best;
    }
    const u = cur.scale < 2 ? 3 : 4;
    let best = null, bd = 1e9;
    cur.spots.forEach((d) => {
      if (!sv(d.id).show) return;
      const s = toScreen(d.x, d.y + d.fy), dd = Math.hypot(sx - (s.x + 2 * u), (sy - (s.y - 6 * u)) * 0.75);
      if (dd < 10 * u && dd < bd) { bd = dd; best = { id: d.id }; }
    });
    if (cur.base) { const s = toScreen(cur.base.x, cur.base.y), dd = Math.hypot(sx - s.x, sy - (s.y - 5 * cur.scale)); if (dd < Math.max(28, 9 * cur.scale) && dd < bd) best = { id: 'base' }; }
    return best;
  }
  let lastTap = {};
  function tap(sx, sy) {
    const d = pick(sx, sy), now = performance.now();
    if (d && d.id && lastTap.id === d.id && now - lastTap.t < 450) { lastTap = {}; selectedId = d.id; H.onDouble && H.onDouble(d.id); return; }
    lastTap = { id: d && d.id, t: now };
    if (d && d.village) { if (d.village.ch > 1) { H.onLockedVillage && H.onLockedVillage(d.village); return; } enterVillage(d.village); return; }
    selectedId = d ? d.id : null;
    H.onSelect && H.onSelect(selectedId);
  }

  // ---------- 마을 들어가기 / 나오기 ----------
  const fadeTo = (on) => new Promise((res) => { fadeEl.classList.toggle('on', on); setTimeout(res, 220); });
  function setUI() {
    const inV = cur.kind === 'village';
    backEl.hidden = !canExit();
    placeEl.textContent = inV ? `📍 ${cur.v.name}` : '📍 제주 전체';
  }
  function useVillage(v) {
    if (!villageCache.has(v.id)) villageCache.set(v.id, buildVillage(v));
    cur = villageCache.get(v.id);
    cur.minScale = fitScale(cur);
    if (!cur.seen) { cur.seen = true; cur.scale = cur.minScale; }
    cur.scale = Math.max(cur.scale, cur.minScale);
    clampCam();
  }
  async function enterVillage(v, opts = {}) {
    if (busy) return; busy = true; hoverId = null;
    if (!opts.instant && cur.kind === 'world') { const p = wproj(v.at[1], v.at[0]); await new Promise((res) => flyTo(p.x, p.y, Math.max(cur.scale * 2.5, 4), 420, res)); }
    if (!opts.instant) await fadeTo(true);
    useVillage(v);
    if (opts.focus) { const p = ptOf(cur, opts.focus); if (p) { cur.camX = VW / 2 - p.x * cur.scale; cur.camY = VH / 2 - p.y * cur.scale; clampCam(); } }
    selectedId = opts.select || null; setUI();
    if (!opts.instant) await fadeTo(false);
    busy = false;
    H.onSelect && H.onSelect(selectedId);
  }
  async function exitVillage(opts = {}) {
    if (busy || cur.kind !== 'village') return; busy = true; hoverId = null;
    const v = cur.v;
    const quick = opts.instant || !VW;
    if (!quick) await fadeTo(true);
    cur = WORLD;
    const p = wproj(v.at[1], v.at[0]);
    cur.scale = Math.min(MAX_SCALE.world, 4); cur.camX = VW / 2 - p.x * cur.scale; cur.camY = VH / 2 - p.y * cur.scale; clampCam();
    selectedId = null; setUI();
    if (!quick) await fadeTo(false);
    flyTo(opts.cx || p.x, opts.cy || p.y, Math.max(cur.minScale, opts.scale || 1.6), 450);
    busy = false;
    H.onSelect && H.onSelect(null);
  }

  // 안개 걷기 (n장까지 열기)
  function setLevel(n, animate) {
    const prev = level; level = n;
    const regions = new Set();
    for (let r = prev + 1; r <= n; r++) regions.add(r);
    anim = animate && n > prev ? { regions, start: performance.now() } : null;
    dirty = true;
  }

  // 그 장소가 있는 곳을 보여 주기 (마을이면 마을로, 외딴 명소면 섬 지도로)
  async function show(id, opts = {}) {
    resize();
    if (!VW || !(H.active && H.active())) opts = { ...opts, instant: true };
    const vid = villageOf[id];
    if (vid) {
      if (cur.kind === 'village' && cur.v.id === vid) { selectedId = opts.select ? id : selectedId; const p = ptOf(cur, id); if (p && cur.scale > cur.minScale * 1.05) flyTo(p.x, p.y, cur.scale, 400); H.onSelect && opts.select && H.onSelect(id); return; }
      await enterVillage(villageById2[vid], { instant: !!opts.instant, focus: id, select: opts.select ? id : null });
      return;
    }
    const d = destById[id]; if (!d) return;
    if (cur.kind === 'village') { const p = wproj(d.lat, d.lon); await exitVillage({ cx: p.x, cy: p.y, scale: 2.2, instant: opts.instant }); }
    else { const p = wproj(d.lat, d.lon); flyTo(p.x, p.y, Math.max(cur.scale, 2.2), 450); }
    selectedId = opts.select ? id : null;
    H.onSelect && opts.select && H.onSelect(id);
  }
  async function openWorld(scale = 1.4) {
    if (cur.kind === 'village') await exitVillage({ scale });
    else { const c = centerView(); flyTo(c.x, c.y, scale, 450); }
    setUI();
  }

  function init(o) {
    viewEl = o.view; cv = o.canvas; ctx = cv.getContext('2d'); fadeEl = o.fade; backEl = o.back; placeEl = o.place; H = o.hooks;
    bindInput();
    backEl.onclick = () => exitVillage();
    o.zoomIn.onclick = () => { const c = centerView(); flyTo(c.x, c.y, cur.scale * 1.6, 250); };
    o.zoomOut.onclick = () => {
      if (canExit() && cur.scale <= cur.minScale * 1.001) { exitVillage(); return; }
      const c = centerView(); flyTo(c.x, c.y, cur.scale / 1.6, 250);
    };
    o.zoomMe.onclick = () => { const at = H.playerAt(); if (at) show(at); };
    window.addEventListener('resize', resize);
    resize();
    WORLD.scale = WORLD.minScale || 1; clampCam(WORLD);
    requestAnimationFrame(frame);
  }
  // 장소가 지금 화면 어디에 있는지 (말풍선 위치용)
  function screenOf(id) {
    if (!id || !VW) return null;
    if (cur.kind === 'village') {
      const p = ptOf(cur, id); if (!p) return null;
      return toScreen(p.x, p.y + (p.fy || 0));
    }
    if (!REMOTE_IDS.includes(id)) return null;
    const d = destById[id], p = wproj(d.lat, d.lon); return toScreen(p.x, p.y);
  }
  return {
    init, show, openWorld, screenOf, setLevel, resize, refresh: setUI,
    villageOf: (id) => villageOf[id] || null,
    mode: () => (cur.kind === 'world' ? 'world' : cur.v.id),
    select: (id) => { selectedId = id; },
    get busy() { return busy; },
  };
})();
