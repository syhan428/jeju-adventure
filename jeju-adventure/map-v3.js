// 지도 시안 v3: 판타지 RPG 월드맵 일러스트 느낌의 제주.
// 장(챕터)마다 다른 색 지형 + 절벽 두께 + 한라산 눈 + 오름·폭포·마을.
// 마을 근처에 마우스를 올리면 그 주변이 밝게 빛나고(바닥 고리·반짝이), 누르면 마을 상세 지도로 확대.
(() => {
  'use strict';

  // ---------- 좌표 ----------
  const PX = 24, LON0 = 126.10, LAT0 = 33.62, KX = 92.95, KY = 110.57;
  const W = 2010, H = 1250, MW = W >> 1, MH = H >> 1;
  const proj = (lon, lat) => ({ x: (lon - LON0) * KX * PX, y: (LAT0 - lat) * KY * PX });
  const S = proj(SUMMIT.lon, SUMMIT.lat);

  // ---------- 도구 ----------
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
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const mix = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t];
  const rgb = (c, k = 1) => `rgb(${clamp(c[0] * k, 0, 255) | 0},${clamp(c[1] * k, 0, 255) | 0},${clamp(c[2] * k, 0, 255) | 0})`;
  function rng(seed) { return () => (seed = (seed * 16807) % 2147483647) / 2147483647; }
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const angDiff = (a, b) => ((a - b + 540) % 360) - 180;

  // ---------- 구역(장) ----------
  const REG = { 1: [134, 200, 80], 2: [218, 148, 76], 3: [66, 164, 104], 4: [228, 194, 98] };
  const TREE_COL = { 1: [[70, 150, 62], [44, 112, 52]], 2: [[196, 140, 60], [138, 92, 44]], 3: [[46, 140, 78], [26, 98, 58]], 4: [[150, 160, 60], [102, 116, 44]] };
  const BOUNDS = [[15, 4, 1], [71.5, 1, 2], [140, 2, 3], [262, 3, 4]];
  const wig = (x, y) => (fbm(x / 260, y / 260, 7) - 0.5) * 24;
  const azOf = (x, y) => { let a = Math.atan2(x - S.x, -(y - S.y)) * 180 / Math.PI; if (a < 0) a += 360; return a; };
  function regionAt(a) { a = ((a % 360) + 360) % 360; if (a >= 15 && a < 71.5) return 1; if (a >= 71.5 && a < 140) return 2; if (a >= 140 && a < 262) return 3; return 4; }
  function regionColor(a) {
    for (const [b, p, q] of BOUNDS) { const d = angDiff(a, b); if (Math.abs(d) < 5) return mix(REG[p], REG[q], (d + 5) / 10); }
    return REG[regionAt(a)];
  }
  // 한라산 높이 (섬이 동서로 길쭉해서 타원)
  function elev(x, y) {
    const dx = (x - S.x) / PX, dy = (y - S.y) / PX;
    const ed = Math.sqrt((dx / 2.15) ** 2 + dy * dy);
    return clamp(1 - ed / 15.5, 0, 1);
  }
  const regionOf = (x, y) => (elev(x, y) > 0.62 ? 5 : regionAt(azOf(x, y) + wig(x, y)));

  // ---------- 해안선 ----------
  const coast = new Path2D();
  JEJU_COAST.forEach((ring) => ring.forEach(([lon, lat], i) => { const p = proj(lon, lat); i ? coast.lineTo(p.x, p.y) : coast.moveTo(p.x, p.y); }));
  coast.closePath();

  // ---------- 마을 구성 (게임과 같게) ----------
  const VSPOTS = {
    'v-hamdeok': ['base', 'hamdeok', 'seoubong', 'bukchon', 'olle19', 'uofn', 'dongbaek'],
    'v-gimnyeong': ['gimnyeong', 'olle20', 'manjang'],
    'v-woljeong': ['woljeong', 'sehwa'],
    'v-gujwa': ['bijarim', 'darangshi', 'akkeun', 'yongnuni'],
  };
  const DEST = {};
  [...SPOTS, ...MORE_SPOTS, BASE, HOME].forEach((d) => { DEST[d.id] = d; });
  VILLAGES.forEach((v) => {
    v.spotList = (VSPOTS[v.id] || v.spots).map((id) => DEST[id]).filter(Boolean);
    v.p = proj(v.at[0], v.at[1]);
  });
  const ICON = { village: '🏘️', beach: '🏖️', oreum: '⛰️', mountain: '🗻' };
  const CAT = { sea: ['#2f8fd8', '🌊'], oreum: ['#4f9e3a', '⛰️'], olle: ['#e0852e', '🥾'], forest: ['#2b7d4a', '🌲'], food: ['#c9473a', '🍊'], village: ['#8a5ad0', '🏠'] };

  // =====================================================================
  //  1) 지형 굽기 (반 해상도 픽셀 계산 → 확대)
  // =====================================================================
  function maskOf(blur) {
    const c = mk(MW, MH), g = c.getContext('2d');
    g.scale(0.5, 0.5); g.fillStyle = '#fff'; g.fill(coast);
    if (!blur) return g.getImageData(0, 0, MW, MH).data;
    const d = mk(MW, MH), h = d.getContext('2d');
    h.fillStyle = '#000'; h.fillRect(0, 0, MW, MH);
    h.filter = `blur(${blur}px)`; h.drawImage(c, 0, 0);
    return h.getImageData(0, 0, MW, MH).data;
  }
  const land = maskOf(0), edgeB = maskOf(2.5), seaB = maskOf(16);
  const isLand = (x, y) => { const i = ((y >> 1) * MW + (x >> 1)) * 4 + 3; return x >= 0 && y >= 0 && x < W && y < H && land[i] > 128; };
  const inland = (x, y) => { if (x < 0 || y < 0 || x >= W || y >= H) return 0; return edgeB[((y >> 1) * MW + (x >> 1)) * 4] / 255; };

  const regionMap = new Uint8Array(MW * MH);
  const seaImg = new ImageData(MW, MH), landImg = new ImageData(MW, MH);
  const L = [-0.7071, -0.7071];
  for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
    const i = y * MW + x, o = i * 4, wx = x * 2, wy = y * 2;
    const az = azOf(wx, wy) + wig(wx, wy);
    const e = elev(wx, wy);
    regionMap[i] = e > 0.62 ? 5 : regionAt(az);
    if (land[o + 3] > 128) {
      const n = fbm(wx / 90, wy / 90, 3), n2 = fbm((wx - 7) / 90, (wy - 7) / 90, 3);
      let c = regionColor(az);
      // 돌담 밭 조각보 (낮은 땅)
      if (e < 0.34) { const k = hash(Math.floor((wx + wy * 0.32) / 34), Math.floor((wy - wx * 0.2) / 26), 9); c = mix(c, k > 0.5 ? [c[0] * 1.08, c[1] * 1.08, c[2] * 0.9] : [c[0] * 0.9, c[1] * 0.95, c[2] * 0.85], 0.55); }
      const es = Math.pow(e, 1.25) + (n - 0.5) * 0.07;
      c = mix(c, [48, 116, 66], smooth(0.36, 0.52, es));
      c = mix(c, [132, 126, 120], smooth(0.7, 0.79, es));
      c = mix(c, [244, 247, 252], smooth(0.85, 0.9, es));
      // 빛: 북서쪽에서
      const dx = wx - S.x, dy = wy - S.y, dl = Math.hypot(dx, dy) || 1;
      const slope = 4 * e * (1 - e) * (e > 0.05 ? 1 : 0);
      let k = 1 + ((dx / dl) * L[0] + (dy / dl) * L[1]) * 0.28 * slope + (n - n2) * 1.9 + (n - 0.5) * 0.18;
      // 해안: 모래 / 검은 현무암
      const ev = edgeB[o] / 255;
      if (ev < 0.84) {
        const b = smooth(0.84, 0.5, ev), basalt = fbm(wx / 150, wy / 150, 11) > 0.56;
        c = mix(c, basalt ? [78, 72, 80] : [240, 224, 174], b); k = mix([k, 0, 0], [1 + (n - n2) * 1.2, 0, 0], b)[0];
      }
      landImg.data[o] = clamp(c[0] * k, 0, 255); landImg.data[o + 1] = clamp(c[1] * k, 0, 255); landImg.data[o + 2] = clamp(c[2] * k, 0, 255); landImg.data[o + 3] = 255;
    }
    // 바다 (섬 밑까지 다 칠함)
    const sd = seaB[o] / 255;
    let c = mix([26, 88, 170], [52, 156, 214], smooth(0.0, 0.18, sd));
    c = mix(c, [104, 220, 222], smooth(0.16, 0.42, sd));
    let k = 0.93 + fbm(wx / 70, wy / 210, 5) * 0.14;
    for (const band of [0.07, 0.17, 0.3]) if (Math.abs(sd - band) < 0.008 + band * 0.02) k += 0.2;
    seaImg.data[o] = clamp(c[0] * k, 0, 255); seaImg.data[o + 1] = clamp(c[1] * k, 0, 255); seaImg.data[o + 2] = clamp(c[2] * k, 0, 255); seaImg.data[o + 3] = 255;
  }
  const half = (img) => { const c = mk(MW, MH); c.getContext('2d').putImageData(img, 0, 0); return c; };

  // =====================================================================
  //  2) 바탕 그림 완성 (절벽·장식)
  // =====================================================================
  const base = mk(W, H), b = base.getContext('2d');
  b.imageSmoothingQuality = 'high';
  b.drawImage(half(seaImg), 0, 0, W, H);
  // 절벽 두께 + 파도 거품
  b.save(); b.translate(0, 13); b.strokeStyle = 'rgba(240,252,255,.75)'; b.lineWidth = 7; b.stroke(coast); b.restore();
  b.save(); b.translate(0, 12); b.fillStyle = '#3e2c22'; b.fill(coast); b.restore();
  b.save(); b.translate(0, 7); b.fillStyle = '#7a5538'; b.fill(coast); b.restore();
  b.save(); b.translate(0, 3); b.fillStyle = '#a3784f'; b.fill(coast); b.restore();
  b.drawImage(half(landImg), 0, 0, W, H);
  b.strokeStyle = '#2a2030'; b.lineWidth = 2.5; b.stroke(coast);

  const R = rng(20261217);
  const deco = [];   // y 순서로 그릴 것들
  const O = 'rgba(30,24,30,.7)';
  const circle = (c, x, y, r) => { c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill(); };

  // 구역 경계 (점선, 지형 색 경계와 맞춤)
  b.save(); b.clip(coast);
  b.setLineDash([10, 9]); b.lineWidth = 3; b.strokeStyle = 'rgba(70,44,30,.42)';
  for (const [B] of BOUNDS) {
    b.beginPath(); let started = false;
    for (let r = 4; r < 46; r += 0.5) {
      let a = B;
      for (let it = 0; it < 4; it++) { const rad = a * Math.PI / 180; const x = S.x + Math.sin(rad) * r * PX * 2.15, y = S.y - Math.cos(rad) * r * PX; a = B - wig(x, y); }
      const rad = a * Math.PI / 180, x = S.x + Math.sin(rad) * r * PX * 2.15, y = S.y - Math.cos(rad) * r * PX;
      if (elev(x, y) > 0.58) continue;
      started ? b.lineTo(x, y) : b.moveTo(x, y); started = true;
    }
    b.stroke();
  }
  b.restore(); b.setLineDash([]);

  // 강·폭포 (남쪽)
  [['jeongbang', 4.5], ['cheonjiyeon', 6], ['soesokkak', 7], [[126.30, 33.27], 4]].forEach(([id, len], j) => {
    const d = typeof id === 'string' ? DEST[id] : { lon: id[0], lat: id[1] };
    const end = proj(d.lon, d.lat), dx = S.x - end.x, dy = S.y - end.y, dl = Math.hypot(dx, dy);
    const pts = [];
    for (let s = 0; s <= 1.0001; s += 0.05) { const w = Math.sin(s * 9 + j) * 14 * (1 - s); pts.push([end.x + dx / dl * len * PX * (1 - s) + (-dy / dl) * w, end.y + dy / dl * len * PX * (1 - s) + (dx / dl) * w]); }
    const line = (col, wd) => { b.strokeStyle = col; b.lineWidth = wd; b.lineCap = 'round'; b.lineJoin = 'round'; b.beginPath(); pts.forEach(([x, y], i) => (i ? b.lineTo(x, y) : b.moveTo(x, y))); b.stroke(); };
    line('#245f8a', 8); line('#58b9ea', 4.5); line('rgba(220,248,255,.8)', 1.2);
    b.fillStyle = 'rgba(255,255,255,.85)'; b.fillRect(end.x - 3, end.y - 2, 6, 11);
    b.fillStyle = 'rgba(255,255,255,.6)'; circle(b, end.x, end.y + 11, 6);
  });

  // 숲 (나무)
  const towns = TOWNS.map(([lon, lat, n]) => ({ ...proj(lon, lat), n }));
  const forestGeo = FORESTS_GEO.map(([lon, lat, r]) => ({ ...proj(lon, lat), r: r * PX }));
  const nearTown = (x, y) => towns.some((t) => Math.hypot(t.x - x, t.y - y) < 10 + Math.sqrt(t.n) * 6);
  for (let k = 0; k < 16000; k++) {
    const x = R() * W, y = R() * H;
    if (!isLand(x | 0, y | 0) || inland(x | 0, y | 0) < 0.9 || nearTown(x, y)) continue;
    const e = elev(x, y), reg = regionOf(x, y);
    let p = 0;
    if (e > 0.36 && e < 0.7) p = 0.55;
    else if (forestGeo.some((f) => Math.hypot(f.x - x, f.y - y) < f.r)) p = 0.85;
    else if (fbm(x / 160, y / 160, 21) > 0.62) p = 0.35;
    else if (reg === 3 && fbm(x / 90, y / 90, 23) > 0.6) p = 0.4;
    if (R() > p) continue;
    if (e > 0.5) deco.push({ y, f: () => conifer(b, x, y, 7 + R() * 4) });
    else {
      const [col, dark] = TREE_COL[reg === 5 || (reg === 2 && R() < 0.55) ? 1 : reg];
      const fruit = (reg === 3 || reg === 2) && e < 0.3 && fbm(x / 120, y / 120, 31) > 0.55;
      const r = 4.5 + R() * 3;
      deco.push({ y, f: () => tree(b, x, y, r, fruit ? [60, 140, 60] : col, fruit ? [36, 100, 44] : dark, fruit) });
    }
  }
  function tree(c, x, y, r, col, dark, fruit) {
    c.fillStyle = 'rgba(20,30,20,.25)'; c.beginPath(); c.ellipse(x + r * 0.4, y + r * 0.85, r, r * 0.42, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#5a3b22'; c.fillRect(x - 1, y, 2, r * 0.8);
    c.fillStyle = rgb(dark); circle(c, x, y, r);
    c.fillStyle = rgb(col); circle(c, x - r * 0.15, y - r * 0.18, r * 0.8);
    c.fillStyle = rgb(col, 1.25); circle(c, x - r * 0.38, y - r * 0.42, r * 0.34);
    c.strokeStyle = O; c.lineWidth = 1; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.stroke();
    if (fruit) { c.fillStyle = '#ff9a1f'; [[0.3, 0.1], [-0.35, 0.3], [0.05, -0.4]].forEach(([a, d]) => circle(c, x + a * r, y + d * r, 1.3)); }
  }
  function conifer(c, x, y, h) {
    c.fillStyle = 'rgba(20,30,20,.25)'; c.beginPath(); c.ellipse(x + 3, y + 1, h * 0.55, h * 0.2, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#4a3020'; c.fillRect(x - 1, y - 2, 2, 3);
    for (let k = 0; k < 2; k++) {
      const top = y - h + k * h * 0.35, wd = h * (0.42 + k * 0.12);
      c.fillStyle = k ? '#1f5a3a' : '#2c7348'; c.beginPath(); c.moveTo(x, top); c.lineTo(x + wd, top + h * 0.62); c.lineTo(x - wd, top + h * 0.62); c.closePath(); c.fill();
      c.strokeStyle = O; c.lineWidth = 1; c.stroke();
    }
  }

  // 오름
  const OREUMS = [[126.677, 33.549, 15], [126.809, 33.478, 17], [126.832, 33.459, 13], [126.8125, 33.473, 11], [126.783, 33.394, 14],
    [126.357, 33.366, 15], [126.545, 33.517, 10], [126.29, 33.203, 13], [126.745, 33.44, 12], [126.70, 33.40, 11], [126.40, 33.32, 12]];
  OREUMS.forEach(([lon, lat, s]) => { const p = proj(lon, lat); deco.push({ y: p.y, f: () => oreum(b, p.x, p.y, s * 1.4, regionOf(p.x, p.y)) }); });
  for (let k = 0, n = 0; k < 3000 && n < 42; k++) {
    const x = R() * W, y = R() * H, a = azOf(x, y);
    if (!isLand(x | 0, y | 0) || inland(x | 0, y | 0) < 0.95 || elev(x, y) > 0.45 || nearTown(x, y)) continue;
    const east = a > 20 && a < 150;
    if (!east && R() > 0.25) continue;
    n++; const s = 10 + R() * 9;
    deco.push({ y, f: () => oreum(b, x, y, s, regionOf(x, y)) });
  }
  function oreum(c, x, y, s, reg) {
    const col = reg === 2 ? [196, 136, 70] : reg === 4 ? [176, 170, 78] : reg === 3 ? [70, 150, 86] : [108, 178, 72];
    c.fillStyle = 'rgba(20,30,20,.28)'; c.beginPath(); c.ellipse(x + s * 0.25, y + 1, s * 1.05, s * 0.28, 0, 0, Math.PI * 2); c.fill();
    const path = new Path2D();
    path.moveTo(x - s, y);
    path.bezierCurveTo(x - s * 0.6, y - s * 0.12, x - s * 0.48, y - s * 0.7, x, y - s * 0.72);
    path.bezierCurveTo(x + s * 0.48, y - s * 0.7, x + s * 0.6, y - s * 0.12, x + s, y);
    path.closePath();
    const g = c.createLinearGradient(x - s, 0, x + s, 0);
    g.addColorStop(0, rgb(col, 1.3)); g.addColorStop(0.45, rgb(col)); g.addColorStop(1, rgb(col, 0.62));
    c.fillStyle = g; c.fill(path);
    c.fillStyle = rgb(col, 0.55); c.beginPath(); c.ellipse(x + s * 0.04, y - s * 0.66, s * 0.3, s * 0.08, 0, 0, Math.PI * 2); c.fill();
    c.strokeStyle = O; c.lineWidth = 1.4; c.stroke(path);
    c.strokeStyle = rgb(col, 0.75); c.lineWidth = 1;
    for (let k = -2; k <= 2; k++) { c.beginPath(); c.moveTo(x + k * s * 0.28, y - s * 0.5 + Math.abs(k) * s * 0.12); c.lineTo(x + k * s * 0.38, y - s * 0.12); c.stroke(); }
  }
  // 성산일출봉 (왕관 모양)
  { const p = proj(126.9425, 33.4586), s = 34;
    deco.push({ y: p.y, f: () => {
      const c = b, x = p.x, y = p.y;
      c.fillStyle = 'rgba(20,30,20,.3)'; c.beginPath(); c.ellipse(x + 8, y + 2, s * 1.1, s * 0.3, 0, 0, Math.PI * 2); c.fill();
      const path = new Path2D(); path.moveTo(x - s, y); path.lineTo(x - s * 0.82, y - s * 0.55);
      for (let k = 0; k <= 10; k++) path.lineTo(x - s * 0.78 + k * s * 0.156, y - s * 0.72 - (k % 2 ? s * 0.12 : 0));
      path.lineTo(x + s * 0.82, y - s * 0.55); path.lineTo(x + s, y); path.closePath();
      const g = c.createLinearGradient(x - s, 0, x + s, 0); g.addColorStop(0, '#c9a46a'); g.addColorStop(0.5, '#9c7647'); g.addColorStop(1, '#5e4630');
      c.fillStyle = g; c.fill(path);
      c.fillStyle = '#6aae4a'; c.beginPath(); c.ellipse(x, y - s * 0.7, s * 0.66, s * 0.13, 0, 0, Math.PI * 2); c.fill();
      c.strokeStyle = 'rgba(60,40,24,.6)'; c.lineWidth = 1.2; for (let k = -3; k <= 3; k++) { c.beginPath(); c.moveTo(x + k * s * 0.22, y - s * 0.55); c.lineTo(x + k * s * 0.27, y - 2); c.stroke(); }
      c.strokeStyle = O; c.lineWidth = 1.6; c.stroke(path);
    } }); }
  // 산방산 (종 모양)
  { const p = proj(126.311, 33.239), s = 26;
    deco.push({ y: p.y, f: () => {
      const c = b, x = p.x, y = p.y;
      c.fillStyle = 'rgba(20,30,20,.3)'; c.beginPath(); c.ellipse(x + 8, y + 2, s * 1.1, s * 0.3, 0, 0, Math.PI * 2); c.fill();
      const path = new Path2D(); path.moveTo(x - s, y); path.bezierCurveTo(x - s * 1.0, y - s * 1.45, x + s * 1.0, y - s * 1.45, x + s, y); path.closePath();
      const g = c.createLinearGradient(x - s, 0, x + s, 0); g.addColorStop(0, '#b7b3a4'); g.addColorStop(0.5, '#878272'); g.addColorStop(1, '#55524a');
      c.fillStyle = g; c.fill(path);
      c.fillStyle = '#5c9a48'; c.beginPath(); c.ellipse(x - s * 0.1, y - s * 1.0, s * 0.42, s * 0.13, 0, 0, Math.PI * 2); c.fill();
      c.strokeStyle = O; c.lineWidth = 1.6; c.stroke(path);
    } }); }

  // 마을 집들
  const ROOFS = ['#d9653b', '#3b7fd9', '#c84040', '#e0a43a', '#2f9a8a'];
  towns.forEach((t) => {
    const n = Math.min(14, 2 + Math.round(t.n / 3.5)), rad = 6 + Math.sqrt(t.n) * 3.4;
    for (let k = 0; k < n; k++) {
      const a = R() * Math.PI * 2, d = Math.sqrt(R()) * rad, x = t.x + Math.cos(a) * d * 1.3, y = t.y + Math.sin(a) * d * 0.8;
      if (!isLand(x | 0, y | 0)) continue;
      const roof = ROOFS[(R() * ROOFS.length) | 0];
      deco.push({ y, f: () => house(b, x, y, roof) });
    }
  });
  function house(c, x, y, roof) {
    c.fillStyle = 'rgba(20,30,20,.25)'; c.fillRect(x - 3, y, 10, 2);
    c.fillStyle = '#f3e6cc'; c.fillRect(x - 4.5, y - 5, 9, 5);
    c.fillStyle = roof; c.beginPath(); c.moveTo(x - 6, y - 5); c.lineTo(x - 3.5, y - 9.5); c.lineTo(x + 3.5, y - 9.5); c.lineTo(x + 6, y - 5); c.closePath(); c.fill();
    c.strokeStyle = 'rgba(40,28,28,.8)'; c.lineWidth = 1; c.stroke(); c.strokeRect(x - 4.5, y - 5, 9, 5);
    c.fillStyle = '#5a3b2a'; c.fillRect(x - 1, y - 3, 2, 3);
  }

  // 한라산 백록담
  deco.push({ y: S.y, f: () => {
    const c = b, x = S.x, y = S.y;
    c.fillStyle = '#8f8a86'; c.beginPath(); c.ellipse(x, y, 30, 17, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#d8dde4'; c.beginPath(); c.ellipse(x - 2, y - 2, 25, 13, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#6d6a6a'; c.beginPath(); c.ellipse(x, y, 20, 10, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#4aa6d6'; c.beginPath(); c.ellipse(x + 2, y + 2, 11, 5, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = 'rgba(255,255,255,.7)'; c.fillRect(x - 2, y + 1, 5, 1);
    c.strokeStyle = O; c.lineWidth = 1.6; c.beginPath(); c.ellipse(x, y, 30, 17, 0, 0, Math.PI * 2); c.stroke();
  } });

  deco.sort((p, q) => p.y - q.y).forEach((d) => d.f());

  // 나침반
  { const x = W - 130, y = H - 120, r = 62;
    b.save(); b.translate(x, y);
    b.fillStyle = 'rgba(20,40,80,.35)'; circle(b, 4, 6, r * 0.75);
    b.strokeStyle = '#3a2a1e'; b.lineWidth = 2; b.fillStyle = '#e9d6a8'; b.beginPath(); b.arc(0, 0, r * 0.62, 0, Math.PI * 2); b.fill(); b.stroke();
    b.strokeStyle = '#a07a44'; b.beginPath(); b.arc(0, 0, r * 0.5, 0, Math.PI * 2); b.stroke();
    for (let k = 0; k < 8; k++) {
      const big = k % 2 === 0, len = big ? r : r * 0.55, a = k * Math.PI / 4;
      b.save(); b.rotate(a);
      b.fillStyle = big ? '#b5482f' : '#c9a46f'; b.beginPath(); b.moveTo(0, -len); b.lineTo(7, 0); b.lineTo(0, 0); b.fill();
      b.fillStyle = big ? '#7a2c1c' : '#8a6a3a'; b.beginPath(); b.moveTo(0, -len); b.lineTo(-7, 0); b.lineTo(0, 0); b.fill();
      b.restore();
    }
    b.fillStyle = '#3a2a1e'; b.font = 'bold 18px Galmuri11, serif'; b.textAlign = 'center'; b.textBaseline = 'middle';
    [['N', 0, -r - 12], ['S', 0, r + 12], ['E', r + 12, 0], ['W', -r - 12, 0]].forEach(([t, tx, ty]) => b.fillText(t, tx, ty));
    b.restore(); }

  // 장 구역 지도 (안개용)
  function regionMask(chs) {
    const img = new ImageData(MW, MH);
    for (let i = 0; i < MW * MH; i++) if (chs.includes(regionMap[i])) img.data[i * 4 + 3] = 255;
    const c = mk(MW, MH), g = c.getContext('2d'), raw = half(img);
    g.filter = 'blur(9px)'; g.drawImage(raw, 0, 0); return c;
  }

  // =====================================================================
  //  3) 화면
  // =====================================================================
  const view = document.getElementById('view'), cv = document.getElementById('screen'), ctx = cv.getContext('2d');
  const tip = document.getElementById('tip'), toastEl = document.getElementById('toast');
  const backBtn = document.getElementById('back'), placeEl = document.getElementById('place');
  let VW = 0, VH = 0, DPR = 1, fit = 1;
  const cam = { x: W / 2, y: H / 2, s: 1 };
  let tween = null, level = 1, fogMask = null, mode = 'world', curVillage = null;
  let hover = null, hoverK = 0, glowFor = null, mouse = null;

  function resize() {
    const r = view.getBoundingClientRect(); DPR = Math.min(2, window.devicePixelRatio || 1);
    VW = r.width; VH = r.height; cv.width = Math.round(VW * DPR); cv.height = Math.round(VH * DPR);
    const was = fit; fit = Math.min(VW / W, VH / H) * 1.02;
    if (mode === 'world' && (!was || was === 1 || Math.abs(cam.s - was) < 1e-6)) { cam.s = fit; cam.x = W / 2; cam.y = H / 2; }
    clampCam();
  }
  const toScreen = (x, y) => ({ x: (x - cam.x) * cam.s + VW / 2, y: (y - cam.y) * cam.s + VH / 2 });
  const toWorld = (x, y) => ({ x: (x - VW / 2) / cam.s + cam.x, y: (y - VH / 2) / cam.s + cam.y });
  function clampCam() {
    cam.s = clamp(cam.s, fit * 0.95, fit * 9);
    const hw = VW / 2 / cam.s, hh = VH / 2 / cam.s;
    cam.x = W / 2 * 2 > hw * 2 ? clamp(cam.x, Math.min(hw, W / 2), Math.max(W - hw, W / 2)) : W / 2;
    cam.y = clamp(cam.y, Math.min(hh, H / 2), Math.max(H - hh, H / 2));
  }
  function flyTo(x, y, s, dur = 650, done) { tween = { from: { ...cam }, to: { x, y, s }, start: performance.now(), dur, done }; }

  function setLevel(n) {
    level = n;
    document.querySelectorAll('[data-level]').forEach((btn) => btn.classList.toggle('on', +btn.dataset.level === n));
    const locked = [1, 2, 3, 4, 5].filter((c) => c > n);
    fogMask = locked.length ? regionMask(locked) : null;
    if (mode === 'village' && curVillage.ch > n) goWorld();
  }
  const isOpen = (v) => v.ch <= level;

  // 장 이름 깃발 자리 (마을 이름과 안 겹치게)
  const BANNER_AT = { 1: [126.735, 33.475], 2: [126.875, 33.385], 3: [126.47, 33.29], 4: [126.36, 33.395], 5: [SUMMIT.lon, SUMMIT.lat] };
  // ----- 움직이는 것들 -----
  const clouds = Array.from({ length: 9 }, (_, k) => ({ x: R() * W, y: k % 2 ? 40 + R() * 80 : H - 40 - R() * 90, r: 40 + R() * 40, v: 0.004 + R() * 0.006 }));
  const fogPuffs = Array.from({ length: 90 }, () => ({ x: R() * W, y: R() * H, r: 70 + R() * 90, v: 0.003 + R() * 0.006 }));
  const boats = HARBORS.map(([lon, lat], k) => { const p = proj(lon, lat), dx = p.x - S.x, dy = p.y - S.y, d = Math.hypot(dx, dy); return { x: p.x + dx / d * 40, y: p.y + dy / d * 34, k }; });
  const turbines = TURBINES_GEO.map(([lon, lat]) => proj(lon, lat));
  const sparkles = [];
  for (let k = 0; sparkles.length < 260 && k < 20000; k++) { const x = R() * W, y = R() * H; if (!isLand(x | 0, y | 0)) sparkles.push({ x, y, ph: R() * 6.28 }); }
  const fogCv = mk(MW, MH), fg = fogCv.getContext('2d');
  const glowCv = mk(10, 10), gg = glowCv.getContext('2d');

  function drawWorldLayer(t) {
    ctx.drawImage(base, 0, 0);
    // 바다 반짝이
    ctx.fillStyle = '#eafcff';
    sparkles.forEach((p) => { const a = Math.sin(t / 600 + p.ph); if (a > 0.75) ctx.fillRect(p.x, p.y, 3, 1.5); });
    // 풍력발전기
    turbines.forEach((p) => {
      ctx.strokeStyle = '#f4f4f4'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x, p.y - 20); ctx.stroke();
      for (let k = 0; k < 3; k++) { const a = t / 500 + k * 2.094; ctx.beginPath(); ctx.moveTo(p.x, p.y - 20); ctx.lineTo(p.x + Math.cos(a) * 10, p.y - 20 + Math.sin(a) * 10); ctx.stroke(); }
    });
    // 배
    boats.forEach((bt) => {
      const x = bt.x + Math.sin(t / 1800 + bt.k) * 6, y = bt.y + Math.sin(t / 500 + bt.k) * 1.5;
      ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.fillRect(x - 16, y + 3, 8, 1.5);
      ctx.fillStyle = '#6b4128'; ctx.beginPath(); ctx.moveTo(x - 9, y); ctx.lineTo(x + 9, y); ctx.lineTo(x + 6, y + 4); ctx.lineTo(x - 6, y + 4); ctx.fill();
      ctx.fillStyle = '#fff8e8'; ctx.beginPath(); ctx.moveTo(x, y - 14); ctx.lineTo(x + 7, y - 1); ctx.lineTo(x, y - 1); ctx.fill();
      ctx.fillStyle = '#d24a3a'; ctx.fillRect(x - 1, y - 16, 1.5, 15);
    });
    // 잠긴 장 안개
    if (fogMask) {
      fg.globalCompositeOperation = 'source-over'; fg.clearRect(0, 0, MW, MH);
      fg.fillStyle = "rgba(52,58,96,.42)"; fg.fillRect(0, 0, MW, MH);
      fogPuffs.forEach((p) => { const x = (((p.x + t * p.v * 20) % (W + 300)) - 150) / 2, y = p.y / 2, r = p.r * 0.9; const g = fg.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, "rgba(236,240,250,.55)"); g.addColorStop(0.6, "rgba(230,234,248,.25)"); g.addColorStop(1, "rgba(230,234,248,0)"); fg.fillStyle = g; fg.fillRect(x - r, y - r, r * 2, r * 2); });
      fg.globalCompositeOperation = 'destination-in'; fg.drawImage(fogMask, 0, 0);
      ctx.drawImage(fogCv, 0, 0, W, H);
    }
    // 가장자리 구름
    clouds.forEach((c) => {
      const x = ((c.x + t * c.v * 10) % (W + 300)) - 150;
      ctx.fillStyle = 'rgba(255,255,255,.82)';
      for (let k = 0; k < 4; k++) circle(ctx, x + k * c.r * 0.55, c.y + (k % 2) * c.r * 0.25, c.r * (0.5 + (k % 3) * 0.14));
    });
  }

  // 빛남: 주변을 밝게 + 금빛 + 바닥 고리 + 반짝이 올라오기
  function glow(sx, sy, R0, k, t) {
    if (k <= 0.01) return;
    const pulse = 0.82 + Math.sin(t / 260) * 0.18, Rr = R0 * (0.94 + 0.06 * Math.sin(t / 260));
    const size = Math.ceil(Rr * 2 * DPR);
    if (glowCv.width !== size) { glowCv.width = size; glowCv.height = size; }
    gg.globalCompositeOperation = 'source-over'; gg.clearRect(0, 0, size, size);
    gg.filter = 'brightness(1.5) saturate(1.35)';
    gg.drawImage(cv, (sx - Rr) * DPR, (sy - Rr) * DPR, size, size, 0, 0, size, size);
    gg.filter = 'none'; gg.globalCompositeOperation = 'destination-in';
    const m = gg.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    m.addColorStop(0, 'rgba(0,0,0,1)'); m.addColorStop(0.55, 'rgba(0,0,0,.85)'); m.addColorStop(1, 'rgba(0,0,0,0)');
    gg.fillStyle = m; gg.fillRect(0, 0, size, size);
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = k * pulse; ctx.drawImage(glowCv, (sx - Rr) * DPR, (sy - Rr) * DPR);
    ctx.restore();
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, Rr);
    g.addColorStop(0, `rgba(255,214,120,${0.42 * k * pulse})`); g.addColorStop(1, 'rgba(255,200,90,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(sx, sy, Rr, 0, Math.PI * 2); ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
    // 바닥 고리 (돌아가는 점선)
    ctx.globalAlpha = k;
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,236,160,.95)'; ctx.setLineDash([10, 7]); ctx.lineDashOffset = -t / 25;
    ctx.beginPath(); ctx.ellipse(sx, sy + 6, Rr * 0.62, Rr * 0.3, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]); ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(255,255,255,.6)';
    ctx.beginPath(); ctx.ellipse(sx, sy + 6, Rr * 0.5, Rr * 0.23, 0, 0, Math.PI * 2); ctx.stroke();
    // 반짝이
    for (let i = 0; i < 9; i++) {
      const ph = (t / 1600 + i / 9) % 1, a = i * 2.39 + 0.6;
      const x = sx + Math.cos(a) * Rr * 0.55, y = sy + 6 + Math.sin(a) * Rr * 0.26 - ph * Rr * 0.9;
      const s = 3.5 * (1 - ph) + 1;
      ctx.globalAlpha = k * (1 - ph);
      ctx.fillStyle = '#fff6c8'; ctx.beginPath(); ctx.moveTo(x, y - s * 2); ctx.lineTo(x + s * 0.5, y - s * 0.5); ctx.lineTo(x + s * 2, y); ctx.lineTo(x + s * 0.5, y + s * 0.5); ctx.lineTo(x, y + s * 2); ctx.lineTo(x - s * 0.5, y + s * 0.5); ctx.lineTo(x - s * 2, y); ctx.lineTo(x - s * 0.5, y - s * 0.5); ctx.fill();
    }
    ctx.restore();
  }

  function plate(text, x, y, color, sub) {
    ctx.font = '12px Galmuri11, monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const w = ctx.measureText(text).width + 14, h = sub ? 30 : 19;
    ctx.fillStyle = 'rgba(42,34,54,.9)'; ctx.fillRect(x - w / 2, y, w, h);
    ctx.strokeStyle = '#c9a46f'; ctx.lineWidth = 1.5; ctx.strokeRect(x - w / 2 + 1.5, y + 1.5, w - 3, h - 3);
    ctx.fillStyle = color; ctx.fillText(text, x, y + 10);
    if (sub) { ctx.font = '10px Galmuri11, monospace'; ctx.fillStyle = '#c9c2dd'; ctx.fillText(sub, x, y + 22); }
  }
  function banner(text, x, y, locked) {
    ctx.font = '14px Galmuri14, Galmuri11, monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const w = ctx.measureText(text).width + 30, h = 24;
    ctx.fillStyle = locked ? '#8d846f' : '#b6783e';
    [[-1], [1]].forEach(([d]) => { ctx.beginPath(); const ex = x + d * (w / 2 - 4); ctx.moveTo(ex, y + 4); ctx.lineTo(ex + d * 18, y + 4); ctx.lineTo(ex + d * 11, y + h / 2 + 4); ctx.lineTo(ex + d * 18, y + h + 4); ctx.lineTo(ex, y + h + 4); ctx.fill(); });
    ctx.fillStyle = locked ? '#cfc6ad' : '#f1dcae'; ctx.fillRect(x - w / 2, y, w, h);
    ctx.strokeStyle = '#3a2a1e'; ctx.lineWidth = 2; ctx.strokeRect(x - w / 2, y, w, h);
    ctx.fillStyle = locked ? '#5c5548' : '#4a2c18'; ctx.fillText(text, x, y + h / 2 + 1);
  }
  function badge(x, y, emoji, k, locked, t) {
    const sc = 1 + k * (0.22 + Math.sin(t / 160) * 0.04), lift = k * 5;
    const r = 15 * sc;
    ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.ellipse(x, y + 3, r * 0.9, r * 0.32, 0, 0, Math.PI * 2); ctx.fill();
    const cy = y - r - 4 - lift;
    ctx.fillStyle = locked ? '#9a95a6' : '#f6e7c1'; ctx.beginPath(); ctx.arc(x, cy, r, 0, Math.PI * 2); ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = locked ? '#6a6577' : k > 0.05 ? '#ffcf4a' : '#c9932e'; ctx.stroke();
    ctx.lineWidth = 1.5; ctx.strokeStyle = '#3a2a1e'; ctx.beginPath(); ctx.arc(x, cy, r + 2, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = locked ? '#6a6577' : '#c9932e'; ctx.beginPath(); ctx.moveTo(x - 5, cy + r - 1); ctx.lineTo(x, y - lift); ctx.lineTo(x + 5, cy + r - 1); ctx.fill();
    ctx.font = `${Math.round(16 * sc)}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.globalAlpha = locked ? 0.55 : 1; ctx.fillText(emoji, x, cy + 1); ctx.globalAlpha = 1;
    if (locked) { ctx.font = '12px sans-serif'; ctx.fillText('🔒', x + r * 0.75, cy - r * 0.6); }
    return cy;
  }

  function frame(t) {
    if (tween) {
      const k = clamp((t - tween.start) / tween.dur, 0, 1), e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
      cam.x = tween.from.x + (tween.to.x - tween.from.x) * e; cam.y = tween.from.y + (tween.to.y - tween.from.y) * e; cam.s = tween.from.s + (tween.to.s - tween.from.s) * e;
      if (k >= 1) { const d = tween.done; tween = null; clampCam(); d && d(); }
    }
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.fillStyle = '#1a58aa'; ctx.fillRect(0, 0, VW, VH);
    ctx.setTransform(DPR * cam.s, 0, 0, DPR * cam.s, DPR * (VW / 2 - cam.x * cam.s), DPR * (VH / 2 - cam.y * cam.s));
    drawWorldLayer(t);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

    hoverK += ((hover ? 1 : 0) - hoverK) * 0.2;
    if (hover) glowFor = hover;

    if (mode === 'world') {
      // 장 이름 깃발
      CHAPTERS.forEach((c) => {
        const at = BANNER_AT[c.id], p = proj(at[0], at[1]), s = toScreen(p.x, p.y); if (c.core) s.y += 44;
        const locked = c.id > level;
        banner(`${locked ? '🔒 ' : ''}${c.name} · ${c.title}`, s.x, s.y - 12, locked);
      });
      // 빛남 (뱃지보다 먼저)
      if (glowFor && glowFor.kind === 'v' && isOpen(glowFor.v)) { const s = toScreen(glowFor.v.p.x, glowFor.v.p.y); glow(s.x, s.y - 8, Math.max(105, 135 * cam.s), hoverK, t); }
      VILLAGES.slice().sort((p, q) => p.p.y - q.p.y).forEach((v) => {
        const s = toScreen(v.p.x, v.p.y), k = glowFor && glowFor.v === v ? hoverK : 0, locked = !isOpen(v);
        badge(s.x, s.y, ICON[v.icon], k, locked, t);
        plate(v.name, s.x, s.y + 6, locked ? '#a7a1b8' : k > 0.3 ? '#ffcf4a' : '#f4e9d0', k > 0.3 ? (locked ? `🔒 ${v.ch === 5 ? '최종장' : v.ch + '장'}에서 열려요` : `누르면 들어가기 · ${v.spotList.length}곳`) : null);
      });
      // 제목 리본
      ctx.save(); ctx.translate(16, 54);
      ctx.fillStyle = '#9a5a2c'; ctx.beginPath(); ctx.moveTo(-6, 6); ctx.lineTo(-6, 40); ctx.lineTo(14, 23); ctx.fill();
      ctx.fillStyle = '#c8823e'; ctx.fillRect(4, 0, 168, 40); ctx.strokeStyle = '#3a2a1e'; ctx.lineWidth = 2; ctx.strokeRect(4, 0, 168, 40);
      ctx.fillStyle = '#fff1d0'; ctx.font = '18px Galmuri14, Galmuri11, monospace'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText('제주 대모험', 18, 15);
      ctx.font = '10px Galmuri11, monospace'; ctx.fillStyle = '#ffe4a8'; ctx.fillText('JEJU ISLAND · 세계 지도', 18, 31);
      ctx.restore();
    } else {
      // 마을 상세: 바깥은 어둡게
      const c = toScreen(curVillage.p.x, curVillage.p.y), rr = 230 * cam.s / (fit * 3.2) * (fit * 3.2) / cam.s * cam.s;
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, VW, VH); ctx.arc(c.x, c.y, Math.max(VW, VH) * 0.55, 0, Math.PI * 2, true);
      const g = ctx.createRadialGradient(c.x, c.y, Math.max(VW, VH) * 0.3, c.x, c.y, Math.max(VW, VH) * 0.7);
      g.addColorStop(0, 'rgba(10,14,30,0)'); g.addColorStop(1, 'rgba(10,14,30,.55)');
      ctx.restore(); ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH); void rr;
      if (glowFor && glowFor.kind === 's') { const s = toScreen(glowFor.p.x, glowFor.p.y); glow(s.x, s.y - 6, 60, hoverK, t); }
      curVillage.spotList.map((d) => ({ d, p: proj(d.lon, d.lat) })).sort((p, q) => p.p.y - q.p.y).forEach(({ d, p }) => {
        const s = toScreen(p.x, p.y), k = glowFor && glowFor.d === d ? hoverK : 0;
        const [col, em] = d.id === 'base' ? ['#c9473a', '🍲'] : d.id === 'uofn' ? ['#8a5ad0', '🏫'] : CAT[d.cat] || CAT.village;
        pin(s.x, s.y, col, em, k);
        plate(d.name, s.x, s.y + 5, k > 0.3 ? '#ffcf4a' : '#f4e9d0', k > 0.3 ? '누르면 이동 (테스트)' : null);
      });
    }
    requestAnimationFrame(frame);
  }
  function pin(x, y, col, em, k) {
    const lift = k * 6, r = 13 * (1 + k * 0.2), cy = y - r - 10 - lift;
    ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.ellipse(x, y + 2, 8, 3, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, cy, r, Math.PI * 0.85, Math.PI * 2.15); ctx.lineTo(x, y - lift); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = k > 0.05 ? '#ffcf4a' : '#1a1426'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#fff6e0'; ctx.beginPath(); ctx.arc(x, cy, r * 0.68, 0, Math.PI * 2); ctx.fill();
    ctx.font = `${Math.round(r * 0.95)}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(em, x, cy + 1);
  }

  // ----- 고르기 -----
  function pick(sx, sy) {
    if (mode === 'world') {
      let best = null, bd = Infinity;
      VILLAGES.forEach((v) => {
        const s = toScreen(v.p.x, v.p.y);
        const d = Math.hypot(s.x - sx, (s.y - 18) - sy), area = Math.max(46, 70 * cam.s);
        if (d < area && d < bd) { bd = d; best = { kind: 'v', v }; }
      });
      return best;
    }
    let best = null, bd = 34;
    curVillage.spotList.forEach((d) => { const p = proj(d.lon, d.lat), s = toScreen(p.x, p.y), dd = Math.hypot(s.x - sx, (s.y - 20) - sy); if (dd < bd) { bd = dd; best = { kind: 's', d, p }; } });
    return best;
  }
  function setHover(h) {
    const same = h && hover && (h.v === hover.v && h.d === hover.d);
    if (!same) { if (h && !(hover)) hoverK = Math.min(hoverK, 0.2); hover = h; }
    view.classList.toggle('pointing', !!h);
    showTip();
  }
  function showTip() {
    if (!hover || !mouse || hover.kind === "v") { tip.hidden = true; return; }
    if (hover.kind === 'v') {
      const v = hover.v;
      tip.innerHTML = isOpen(v) ? `<b>${v.name}</b><span>${v.spotList.map((d) => d.name).join(' · ')}</span>` : `<b>🔒 ${v.name}</b><span>${v.ch === 5 ? '최종장' : v.ch + '장'}을 시작하면 열려요</span>`;
    } else tip.innerHTML = `<b>${hover.d.name}</b><span>${hover.d.summary || ''}</span>`;
    tip.hidden = false;
    const x = Math.min(VW - 240, mouse.x + 16), y = Math.min(VH - tip.offsetHeight - 6, mouse.y + 18);
    tip.style.left = x + 'px'; tip.style.top = y + 'px';
  }
  let toastT = 0;
  function toast(msg) { toastEl.textContent = msg; toastEl.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { toastEl.hidden = true; }, 1800); }

  function enterVillage(v) {
    mode = 'village'; curVillage = v; setHover(null); glowFor = null;
    const ps = v.spotList.map((d) => proj(d.lon, d.lat)), xs = ps.map((p) => p.x), ys = ps.map((p) => p.y);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    const s = clamp(Math.min(Math.max(120, VW - 240) / Math.max(1, x1 - x0), Math.max(120, VH - 260) / Math.max(1, y1 - y0)), fit * 2.5, fit * 9);
    flyTo((x0 + x1) / 2, (y0 + y1) / 2 + 8, s, 700);
    backBtn.hidden = false; placeEl.textContent = v.name;
  }
  function goWorld() {
    mode = 'world'; curVillage = null; setHover(null); glowFor = null;
    flyTo(W / 2, H / 2, fit, 600);
    backBtn.hidden = true; placeEl.textContent = '';
  }
  function activate(h, touch) {
    if (!h) { if (touch) setHover(null); return; }
    if (touch && !(hover && hover.v === h.v && hover.d === h.d)) { setHover(h); return; }   // 휴대폰: 첫 탭은 빛나기만
    if (h.kind === 'v') {
      if (!isOpen(h.v)) { toast(`🔒 ${h.v.name}은(는) ${h.v.ch === 5 ? '최종장' : h.v.ch + '장'}에서 열려요`); return; }
      enterVillage(h.v);
    } else toast(`🚶 ${h.d.name}(으)로 이동! (테스트)`);
  }

  // ----- 입력 -----
  const pts = new Map(); let drag = null, pinch = null;
  view.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button')) return;
    view.setPointerCapture(e.pointerId); pts.set(e.pointerId, { x: e.offsetX, y: e.offsetY });
    if (pts.size === 2) { const [a, c] = [...pts.values()]; pinch = { d: Math.hypot(a.x - c.x, a.y - c.y), s: cam.s }; drag = null; }
    else drag = { x: e.offsetX, y: e.offsetY, cx: cam.x, cy: cam.y, moved: 0, touch: e.pointerType !== 'mouse' };
  });
  view.addEventListener('pointermove', (e) => {
    if (e.target.closest('button')) return;
    const r = view.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    mouse = { x, y };
    if (pts.has(e.pointerId)) pts.set(e.pointerId, { x, y });
    if (pinch && pts.size === 2) { const [a, c] = [...pts.values()]; cam.s = pinch.s * Math.hypot(a.x - c.x, a.y - c.y) / pinch.d; clampCam(); return; }
    if (drag) {
      drag.moved = Math.max(drag.moved, Math.hypot(x - drag.x, y - drag.y));
      if (drag.moved > 5) { view.classList.add('dragging'); tween = null; cam.x = drag.cx - (x - drag.x) / cam.s; cam.y = drag.cy - (y - drag.y) / cam.s; clampCam(); return; }
    }
    if (e.pointerType === 'mouse' && !tween) setHover(pick(x, y)); else showTip();
  });
  const end = (e) => {
    pts.delete(e.pointerId); view.classList.remove('dragging');
    if (pinch) { if (pts.size < 2) pinch = null; drag = null; return; }
    if (drag && drag.moved <= 5) { const r = view.getBoundingClientRect(); mouse = { x: e.clientX - r.left, y: e.clientY - r.top }; activate(pick(mouse.x, mouse.y), drag.touch); }
    drag = null;
  };
  view.addEventListener('pointerup', end);
  view.addEventListener('pointercancel', (e) => { pts.delete(e.pointerId); drag = null; pinch = null; });
  view.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') { mouse = null; setHover(null); } });
  view.addEventListener('wheel', (e) => {
    e.preventDefault(); tween = null;
    const r = view.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top, before = toWorld(mx, my);
    cam.s *= e.deltaY < 0 ? 1.15 : 1 / 1.15; clampCam();
    const after = toWorld(mx, my); cam.x += before.x - after.x; cam.y += before.y - after.y; clampCam();
    if (mode === 'village' && cam.s <= fit * 1.05) goWorld();
  }, { passive: false });
  document.getElementById('zin').onclick = () => flyTo(cam.x, cam.y, Math.min(fit * 9, cam.s * 1.4), 250);
  document.getElementById('zout').onclick = () => { if (mode === 'village' && cam.s / 1.4 <= fit * 1.05) goWorld(); else flyTo(cam.x, cam.y, Math.max(fit, cam.s / 1.4), 250); };
  document.getElementById('zfit').onclick = () => (mode === 'village' ? goWorld() : flyTo(W / 2, H / 2, fit, 400));
  backBtn.onclick = goWorld;
  document.querySelectorAll('[data-level]').forEach((btn) => { btn.onclick = () => setLevel(+btn.dataset.level); });
  window.addEventListener('resize', resize);

  window.MAPV3 = { cam, enterVillage: (id) => enterVillage(VILLAGES.find((v) => v.id === id)), goWorld, hoverAt: (id) => { const v = VILLAGES.find((q) => q.id === id); hover = { kind: 'v', v }; }, toScreen, villages: VILLAGES };
  resize(); setLevel(1);
  requestAnimationFrame(frame);
})();
