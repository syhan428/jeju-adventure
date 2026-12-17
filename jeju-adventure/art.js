// 제주 어드벤쳐 - 도트 그래픽 (코드로 그리는 임시 아트, 나중에 실제 아트로 교체)
const ART = (() => {
  'use strict';

  const C = {
    deep: '#1c5f96', sea: '#2a86c4', sea2: '#3a9fd6', shallow: '#56c6e2', emerald: '#7fe0d6', foam: '#e9fbff',
    sand: '#f1dfa6', sandD: '#dcc487', rock: '#34333b', rockL: '#55545c',
    g1: '#7cc45a', g2: '#6db54e', g3: '#8ed36a', g4: '#5fa544', gD: '#4b8f3a',
    tD: '#22552f', tM: '#2f7039', tL: '#4b9445', tH: '#6cb557', trunk: '#6b4a2f',
    cedar: '#2a5e3b', cedarL: '#3e7a4a',
    road: '#dcc48f', roadD: '#bfa26c',
    stone: '#77727e', stoneD: '#4b4852',
    soil: '#a9774a', soilD: '#8e6038', crop: '#9fd067', cropD: '#7fb24f', radish: '#b8de80', radishD: '#98c562',
    wall: '#f4ecd8', door: '#5b3a24', win: '#7fc8f8',
    orange: '#ff9d2e', white: '#ffffff', ink: '#1b1f3b',
  };
  const ROOFS = [['#e0763a', '#b85a26'], ['#3f7fc9', '#2e5f99'], ['#d94f4f', '#a83838'], ['#4fa36b', '#367a4e'], ['#e8b84a', '#b88d2c']];

  // ---------- 기본 도구 ----------
  function mulberry(seed) {
    return () => {
      seed |= 0; seed = seed + 0x6D2B79F5 | 0;
      let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function hash(x, y, s) {
    let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 982451653)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  }
  function noise(x, y, s) {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const a = hash(xi, yi, s), b = hash(xi + 1, yi, s), c = hash(xi, yi + 1, s), d = hash(xi + 1, yi + 1, s);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  const R = (ctx, x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), w, h); };
  const P = (ctx, x, y, c) => R(ctx, x, y, 1, 1, c);
  function hexRgb(h) { const n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
  function plotLine(x0, y0, x1, y1, cb) {
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let err = dx + dy, i = 0;
    for (;;) {
      cb(x0, y0, i++);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; x0 += sx; }
      if (e2 <= dx) { err += dx; y0 += sy; }
    }
    return i;
  }
  // 도트 패턴 그리기: rows의 글자 → colors
  function sprite(ctx, x, y, rows, colors) {
    rows.forEach((row, j) => { for (let i = 0; i < row.length; i++) { const c = colors[row[i]]; if (c) P(ctx, x + i, y + j, c); } });
  }
  // 16비트: 둘레에 진한 외곽선을 두른 스프라이트
  function spriteO(ctx, x, y, rows, colors, o = "#1a1426") {
    rows.forEach((row, j) => { for (let i = 0; i < row.length; i++) if (colors[row[i]]) { P(ctx, x + i - 1, y + j, o); P(ctx, x + i + 1, y + j, o); P(ctx, x + i, y + j - 1, o); P(ctx, x + i, y + j + 1, o); } });
    sprite(ctx, x, y, rows, colors);
  }

  // ---------- 작은 도트 소품 ----------
  function tree(ctx, x, y, dense) {
    const pal = dense ? { l: C.tL, m: C.tM, d: C.tD } : { l: C.tH, m: C.tL, d: C.tM };
    sprite(ctx, x - 2, y - 5, [' lmm ', 'llmmd', 'lmmmd', ' mdd '], pal);
    P(ctx, x, y - 1, C.trunk);
    P(ctx, x + 1, y - 1, C.gD);
  }
  function cedar(ctx, x, y) {
    sprite(ctx, x - 1, y - 7, [' L ', ' L ', 'LCC', 'LCC', 'LCC', 'CCC', ' t '], { L: C.cedarL, C: C.cedar, t: C.trunk });
  }
  function house(ctx, x, y, k) {
    const [r, rd] = ROOFS[k % ROOFS.length];
    sprite(ctx, x - 3, y - 6, ['  rrr  ', ' rrrrr ', 'RRRRRRR', ' wwwww ', ' wdwvw ', ' wdwww '],
      { r, R: rd, w: C.wall, d: C.door, v: C.win });
    P(ctx, x + 3, y, C.gD); P(ctx, x - 2, y, C.gD);
  }
  function turbineTower(ctx, x, y) {
    for (let j = 0; j < 12; j++) P(ctx, x, y - j, j < 2 ? C.stone : '#e8eef2');
  }
  function shopBuilding(ctx, x, y) {
    // 사장님 가게: 빨간 지붕 + 간판
    sprite(ctx, x - 6, y - 11, [
      '    rrrrr    ',
      '   rrrrrrr   ',
      '  rrrrrrrrr  ',
      ' RRRRRRRRRRR ',
      ' wwSSSSSSSww ',
      ' wwSSSSSSSww ',
      ' wwwwwwwwwww ',
      ' wvvwdddwvvw ',
      ' wvvwdddwvvw ',
      ' wwwwdddwwww ',
      'ggggggggggggg',
    ], { r: '#e5534b', R: '#a83838', w: C.wall, S: '#2b2f55', v: C.win, d: C.door, g: C.gD });
    // 간판 글씨 느낌
    P(ctx, x - 3, y - 7, '#ffcf4a'); P(ctx, x - 1, y - 7, '#ffcf4a'); P(ctx, x + 1, y - 7, '#ffcf4a'); P(ctx, x + 3, y - 7, '#ffcf4a');
  }

  // 오름(언덕) 음영
  function mound(ctx, cx, cy, rx, ry, o = {}) {
    const tones = ['#46883a', '#57a03f', '#6db54e', '#86cf62', '#a3e27e'];
    for (let y = -ry; y <= ry; y++) {
      for (let x = -rx; x <= rx; x++) {
        const nx = x / rx, ny = y / ry, d = nx * nx + ny * ny;
        if (d > 1) continue;
        let l = -nx * 0.6 - ny * 0.5 + (1 - d) * 0.55 + (noise((cx + x) / 3, (cy + y) / 3, 5) - 0.5) * 0.35;
        let c = tones[l > 0.75 ? 4 : l > 0.42 ? 3 : l > 0.1 ? 2 : l > -0.25 ? 1 : 0];
        if (o.crater) {
          const kx = x / (rx * 0.52), ky = (y + ry * 0.38) / (ry * 0.3), kd = kx * kx + ky * ky;
          if (kd <= 1) {
            const cl = kx * 0.5 + ky * 0.6 + (noise(x, y, 9) - 0.5) * 0.3;
            c = kd > 0.78 && ky < 0.2 ? '#b4ea8f' : cl > 0.25 ? '#5fa544' : cl > -0.2 ? '#4b8f3a' : '#3b742f';
          }
        }
        if (o.grass && hash(cx + x, cy + y, 3) < 0.28 && l > -0.2) c = hash(cx + x, cy + y, 4) < 0.5 ? '#eadfb6' : '#cfc08c';
        P(ctx, cx + x, cy + y, c);
      }
    }
    // 아래 그림자
    for (let x = -Math.round(rx * 0.8); x <= Math.round(rx * 0.8); x++) P(ctx, cx + x + 1, cy + ry + 1, C.gD);
    if (o.stairs) {
      let px = cx - 1, py = cy + ry - 1;
      for (let i = 0; i < ry * 1.2; i++) { P(ctx, px, py, '#d1ad6f'); py--; if (i % 3 === 0) px += (i % 6 === 0 ? 1 : -1); }
    }
  }

  // ---------- 월드맵 ----------
  // 북동부 해안선 (경도, 위도)
  const COAST = [
    [126.612, 33.536], [126.62, 33.537], [126.635, 33.540], [126.648, 33.543], [126.66, 33.546], [126.668, 33.5465],
    [126.674, 33.549], [126.680, 33.553], [126.686, 33.552], [126.695, 33.549], [126.71, 33.551], [126.725, 33.555],
    [126.74, 33.558], [126.752, 33.561], [126.762, 33.562], [126.775, 33.561], [126.79, 33.559], [126.80, 33.558],
    [126.815, 33.553], [126.83, 33.546], [126.845, 33.537], [126.86, 33.528], [126.872, 33.524], [126.888, 33.521],
  ];
  const VILLAGES = [[126.636, 33.533, 9], [126.665, 33.541, 10], [126.70, 33.545, 7], [126.756, 33.553, 9],
    [126.795, 33.552, 8], [126.812, 33.548, 6], [126.856, 33.520, 9], [126.712, 33.503, 6], [126.783, 33.471, 7]];
  const FORESTS = [[126.714, 33.516, 20, 11], [126.766, 33.516, 16, 12], [126.810, 33.490, 15, 11], [126.735, 33.485, 12, 8], [126.69, 33.495, 10, 7]];
  const ORCHARDS = [[126.643, 33.526], [126.657, 33.517], [126.684, 33.531], [126.700, 33.523], [126.727, 33.535], [126.648, 33.507]];
  const DECOR_OREUMS = [[126.73, 33.50, 9, 6], [126.752, 33.478, 11, 7], [126.79, 33.462, 10, 6], [126.848, 33.483, 8, 5],
    [126.70, 33.468, 12, 7], [126.665, 33.488, 9, 6], [126.858, 33.462, 10, 6], [126.80, 33.520, 7, 5], [126.77, 33.49, 8, 5]];
  const TURBINES = [[126.744, 33.5565], [126.769, 33.5575], [126.784, 33.5555], [126.803, 33.5545], [126.817, 33.551]];
  const ROADS = [
    [[126.665, 33.541], [126.688, 33.527], [126.71, 33.508], [126.74, 33.497], [126.783, 33.471]],
    [[126.756, 33.553], [126.765, 33.53], [126.777, 33.506], [126.81, 33.489], [126.828, 33.47]],
    [[126.856, 33.520], [126.842, 33.50], [126.824, 33.479]],
  ];

  function campusBuilding(ctx, x, y) {
    // 제주열방대학: 파란·주황 지붕 건물 두 채 + 나무
    sprite(ctx, x - 9, y - 10, [
      '  bbbbbb          ',
      ' bbbbbbbb  oooooo ',
      ' BBBBBBBB oooooooo',
      ' wywwywww OOOOOOOO',
      ' wwwwwwww wywwywww',
      ' wywwywww wwwddwww',
      ' wwwddwww wywddyww',
      'gggggggggggggggggg',
    ], { b: '#3f7fc9', B: '#2e5f99', o: '#e0763a', O: '#b85a26', w: C.wall, y: '#ffe08a', d: C.door, g: C.gD });
  }

  function buildMap(W, H, project, spots, base, home) {
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const ctx = cv.getContext('2d');
    const rand = mulberry(20261214);
    const pj = ([lon, lat]) => project(lat, lon);

    // 해안선을 잘게 나누고 울퉁불퉁하게
    const raw = COAST.map(pj);
    const coast = [];
    for (let i = 0; i < raw.length - 1; i++) {
      const a = raw[i], b = raw[i + 1];
      const len = Math.hypot(b.x - a.x, b.y - a.y), n = Math.max(2, Math.round(len / 3));
      const nx = -(b.y - a.y) / len, ny = (b.x - a.x) / len;
      for (let k = 0; k < n; k++) {
        const t = k / n, off = (noise(i * 5 + k * 0.7, 1, 11) - 0.5) * 5;
        coast.push({ x: a.x + (b.x - a.x) * t + nx * off, y: a.y + (b.y - a.y) * t + ny * off });
      }
    }
    coast.push(raw[raw.length - 1]);
    const coastYAt = (x) => {
      for (let i = 0; i < coast.length - 1; i++) if (coast[i].x <= x && coast[i + 1].x >= x) {
        const t = (x - coast[i].x) / (coast[i + 1].x - coast[i].x || 1);
        return coast[i].y + (coast[i + 1].y - coast[i].y) * t;
      }
      return coast[coast.length - 1].y;
    };
    const strokeCoast = (w, c) => {
      ctx.beginPath(); coast.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
      ctx.lineWidth = w; ctx.strokeStyle = c; ctx.lineJoin = 'round'; ctx.stroke();
    };
    const beaches = spots.filter((s) => s.cat === 'sea').map((s) => project(s.lat, s.lon));

    // 1) 바다 → 얕은 바다 → 해변 물빛 → 현무암 → 땅 → 모래
    R(ctx, 0, 0, W, H, C.deep);
    strokeCoast(46, C.sea); strokeCoast(24, C.sea2); strokeCoast(10, C.shallow);
    beaches.forEach((b) => { const y = coastYAt(b.x); ctx.fillStyle = C.emerald; ctx.beginPath(); ctx.ellipse(b.x, y - 2, 13, 6, 0, 0, Math.PI * 2); ctx.fill(); });
    strokeCoast(3.2, C.rock);
    ctx.beginPath(); coast.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.lineTo(W + 5, H + 5); ctx.lineTo(-5, H + 5); ctx.closePath(); ctx.fillStyle = C.g1; ctx.fill();
    beaches.forEach((b) => { const y = coastYAt(b.x); ctx.fillStyle = C.sand; ctx.beginPath(); ctx.ellipse(b.x, y + 1, 10, 3.5, 0, 0, Math.PI * 2); ctx.fill(); });

    // 2) 팔레트로 맞춰 계단 현상(도트 느낌) 만들기 + 풀 질감
    const pal = [C.deep, C.sea, C.sea2, C.shallow, C.emerald, C.rock, C.g1, C.sand].map(hexRgb);
    const img = ctx.getImageData(0, 0, W, H), d = img.data;
    const kind = new Uint8Array(W * H); // 0 deep,1 sea,2 sea2,3 shallow,4 emerald,5 rock,6 land,7 sand
    for (let i = 0; i < W * H; i++) {
      let best = 0, bd = 1e9;
      for (let k = 0; k < pal.length; k++) {
        const dr = d[i * 4] - pal[k][0], dg = d[i * 4 + 1] - pal[k][1], db = d[i * 4 + 2] - pal[k][2];
        const dd = dr * dr + dg * dg + db * db;
        if (dd < bd) { bd = dd; best = k; }
      }
      kind[i] = best;
      let c = pal[best];
      const x = i % W, y = (i / W) | 0;
      if (best === 6) {
        const n = noise(x / 10, y / 10, 1) * 0.6 + noise(x / 3.5, y / 3.5, 2) * 0.4 + (y / H) * 0.12;
        const h = hash(x, y, 7);
        c = hexRgb(h < 0.03 ? C.gD : n < 0.38 ? C.g3 : n < 0.55 ? C.g1 : n < 0.72 ? C.g2 : C.g4);
      } else if (best === 7 && hash(x, y, 8) < 0.12) c = hexRgb(C.sandD);
      else if (best === 0 && noise(x / 14, y / 6, 3) > 0.72) c = hexRgb('#1a5689');
      d[i * 4] = c[0]; d[i * 4 + 1] = c[1]; d[i * 4 + 2] = c[2]; d[i * 4 + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);

    const isLand = (x, y) => x >= 0 && y >= 0 && x < W && y < H && kind[(y | 0) * W + (x | 0)] === 6;
    const seaPix = [], foamPix = [];
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
      const k = kind[y * W + x];
      if (k <= 1 && hash(x, y, 12) < 0.05) seaPix.push(y * W + x);
      if (k >= 2 && k <= 4) {
        const nb = [kind[y * W + x - 1], kind[y * W + x + 1], kind[(y - 1) * W + x], kind[(y + 1) * W + x]];
        if (nb.some((v) => v >= 5)) foamPix.push(y * W + x);
      }
    }

    // 피해야 할 곳(명소 주변, 마을, 숲)
    const keep = [...spots.map((s) => ({ ...project(s.lat, s.lon), r: 9 })), { ...project(base.lat, base.lon), r: 11 }];
    if (home) keep.push({ ...project(home.lat, home.lon), r: 12 });
    VILLAGES.forEach((v) => keep.push({ ...pj(v), r: 9 }));
    FORESTS.forEach((f) => keep.push({ ...pj(f), r: Math.max(f[2], f[3]) }));
    DECOR_OREUMS.forEach((o) => keep.push({ ...pj(o), r: o[2] + 2 }));
    const blocked = (x, y, pad = 0) => keep.some((k) => Math.hypot(k.x - x, k.y - y) < k.r + pad);

    // 3) 돌담 밭
    const placed = [];
    for (let i = 0; i < 260 && placed.length < 95; i++) {
      const w = 6 + (rand() * 9 | 0), h = 5 + (rand() * 7 | 0);
      const x = rand() * (W - w) | 0, y = rand() * (H - h) | 0;
      if (![[x, y], [x + w, y], [x, y + h], [x + w, y + h]].every(([a, b]) => isLand(a, b) && isLand(a, b - 6))) continue;
      if (blocked(x + w / 2, y + h / 2, 3)) continue;
      if (placed.some((p) => x < p.x + p.w + 2 && x + w + 2 > p.x && y < p.y + p.h + 2 && y + h + 2 > p.y)) continue;
      placed.push({ x, y, w, h });
      const r = rand(), [base1, row] = r < 0.38 ? [C.soil, C.soilD] : r < 0.75 ? [C.crop, C.cropD] : [C.radish, C.radishD];
      R(ctx, x, y, w, h, base1);
      for (let yy = y + 1; yy < y + h; yy += 2) R(ctx, x + 1, yy, w - 2, 1, row);
      for (let xx = x; xx <= x + w; xx++) { P(ctx, xx, y, xx % 3 ? C.stone : C.stoneD); P(ctx, xx, y + h, xx % 3 ? C.stone : C.stoneD); }
      for (let yy = y; yy <= y + h; yy++) { P(ctx, x, yy, yy % 3 ? C.stone : C.stoneD); P(ctx, x + w, yy, yy % 3 ? C.stone : C.stoneD); }
      if (rand() < 0.5) P(ctx, x + (w / 2 | 0), y + h, base1); // 밭 입구
    }

    // 4) 귤밭 (방풍림으로 둘러싼)
    ORCHARDS.forEach((o) => {
      const p = pj(o), x = Math.round(p.x - 7), y = Math.round(p.y - 5), w = 14, h = 10;
      for (let xx = x; xx <= x + w; xx++) { P(ctx, xx, y, C.cedarL); P(ctx, xx, y + h, C.cedar); }
      for (let yy = y; yy <= y + h; yy++) { P(ctx, x, yy, C.cedar); P(ctx, x + w, yy, C.cedar); }
      R(ctx, x + 1, y + 1, w - 1, h - 1, '#6aa94a');
      for (let yy = y + 2; yy < y + h - 1; yy += 3) for (let xx = x + 2; xx < x + w - 1; xx += 3) {
        R(ctx, xx, yy, 2, 2, C.tM); P(ctx, xx + 1, yy, C.orange);
      }
    });

    // 5) 길 (해안도로 + 중산간 도로)
    const road = (pts) => {
      for (let i = 0; i < pts.length - 1; i++) plotLine(pts[i].x, pts[i].y, pts[i + 1].x, pts[i + 1].y, (x, y) => {
        if (isLand(x, y)) { R(ctx, x, y, 2, 2, C.road); if (isLand(x, y + 2)) P(ctx, x, y + 2, C.roadD); }
      });
    };
    const coastRoad = coast.filter((_, i) => i % 3 === 0).map((p, i, arr) => {
      const q = arr[Math.min(i + 1, arr.length - 1)], r = arr[Math.max(i - 1, 0)];
      const len = Math.hypot(q.x - r.x, q.y - r.y) || 1;
      return { x: p.x - (q.y - r.y) / len * -7, y: p.y + (q.x - r.x) / len * 7 };
    });
    road(coastRoad);
    ROADS.forEach((rd) => road(rd.map(pj)));

    // 6) 오름
    DECOR_OREUMS.forEach((o) => { const p = pj(o); mound(ctx, Math.round(p.x), Math.round(p.y), o[2], o[3], { crater: o[2] >= 11 }); });
    const op = (id) => { const s = spots.find((v) => v.id === id); return project(s.lat, s.lon); };
    let p = op('seoubong'); mound(ctx, Math.round(p.x) + 2, Math.round(p.y) + 1, 9, 6, { stairs: true });
    p = op('darangshi'); mound(ctx, Math.round(p.x), Math.round(p.y), 15, 9, { crater: true, stairs: true });
    p = op('akkeun'); mound(ctx, Math.round(p.x) + 6, Math.round(p.y) + 6, 8, 5, { crater: true, grass: true });
    p = op('yongnuni'); mound(ctx, Math.round(p.x) - 4, Math.round(p.y), 11, 6, {}); mound(ctx, Math.round(p.x) + 6, Math.round(p.y) + 1, 9, 5, { crater: true });

    // 7) 나무·집·풍력발전기 (아래쪽부터 그려 겹침 자연스럽게)
    const props = [];
    FORESTS.forEach(([lon, lat, rx, ry]) => {
      const c = pj([lon, lat]);
      for (let y = -ry; y <= ry; y += 2) for (let x = -rx; x <= rx; x += 3) {
        const jx = x + (hash(x, y, lon * 100 | 0) - 0.5) * 2, jy = y + (hash(y, x, lat * 100 | 0) - 0.5) * 2;
        const e = (jx / rx) ** 2 + (jy / ry) ** 2 + (noise(jx / 4, jy / 4, 21) - 0.5) * 0.6;
        if (e < 1 && isLand(c.x + jx, c.y + jy)) props.push({ t: 'tree', x: Math.round(c.x + jx), y: Math.round(c.y + jy), dense: true });
      }
    });
    for (let i = 0; i < 220; i++) {
      const x = rand() * W | 0, y = rand() * H | 0;
      if (isLand(x, y) && isLand(x, y - 6) && !blocked(x, y) && !placed.some((q) => x >= q.x - 2 && x <= q.x + q.w + 2 && y >= q.y - 1 && y <= q.y + q.h + 6)) {
        props.push(rand() < 0.35 ? { t: 'cedar', x, y } : { t: 'tree', x, y, dense: false });
      }
    }
    VILLAGES.forEach(([lon, lat, n], vi) => {
      const c = pj([lon, lat]), pts = [];
      for (let tries = 0; tries < 80 && pts.length < n; tries++) {
        const a = rand() * Math.PI * 2, r = 2 + rand() * 9, x = Math.round(c.x + Math.cos(a) * r * 1.4), y = Math.round(c.y + Math.sin(a) * r);
        if (isLand(x, y) && isLand(x, y - 6) && pts.every((q) => Math.abs(q.x - x) > 7 || Math.abs(q.y - y) > 6)) pts.push({ x, y });
      }
      pts.forEach((q, i) => props.push({ t: 'house', x: q.x, y: q.y, k: vi + i }));
    });
    const turbines = TURBINES.map((t) => { const q = pj(t); return { x: Math.round(q.x), y: Math.round(q.y) }; });
    turbines.forEach((t) => props.push({ t: 'turbine', x: t.x, y: t.y }));
    const bp = project(base.lat, base.lon);
    props.push({ t: 'shop', x: Math.round(bp.x), y: Math.round(bp.y) });
    if (home) { const hp = project(home.lat, home.lon); props.push({ t: 'campus', x: Math.round(hp.x), y: Math.round(hp.y) }); }
    props.sort((a, b) => a.y - b.y);
    props.forEach((o) => {
      if (o.t === 'tree') tree(ctx, o.x, o.y, o.dense);
      else if (o.t === 'cedar') cedar(ctx, o.x, o.y);
      else if (o.t === 'house') house(ctx, o.x, o.y, o.k);
      else if (o.t === 'turbine') turbineTower(ctx, o.x, o.y);
      else if (o.t === 'shop') shopBuilding(ctx, o.x, o.y);
      else if (o.t === 'campus') campusBuilding(ctx, o.x, o.y);
    });

    enhance16(cv, { edge: 90, light: 0.05 });
    return { canvas: cv, W, H, seaPix, foamPix, turbines };
  }

  // ---------- 16비트 마감: 경계에 진한 외곽선, 넓은 면에 디더링, 위는 밝고 아래는 어둡게, 채도 살짝 올림 ----------
  function enhance16(cv, o = {}) {
    const w = cv.width, h = cv.height, c = cv.getContext('2d');
    const img = c.getImageData(0, 0, w, h), d = img.data, n = w * h;
    const L = new Float32Array(n), fac = new Float32Array(n).fill(1);
    for (let i = 0; i < n; i++) L[i] = d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11;
    const T = o.edge ?? 70;
    const diff = (i, j) => Math.abs(d[i * 4] - d[j * 4]) + Math.abs(d[i * 4 + 1] - d[j * 4 + 1]) + Math.abs(d[i * 4 + 2] - d[j * 4 + 2]);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (d[i * 4 + 3] === 0) continue;
      for (const j of [x < w - 1 ? i + 1 : -1, y < h - 1 ? i + w : -1]) {
        if (j < 0 || d[j * 4 + 3] === 0) continue;
        if (diff(i, j) > T) { const k = L[i] < L[j] ? i : j; fac[k] = Math.min(fac[k], o.line ?? 0.66); }
      }
    }
    const top = o.light ?? 0.07, sat = o.sat ?? 1.12;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x, p = i * 4;
      if (d[p + 3] === 0) continue;
      let r = d[p], g = d[p + 1], b = d[p + 2];
      const m = (r + g + b) / 3; r = m + (r - m) * sat; g = m + (g - m) * sat; b = m + (b - m) * sat;
      let k = fac[i] * (1 + top - (2 * top * y) / h);
      // 평평한 면에는 체크 무늬 디더링 (낮은 주파수 노이즈로 군데군데)
      if (fac[i] === 1 && (x + y) % 2 === 0 && x < w - 1 && y < h - 1 && diff(i, i + 1) < 8 && diff(i, i + w) < 8 && noise(x / 9, y / 9, 7) > 0.55) k *= 0.93;
      if (fac[i] < 1) { r *= 0.92; g *= 0.92; b = b * 0.92 + 14; }
      d[p] = r * k; d[p + 1] = g * k; d[p + 2] = b * k;
    }
    c.putImageData(img, 0, 0);
    return cv;
  }

  // 지도 움직이는 요소
  function drawMapLife(ctx, map, t) {
    const { W } = map;
    // 물 반짝임
    const n = map.seaPix.length, step = Math.floor(t / 700);
    for (let k = 0; k < 70 && n; k++) {
      const idx = map.seaPix[(k * 7919 + step * 131) % n];
      R(ctx, idx % W, (idx / W) | 0, 2, 1, '#9fd8f2');
    }
    // 파도 거품
    const ph = Math.floor(t / 300);
    map.foamPix.forEach((idx) => { const x = idx % W, y = (idx / W) | 0; if ((x + y + ph) % 6 === 0) P(ctx, x, y, C.foam); });
    // 배
    [[0.008, 18, 0], [0.005, 34, 140], [0.006, 12, 300]].forEach(([v, y, off], i) => {
      const x = ((t * v + off) % (W + 30)) - 15;
      sprite(ctx, Math.round(x), y + (Math.floor(t / 500 + i) % 2), ['  w  ', ' ww  ', 'rrrrr', ' rrr '], { w: '#ffffff', r: i === 1 ? '#3f7fc9' : '#e5534b' });
    });
    // 갈매기
    [[0.02, 26, 50], [0.017, 40, 220]].forEach(([v, y, off]) => {
      const x = ((t * v + off) % (W + 20)) - 10, f = Math.floor(t / 200) % 2;
      sprite(ctx, Math.round(x), y, f ? ['w w', ' w '] : [' w ', 'w w'], { w: '#ffffff' });
    });
    // 풍력발전기 날개
    map.turbines.forEach((tb, i) => {
      const hx = tb.x, hy = tb.y - 12;
      for (let b = 0; b < 3; b++) {
        const a = t / 450 + i + b * (Math.PI * 2 / 3);
        plotLine(hx, hy, hx + Math.cos(a) * 5, hy + Math.sin(a) * 5, (x, y) => P(ctx, x, y, '#ffffff'));
      }
      P(ctx, hx, hy, C.stoneD);
    });
  }

  // 지도 표지판 / 주인공
  function signpost(ctx, x, y, color, st, t) {
    x = Math.round(x); y = Math.round(y);
    if (st === 'locked') {
      sprite(ctx, x - 2, y - 5, [' sss ', 'sSSSs', 'sS?Ss', 'sSSSs', ' sss '].map((r) => r), { s: '#55545c', S: '#77727e', '?': '#f4e9d0' });
      return;
    }
    for (let j = 0; j < 8; j++) P(ctx, x, y - j, '#6b4a2f');
    const wave = Math.floor(t / 250) % 2;
    sprite(ctx, x + 1, y - 8, wave ? ['ffff ', 'fffff', 'ffff '] : ['fffff', 'ffff ', 'fffff'], { f: color });
    P(ctx, x + 1, y - 8, '#1b1f3b');
    if (st === 'done' || st === 'verified') sprite(ctx, x - 1, y - 11, [' y ', 'yyy', ' y '], { y: '#ffcf4a' });
    if (st === 'verified' && Math.floor(t / 300) % 2) { P(ctx, x - 4, y - 6, '#fff6c2'); P(ctx, x + 6, y - 3, '#fff6c2'); P(ctx, x + 4, y - 12, '#fff6c2'); }
  }
  function exclaim(ctx, x, y, t) {
    const b = Math.floor(t / 180) % 4 < 2 ? 0 : 1;
    sprite(ctx, Math.round(x) - 1, Math.round(y) - 20 - b, ['kkk', 'kyk', 'kyk', 'kyk', 'kkk', 'kyk', 'kkk'], { k: '#1b1f3b', y: '#ffcf4a' });
  }
  let heroCape = '#c8312b';
  let heroCapeCols = ["#c8312b", "#e85046", "#951f1b"];
  const setCape = (cols) => { heroCape = cols[0]; heroCapeCols = cols; };
  function hero(ctx, x, y, t, walking) {
    x = Math.round(x); y = Math.round(y);
    ctx.fillStyle = 'rgba(0,0,0,.28)'; ctx.fillRect(x - 2, y, 5, 1);
    const f = walking ? Math.floor(t / 140) % 2 : 0, bob = walking ? 0 : (Math.floor(t / 500) % 2);
    spriteO(ctx, x - 3, y - 10 + bob, [
      '..hhh..', '.hhhhh.', '.hsesh.', '..sss..', '.cwwwc.', 'cwwbwwc', '.cwwwc.',
      f ? '.b...b.' : '..b.b..', f ? '.k...k.' : '..k.k..',
    ], { h: '#6b3f22', s: '#f2c49b', e: '#1b1f3b', c: heroCape, w: '#f1ece0', b: '#8a5a2b', y: '#ffcf4a', k: '#3b3346' });
  }

  // ---------- 장소 풍경 (192x120) ----------
  const SW = 192, SH = 120;
  // 16비트: 띠와 띠 사이를 체크 무늬로 섞어서(디더링) 부드러운 그라데이션처럼
  function bandsDither(ctx, y0, total, cols, w = SW) {
    const bh = total / cols.length;
    cols.forEach((c, i) => R(ctx, 0, Math.round(y0 + i * bh), w, Math.ceil(bh) + 1, c));
    for (let i = 1; i < cols.length; i++) {
      const by = Math.round(y0 + i * bh);
      for (let x = 0; x < w; x += 2) { P(ctx, x + 1, by - 1, cols[i]); P(ctx, x, by, cols[i - 1]); }
      for (let x = 0; x < w; x += 4) P(ctx, x + 2, by - 2, cols[i]);
    }
  }
  function sky(ctx, horizon, warm) {
    const cols = warm ? ['#f08f5c', '#f7a76c', '#f9b97a', '#fbcb8c', '#fcdba4', '#fde8bf'] : ['#3f9be6', '#55aeee', '#6dbdf2', '#87cbf5', '#a3d8f7', '#c2e6fa'];
    bandsDither(ctx, 0, horizon, cols);
  }
  function cloud(ctx, x, y, w) {
    x = Math.round(x); y = Math.round(y); w = Math.round(w);
    const O = '#9fb9d6', S = '#d6e6f5', H = '#ffffff';
    // 외곽선
    R(ctx, x - 1, y + 2, w + 2, 7, O); R(ctx, x + 2, y - 1, w - 6, 5, O); R(ctx, x + w * 0.4 - 1, y - 4, w * 0.35 + 2, 5, O);
    // 몸통
    R(ctx, x, y + 3, w, 5, H); R(ctx, x + 3, y, w - 8, 5, H); R(ctx, x + w * 0.4, y - 3, w * 0.35, 5, H);
    // 아래 그늘
    R(ctx, x + 1, y + 6, w - 2, 2, S); for (let i = 0; i < w - 4; i += 2) P(ctx, x + 2 + i, y + 5, S);
  }
  function seaBands(ctx, y0, y1, cols) {
    bandsDither(ctx, y0, y1 - y0, cols);
    // 물결 결
    for (let i = 0; i < 60; i++) { const yy = y0 + 2 + hash(i, 3, 9) * (y1 - y0 - 4), xx = hash(i, 4, 9) * SW, w = 3 + hash(i, 5, 9) * 6; R(ctx, xx, yy, w, 1, 'rgba(255,255,255,.35)'); R(ctx, xx + 1, yy + 1, w - 2, 1, 'rgba(0,40,90,.18)'); }
  }
  function rocks(ctx, x, y, w, seed) {
    for (let i = 0; i < w; i++) {
      const h = 2 + Math.round(noise(i / 3, seed, 4) * 7), hp = 2 + Math.round(noise((i - 1) / 3, seed, 4) * 7);
      R(ctx, x + i, y - h, 1, h, '#2e2d36');
      R(ctx, x + i, y - h + 1, 1, Math.max(1, h - 3), C.rock);
      P(ctx, x + i, y - h, h >= hp ? '#6d6b78' : '#4a4954');
      if (hash(i, seed, 2) < 0.25 && h > 4) P(ctx, x + i, y - h + 3, '#1c1b22');
    }
    R(ctx, x, y, w, 1, 'rgba(60,40,20,.3)');
  }
  function farTurbines(ctx, x0, y, n, gap) { for (let i = 0; i < n; i++) R(ctx, x0 + i * gap, y - 18 + (i % 2) * 2, 1, 18 - (i % 2) * 2, '#f2f6f8'); }
  function hillSil(ctx, cx, base, rx, h, col, col2) {
    const hs = [];
    for (let x = -rx; x <= rx; x++) hs.push(Math.round(h * Math.cos((x / rx) * Math.PI / 2) ** 0.8 + noise(x / 4, cx, 6) * 2));
    hs.forEach((hh, k) => {
      const x = k - rx, shadeSide = x > rx * 0.25;
      R(ctx, cx + x, base - hh, 1, hh, shadeSide ? col2 : col);
      // 가장자리 외곽선 + 능선 하이라이트
      P(ctx, cx + x, base - hh, '#2f5e2a');
      if (!shadeSide && hh > 2) P(ctx, cx + x, base - hh + 1, '#8fd36a');
      // 경계 디더링
      if (Math.abs(x - rx * 0.25) < 3 && (x + hh) % 2) for (let yy = base - hh + 2; yy < base; yy += 2) P(ctx, cx + x, yy, shadeSide ? col : col2);
      // 나무 점
      if (hash(x, cx, 3) < 0.18 && hh > 5) { const ty = base - hh + 3 + Math.floor(hash(x, cx, 4) * (hh - 4)); P(ctx, cx + x, ty, '#3d7a33'); P(ctx, cx + x, ty - 1, '#5fae4a'); }
    });
  }
  function buildingRow(ctx, x0, base, specs) {
    let x = x0;
    specs.forEach(([w, h, wall, roof]) => {
      R(ctx, x, base - h, w, h, wall); R(ctx, x - 1, base - h - 2, w + 2, 2, roof);
      for (let wy = base - h + 3; wy < base - 3; wy += 5) for (let wx = x + 2; wx < x + w - 2; wx += 4) R(ctx, wx, wy, 2, 2, '#7fc8f8');
      x += w + 2;
    });
  }

  function paintStatic(ctx, sc) {
    ctx.clearRect(0, 0, SW, SH);
    switch (sc.type) {
      case 'beach': {
        sky(ctx, 52); cloud(ctx, 20, 12, 30); cloud(ctx, 120, 20, 22);
        if (sc.hill) hillSil(ctx, 160, 52, 40, 16, '#5fa544', '#4b8f3a');
        if (sc.windmills) farTurbines(ctx, 120, 52, 5, 13);
        seaBands(ctx, 52, 84, sc.emerald ? ['#2a86c4', '#36a3d4', '#4cc2da', '#6fd9d4', '#98e8da'] : ['#1f74b3', '#2a8fc9', '#3aa8d8', '#55c0e0', '#80d7e6']);
        R(ctx, 0, 84, SW, 36, C.sand); R(ctx, 0, 84, SW, 5, '#d8bf86'); for (let x = 0; x < SW; x += 2) { P(ctx, x, 89, '#d8bf86'); P(ctx, x + 1, 90, '#e6cf98'); }
        for (let i = 0; i < 160; i++) P(ctx, hash(i, 1, 1) * SW, 90 + hash(i, 2, 1) * 30, i % 3 ? C.sandD : '#fff3cf');
        for (let i = 0; i < 5; i++) { const sx = 20 + hash(i, 4, 2) * 150, sy = 98 + hash(i, 5, 2) * 18; R(ctx, sx, sy, 3, 2, '#fbe4d8'); P(ctx, sx + 1, sy, '#e9a9a0'); }
        rocks(ctx, 0, 92, 34, 1); rocks(ctx, 160, 96, 32, 2);
        if (sc.rocks) rocks(ctx, 60, 86, 22, 3);
        if (sc.cafes) buildingRow(ctx, 118, 84, [[14, 16, '#fff3e0', '#e0763a'], [12, 12, '#d6ecff', '#3f7fc9'], [14, 18, '#ffd6d6', '#d94f4f'], [12, 13, '#fff2a8', '#4fa36b']]);
        if (sc.village) {
          for (let x = 0; x < 70; x++) P(ctx, x, 82 + (x % 3 === 0 ? 0 : 1), x % 2 ? C.stone : C.stoneD);
          [[6, 0], [24, 1], [42, 2], [58, 3]].forEach(([x, k]) => { const [r, rd] = ROOFS[k]; R(ctx, x, 72, 12, 9, C.wall); R(ctx, x - 1, 69, 14, 3, r); R(ctx, x - 1, 71, 14, 1, rd); R(ctx, x + 4, 76, 3, 5, C.door); });
        }
        break;
      }
      case 'view': {
        sky(ctx, 34); cloud(ctx, 30, 8, 26);
        seaBands(ctx, 34, 82, ['#1f6fae', '#2783c0', '#2f97cf', '#3aaad9']);
        ctx.fillStyle = '#67d6d2'; ctx.beginPath(); ctx.ellipse(70, 78, 80, 12, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#9be7da'; ctx.beginPath(); ctx.ellipse(70, 80, 62, 8, 0, 0, Math.PI * 2); ctx.fill();
        R(ctx, 0, 82, SW, 38, '#6db54e');
        R(ctx, 0, 82, SW, 6, C.sand);
        for (let i = 0; i < 9; i++) { const [r] = ROOFS[i % 5]; R(ctx, 6 + i * 14, 85, 8, 4, C.wall); R(ctx, 5 + i * 14, 83, 10, 2, r); }
        for (let x = 0; x < SW; x++) { const top = 92 + Math.round(Math.sin(x / 40) * 4 + noise(x / 6, 1, 3) * 3); R(ctx, x, top, 1, SH - top, x % 7 ? '#6db54e' : '#5fa544'); R(ctx, x, top, 1, 1, '#8ed36a'); }
        for (let i = 0; i < 60; i++) P(ctx, hash(i, 3, 3) * SW, 98 + hash(i, 4, 3) * 22, hash(i, 5, 3) < 0.5 ? '#f2d64b' : '#ffffff');
        for (let x = 20; x < SW; x += 26) R(ctx, x, 94, 2, 10, '#8a5a3b');
        R(ctx, 10, 97, 182, 1, '#8a5a3b');
        break;
      }
      case 'olle': {
        sky(ctx, 46); cloud(ctx, 40, 10, 28);
        seaBands(ctx, 46, 76, ['#2a86c4', '#36a3d4', '#4cc2da']);
        if (sc.windmills) farTurbines(ctx, 130, 46, 4, 14);
        for (let x = 0; x < SW; x++) { const top = 62 + Math.round((SW - x) / SW * 14); R(ctx, x, top, 1, SH - top, x > 120 ? '#7cc45a' : '#6db54e'); }
        for (let i = 0; i < 5; i++) { R(ctx, i * 22, 66 + i * 2, 18, 8, i % 2 ? C.soil : C.crop); }
        // 돌담 + 길
        for (let x = 0; x < SW; x++) { const y = 112 - Math.round(x * 0.22); R(ctx, x, y, 1, 4, C.road); }
        for (let x = 0; x < SW; x += 4) {
          const y = 104 - Math.round(x * 0.22);
          R(ctx, x, y - 4, 4, 3, C.stoneD); R(ctx, x + 1, y - 4, 2, 1, C.stone);
          R(ctx, x + 2, y - 7, 4, 3, C.stoneD); R(ctx, x + 3, y - 7, 2, 1, C.stone);
        }
        R(ctx, 150, 66, 2, 26, '#8a5a3b');
        break;
      }
      case 'forest': {
        R(ctx, 0, 0, SW, SH, '#1d4529');
        for (let i = 0; i < 18; i++) { const x = hash(i, 1, 9) * SW, w = 2 + hash(i, 2, 9) * 5; R(ctx, x, 20, w, 80, i % 3 ? '#3b2a1e' : '#4a3527'); }
        for (let i = 0; i < 70; i++) { const x = hash(i, 3, 9) * SW, y = hash(i, 4, 9) * 46, r = 6 + hash(i, 5, 9) * 10; ctx.fillStyle = [C.tD, C.tM, C.tL][i % 3]; ctx.beginPath(); ctx.arc(Math.round(x), Math.round(y), Math.round(r), 0, Math.PI * 2); ctx.fill(); }
        R(ctx, 0, 92, SW, 28, '#3f6b3a');
        for (let i = 0; i < 26; i++) { const x = hash(i, 6, 9) * SW, y = 94 + hash(i, 7, 9) * 24; R(ctx, x, y, 5, 3, C.stoneD); R(ctx, x + 1, y, 3, 1, '#5d8f4a'); }
        if (sc.pond) {
          ctx.fillStyle = '#245e5c'; ctx.beginPath(); ctx.ellipse(96, 104, 54, 10, 0, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#2f7471'; ctx.beginPath(); ctx.ellipse(96, 103, 42, 6, 0, 0, Math.PI * 2); ctx.fill();
          for (let i = 0; i < 14; i++) R(ctx, 40 + i * 8, 92 + (i % 3), 1, 6, '#7aa85a');
        }
        if (sc.redPath) {
          for (let y = 70; y < SH; y++) { const half = 2 + (y - 70) * 0.7; R(ctx, 96 - half, y, half * 2, 1, '#b5523b'); }
          for (let i = 0; i < 80; i++) { const y = 72 + hash(i, 8, 9) * 48, half = 2 + (y - 70) * 0.7; P(ctx, 96 + (hash(i, 9, 9) - 0.5) * half * 2, y, '#8f3e2c'); }
        }
        ctx.fillStyle = 'rgba(255,250,200,.10)';
        for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(40 + i * 40, 0); ctx.lineTo(54 + i * 40, 0); ctx.lineTo(24 + i * 40, 100); ctx.lineTo(14 + i * 40, 100); ctx.fill(); }
        break;
      }
      case 'cave': {
        R(ctx, 0, 0, SW, SH, '#141012');
        [['#2a2325', 92, 58], ['#352c2e', 74, 46], ['#43383a', 56, 34], ['#54474a', 38, 22], ['#1e1819', 22, 13]].forEach(([c, rx, ry]) => {
          ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(96, 62, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
        });
        for (let y = 74; y < SH; y++) { const half = 6 + (y - 74) * 1.6; R(ctx, 96 - half, y, half * 2, 1, y % 4 ? '#3d3436' : '#463c3e'); }
        // 용암석주
        R(ctx, 92, 46, 8, 30, '#6a5650'); R(ctx, 93, 46, 2, 30, '#86706a'); R(ctx, 89, 72, 14, 4, '#5a4a45');
        for (let y = 48; y < 74; y += 4) R(ctx, 92, y, 8, 1, '#574640');
        [[30, 40], [162, 40], [52, 78], [140, 78]].forEach(([x, y]) => {
          ctx.fillStyle = 'rgba(255,170,80,.18)'; ctx.beginPath(); ctx.arc(x, y, 14, 0, Math.PI * 2); ctx.fill();
          R(ctx, x - 1, y - 1, 3, 3, '#ffcf7a');
        });
        break;
      }
      case 'oreum': {
        sky(ctx, 80); cloud(ctx, 14, 14, 26); cloud(ctx, 140, 8, 30);
        R(ctx, 0, 78, SW, 10, '#8ab98a');
        hillSil(ctx, 30, 76, 34, 12, '#8ab98a', '#7aa97a'); hillSil(ctx, 170, 76, 30, 10, '#8ab98a', '#7aa97a');
        if (sc.gentle) {
          [[60, 80, 70, 22], [140, 82, 60, 18], [100, 86, 90, 14]].forEach(([cx, base, rx, h]) => hillSil(ctx, cx, base, rx, h, '#7cc45a', '#6db54e'));
        } else {
          const rx = sc.big ? 78 : 60, h = sc.big ? 52 : 34;
          for (let x = -rx; x <= rx; x++) {
            let hh = h * Math.cos((x / rx) * Math.PI / 2) ** 0.9;
            if (sc.crater && Math.abs(x) < rx * 0.35) hh = Math.min(hh, h * 0.9 - (1 - Math.abs(x) / (rx * 0.35)) * 3);
            hh = Math.round(hh);
            for (let y = 0; y < hh; y++) {
              const l = -x / rx * 0.5 + y / hh * 0.6 + (noise((x + 200) / 4, y / 4, 8) - 0.5) * 0.4;
              P(ctx, 96 + x, 86 - y, l > 0.55 ? '#a3e27e' : l > 0.25 ? '#86cf62' : l > -0.05 ? '#6db54e' : '#57a03f');
            }
          }
          let sx = 96, sy = 86;
          for (let i = 0; i < h * 0.85; i++) { R(ctx, sx, sy, 2, 1, '#d1ad6f'); sy--; if (i % 5 === 0) sx += i % 10 === 0 ? 3 : -3; }
        }
        R(ctx, 0, 86, SW, 34, '#5fa544');
        for (let x = 0; x < SW; x++) R(ctx, x, 86, 1, 1 + (hash(x, 1, 2) * 3 | 0), '#6db54e');
        break;
      }
      case 'shop': {
        // 16비트 가게 안: 나무 벽(결), 바다가 보이는 창, 메뉴판, 선반, 조명, 카운터
        R(ctx, 0, 0, SW, 74, '#8a5a3b');
        for (let x = 0; x < SW; x += 12) { R(ctx, x, 0, 1, 74, '#5e3a24'); R(ctx, x + 1, 0, 1, 74, '#a8714c'); for (let y = 4; y < 74; y += 9) if (hash(x, y, 5) < .5) R(ctx, x + 3 + hash(x, y, 6) * 5, y, 3, 1, '#7a4e33'); }
        R(ctx, 0, 0, SW, 3, '#5e3a24');
        // 창 (바다 풍경)
        R(ctx, 16, 10, 68, 44, '#3a2416'); R(ctx, 17, 11, 66, 42, '#f4ecd8');
        R(ctx, 19, 13, 62, 20, '#94d2fa'); for (let x = 19; x < 81; x += 2) P(ctx, x, 22, '#b4e2fb');
        R(ctx, 60, 25, 21, 8, '#5fa544'); R(ctx, 64, 23, 14, 2, '#5fa544'); R(ctx, 60, 25, 21, 1, '#8fd36a');
        R(ctx, 19, 33, 62, 18, '#36b5df'); R(ctx, 19, 33, 62, 2, '#7fe0d6'); for (let i = 0; i < 8; i++) R(ctx, 22 + i * 7, 38 + (i % 3) * 4, 4, 1, '#d8f6ff');
        R(ctx, 49, 13, 2, 38, '#f4ecd8'); R(ctx, 19, 32, 62, 1, '#e3d6b8');
        R(ctx, 14, 54, 72, 3, '#6b4423'); R(ctx, 14, 54, 72, 1, '#a8714c');
        // 메뉴판
        R(ctx, 112, 8, 62, 38, '#5e3a24'); R(ctx, 114, 10, 58, 34, '#22304a'); R(ctx, 114, 10, 58, 2, '#33476a');
        R(ctx, 120, 13, 22, 3, '#ffcf4a');
        ['#f4e9d0', '#f4e9d0', '#f4e9d0', '#f4e9d0'].forEach((c, i) => { R(ctx, 120, 19 + i * 6, 24 + (i % 2) * 8, 2, c); R(ctx, 158, 19 + i * 6, 8, 2, '#ffcf4a'); });
        // 선반과 병
        R(ctx, 96, 52, 80, 3, '#5e3a24'); R(ctx, 96, 52, 80, 1, '#a8714c');
        [['#3fa36b', 7], ['#3fa36b', 7], ['#e8e0c8', 6], ['#ff9d2e', 5], ['#3f7fc9', 7], ['#d94f4f', 5], ['#e8e0c8', 6]].forEach(([col, hh], i) => {
          const bx = 100 + i * 10; R(ctx, bx, 52 - hh, 5, hh, '#1a1426'); R(ctx, bx + 1, 53 - hh, 3, hh - 1, col); R(ctx, bx + 1, 53 - hh, 1, hh - 2, 'rgba(255,255,255,.55)'); R(ctx, bx + 1, 50 - hh, 3, 2, '#1a1426');
        });
        // 조명
        R(ctx, 96, 0, 1, 6, '#2a2230'); R(ctx, 92, 6, 9, 4, '#2a2230'); R(ctx, 93, 7, 7, 2, '#ffcf4a');
        for (let i = 0; i < 18; i++) { const a = hash(i, 1, 8) * 1.6 + 0.8, r = 4 + hash(i, 2, 8) * 14; P(ctx, 96 + Math.cos(a) * r * 1.4, 10 + Math.sin(a) * r, 'rgba(255,220,140,.35)'); }
        // 카운터
        R(ctx, 0, 74, SW, 46, '#5b3a24'); R(ctx, 0, 74, SW, 5, '#c08a5c'); R(ctx, 0, 74, SW, 1, '#e0aa76'); R(ctx, 0, 79, SW, 2, '#3a2416');
        for (let x = 0; x < SW; x += 24) { R(ctx, x, 81, 1, 39, '#3f2818'); R(ctx, x + 1, 81, 1, 39, '#6e4a30'); }
        for (let i = 0; i < 30; i++) R(ctx, hash(i, 7, 7) * SW, 84 + hash(i, 8, 7) * 34, 4, 1, '#4d311e');
        // 귤 바구니 · 물병
        R(ctx, 136, 70, 30, 5, '#1a1426'); R(ctx, 137, 71, 28, 3, '#a8703a'); for (let x = 138; x < 164; x += 3) P(ctx, x, 72, '#7a4e26');
        [[139, 66], [145, 65], [151, 66], [157, 65], [142, 62], [148, 62], [154, 62]].forEach(([ox, oy]) => { R(ctx, ox, oy, 5, 5, '#1a1426'); R(ctx, ox + 1, oy + 1, 3, 3, '#ff9d2e'); P(ctx, ox + 1, oy + 1, '#ffd27a'); P(ctx, ox + 2, oy, '#3f8a34'); });
        R(ctx, 19, 61, 12, 13, '#1a1426'); R(ctx, 20, 62, 10, 11, '#e9f4f7'); R(ctx, 20, 62, 2, 11, '#ffffff'); R(ctx, 21, 59, 8, 3, '#1a1426'); R(ctx, 22, 60, 6, 1, '#c9d6dc');
        break;
      }
      // ----- 프롤로그: 서울의 밤 퇴근길 -----
      case 'city': {
        ['#0c0f26', '#121636', '#191d44', '#20244f'].forEach((c, i) => R(ctx, 0, i * 16, SW, 16, c));
        R(ctx, 0, 64, SW, 20, '#20244f');
        for (let i = 0; i < 14; i++) P(ctx, hash(i, 3, 9) * SW, hash(i, 4, 9) * 40, '#5a5f8f');
        [[0, 30, 26], [28, 18, 22], [52, 36, 30], [84, 10, 24], [110, 26, 28], [140, 14, 22], [164, 32, 28]].forEach(([x, top, w], k) => {
          R(ctx, x, top, w, 90 - top, k % 2 ? '#262a52' : '#2c3060');
          for (let wy = top + 4; wy < 84; wy += 6) for (let wx = x + 3; wx < x + w - 3; wx += 5) {
            R(ctx, wx, wy, 3, 3, hash(wx, wy, k) > 0.62 ? '#ffe9a0' : '#1d2147');
          }
        });
        R(ctx, 0, 90, SW, 30, '#2b2d3a'); R(ctx, 0, 90, SW, 3, '#4a4c5c');
        for (let x = 4; x < SW; x += 24) R(ctx, x, 104, 12, 2, '#6b6d7a');
        [30, 110, 176].forEach((x) => { R(ctx, x, 54, 2, 36, '#555869'); R(ctx, x - 3, 52, 8, 3, '#7d8094'); });
        break;
      }
      case 'crosswalk': {
        ['#0c0f26', '#121636', '#191d44'].forEach((c, i) => R(ctx, 0, i * 14, SW, 14, c));
        R(ctx, 0, 42, SW, 30, '#262a52');
        for (let wx = 4; wx < SW; wx += 8) R(ctx, wx, 46 + (wx % 3), 4, 3, hash(wx, 1, 5) > 0.6 ? '#ffe9a0' : '#1d2147');
        R(ctx, 0, 72, SW, 48, '#2b2d3a');
        for (let i = 0; i < 7; i++) R(ctx, 20 + i * 22, 82, 14, 30, '#d8d8dc');
        R(ctx, 160, 34, 2, 40, '#555869'); R(ctx, 156, 28, 10, 14, '#1b1d2a');
        // 건너편 빌딩과 옥외 광고판 (바다 화면은 paintLife에서 움직임)
        R(ctx, 22, 2, 100, 70, '#1e2246');
        for (let wy = 50; wy < 70; wy += 6) for (let wx = 26; wx < 118; wx += 6) R(ctx, wx, wy, 3, 3, hash(wx, wy, 7) > 0.7 ? '#ffe9a0' : '#171a3a');
        R(ctx, 28, 6, 88, 38, '#3a3d55'); R(ctx, 30, 8, 84, 34, '#0e2a3a');
        R(ctx, 44, 44, 2, 6, '#3a3d55'); R(ctx, 98, 44, 2, 6, '#3a3d55');
        break;
      }
      case 'headlights': {
        R(ctx, 0, 0, SW, SH, '#1a1b2a');
        R(ctx, 0, 72, SW, 48, '#2b2d3a');
        // 화면을 꽉 채운 트럭 앞모습: 앞유리, 그릴, 범퍼
        R(ctx, 18, 4, 156, 112, '#3a3d55'); R(ctx, 26, 10, 140, 34, '#151726'); R(ctx, 30, 14, 60, 4, '#2a2d45');
        for (let y = 52; y < 92; y += 5) R(ctx, 84, y, 24, 2, '#23253a');
        R(ctx, 14, 100, 164, 12, '#5b5e74'); R(ctx, 86, 102, 20, 6, '#f4e9d0');
        break;
      }
      case 'white': R(ctx, 0, 0, SW, SH, '#ffffff'); break;
      case 'black': R(ctx, 0, 0, SW, SH, '#05060f'); break;
      // ----- 제주열방대학 (첫 베이스) -----
      case 'campus': {
        sky(ctx, 56, true); cloud(ctx, 24, 12, 26);
        hillSil(ctx, 150, 58, 46, 14, '#7cc45a', '#6db54e');
        R(ctx, 0, 58, SW, 62, '#6db54e');
        for (let x = 0; x < SW; x++) R(ctx, x, 58, 1, 1 + (hash(x, 2, 7) * 2 | 0), '#86cf62');
        const bld = (x, y, w, h, roof, roofD) => {
          R(ctx, x, y, w, h, '#f4ecd8'); R(ctx, x + w - 3, y, 3, h, '#ddd2b8');
          R(ctx, x - 2, y - 4, w + 4, 4, roof); R(ctx, x - 2, y - 1, w + 4, 1, roofD);
          for (let wx = x + 4; wx < x + w - 5; wx += 7) for (let wy = y + 4; wy < y + h - 6; wy += 8) R(ctx, wx, wy, 4, 4, '#ffe08a');
        };
        bld(14, 50, 56, 30, '#3f7fc9', '#2e5f99');
        bld(84, 44, 46, 36, '#e0763a', '#b85a26');
        bld(140, 56, 40, 24, '#4fa36b', '#367a4e');
        R(ctx, 100, 66, 10, 14, '#5b3a24');
        for (let i = 0; i < 9; i++) tree(ctx, 6 + i * 22, 92 + (i % 2) * 3, i % 3 === 0);
        R(ctx, 92, 80, 26, 40, '#dcc48f');
        R(ctx, 60, 84, 1, 10, '#6b4a2f'); R(ctx, 52, 80, 18, 6, '#2b2f55'); R(ctx, 53, 81, 16, 4, '#f4e9d0');
        break;
      }
      default: sky(ctx, SH);
    }
  }

  function paintLife(ctx, sc, t) {
    const ph = Math.floor(t / 280);
    const waves = (y0, y1) => {
      for (let y = y0; y < y1; y += 4) for (let x = 0; x < SW; x += 14) R(ctx, (x + ph * 2 + y * 3) % SW, y, 4, 1, '#d8f6ff');
    };
    const blades = (x0, y, n, gap) => {
      for (let i = 0; i < n; i++) {
        const hx = x0 + i * gap, hy = y - 18 + (i % 2) * 2;
        for (let b = 0; b < 3; b++) { const a = t / 500 + i + b * 2.094; plotLine(hx, hy, hx + Math.cos(a) * 6, hy + Math.sin(a) * 6, (x, yy) => P(ctx, x, yy, '#ffffff')); }
      }
    };
    switch (sc.type) {
      case 'beach':
        waves(55, 82);
        R(ctx, 0, 83 + (ph % 2), SW, 1, '#ffffff');
        if (sc.windmills) blades(120, 52, 5, 13);
        break;
      case 'view': waves(36, 74); break;
      case 'olle': {
        waves(48, 70);
        if (sc.windmills) blades(130, 46, 4, 14);
        const f = ph % 2;
        R(ctx, 152, 68 + f, 9, 2, '#2e7fd1'); R(ctx, 152, 71 - f, 8, 2, '#f28c28');
        break;
      }
      case 'forest':
        if (sc.pond) for (let i = 0; i < 6; i++) R(ctx, 60 + ((i * 17 + ph * 3) % 70), 101 + (i % 3) * 2, 6, 1, '#4f9a96');
        for (let i = 0; i < 8; i++) { const x = (i * 29 + ph) % SW, y = 30 + (i * 13 + ph * 2) % 60; P(ctx, x, y, '#fff6b0'); }
        break;
      case 'cave':
        if (ph % 3 === 0) P(ctx, 96, 44, '#9fd8f2');
        break;
      case 'oreum':
        if (sc.grass || sc.crater) {
          for (let i = 0; i < 46; i++) {
            const x = (i * 4.3) | 0, sway = (Math.floor(t / 400 + i) % 2);
            R(ctx, x + sway, 98 + (i % 4) * 4, 1, 10, '#eadfb6'); P(ctx, x + sway + 1, 97 + (i % 4) * 4, '#fff6dc');
          }
        }
        break;
      case 'shop':
        R(ctx, 21, 34 + (ph % 2) * 3, 28, 1, '#d8f6ff');
        break;
      case 'city': {
        // 축 처진 주인공이 터벅터벅 걷는다
        const x = 60 + (Math.floor(t / 120) % 80), b = Math.floor(t / 300) % 2;
        R(ctx, x, 74 + b, 6, 5, '#e8c39e'); R(ctx, x, 73 + b, 6, 2, '#2a2230');
        R(ctx, x - 1, 79 + b, 8, 9, '#3b3f5c'); R(ctx, x + 6, 82 + b, 4, 4, '#5b3a24');
        R(ctx, x, 88, 2, 2, '#1b1d2a'); R(ctx, x + 4, 88, 2, 2, '#1b1d2a');
        const cx = (t / 6) % (SW + 60) - 30; R(ctx, cx, 96, 22, 6, '#5a3040'); R(ctx, cx + 20, 97, 2, 2, '#ffe9a0');
        break;
      }
      case 'crosswalk': {
        const red = Math.floor(t / 500) % 2;
        R(ctx, 158, 31, 6, 4, red ? '#e5534b' : '#3a1c22'); R(ctx, 158, 36, 6, 4, '#1c3a22');
        // 광고판 속 제주 바다: 하늘, 수평선, 출렁이는 에메랄드 물결, 모래
        const BX = 30, BY = 8, BW = 84;
        R(ctx, BX, BY, BW, 10, '#9fd8f2'); R(ctx, BX, BY + 6, BW, 4, '#c6ecfb');
        R(ctx, BX + 62, BY + 2, 6, 6, '#fff6c8');
        ['#2a8fc9', '#22a7b8', '#2fc4b2', '#56d6c0', '#86e3cf'].forEach((c, i) => R(ctx, BX, BY + 10 + i * 4, BW, 4, c));
        R(ctx, BX, BY + 30, BW, 4, '#f1e3b8');
        for (let i = 0; i < 9; i++) {
          const wx = BX + ((i * 23 + t / 40) % BW), wy = BY + 12 + (i % 5) * 4 + Math.round(Math.sin(t / 300 + i));
          R(ctx, Math.floor(wx), wy, Math.min(6, BX + BW - wx), 1, '#e6fbff');
        }
        const sw = BX + ((t / 25) % (BW + 20)) - 10; R(ctx, Math.max(BX, sw), BY + 29, Math.max(0, Math.min(10, BX + BW - sw)), 1, '#ffffff');
        for (let i = 0; i < 4; i++) { if (Math.floor(t / 200 + i * 3) % 5 === 0) R(ctx, BX + 8 + i * 19, BY + 14 + (i % 3) * 4, 1, 1, '#ffffff'); }
        // 광고판 빛이 길바닥에 번짐
        ctx.fillStyle = 'rgba(86,214,192,0.10)'; ctx.fillRect(BX - 6, 72, BW + 12, 20);
        ctx.fillStyle = 'rgba(86,214,192,0.06)'; ctx.fillRect(BX - 14, 92, BW + 28, 20);
        R(ctx, 92, 62, 6, 5, '#e8c39e'); R(ctx, 92, 61, 6, 2, '#2a2230'); R(ctx, 91, 67, 8, 10, '#3b3f5c'); R(ctx, 98, 70, 4, 4, '#5b3a24');
        break;
      }
      case 'headlights': {
        const k = (Math.sin(t / 90) + 1) / 2, r = 22 + k * 6;
        [[58, 70], [134, 70]].forEach(([cx, cy]) => {
          for (let y = -r * 2; y <= r * 2; y++) {
            const w = Math.sqrt(Math.max(0, r * r * 4 - y * y)) * 0.9;
            ctx.fillStyle = 'rgba(255,248,214,0.10)'; ctx.fillRect(cx - w, cy + y, w * 2, 1);
          }
          for (let y = -r; y <= r; y++) { const w = Math.sqrt(r * r - y * y); ctx.fillStyle = '#fff8d6'; ctx.fillRect(Math.round(cx - w), cy + y, Math.round(w * 2), 1); }
        });
        break;
      }
      case 'campus': {
        for (let i = 0; i < 4; i++) { const x = (i * 47 + t / 70) % (SW + 20) - 10; P(ctx, x, 20 + i * 6, '#ffffff'); P(ctx, x + 2, 19 + i * 6, '#ffffff'); P(ctx, x + 1, 20 + i * 6, '#ffffff'); }
        break;
      }
    }
  }

  const sceneCache = new Map();
  function staticFor(sc) {
    const key = JSON.stringify(sc);
    if (!sceneCache.has(key)) {
      const cv = document.createElement('canvas'); cv.width = SW; cv.height = SH;
      paintStatic(cv.getContext("2d"), sc);
      enhance16(cv);
      sceneCache.set(key, cv);
    }
    return sceneCache.get(key);
  }
  function drawScene(ctx, sc, t) {
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(staticFor(sc), 0, 0);
    paintLife(ctx, sc, t);
  }
  const thumbCache = new Map();
  function sceneImage(sc) {
    const key = JSON.stringify(sc);
    if (!thumbCache.has(key)) {
      const cv = document.createElement('canvas'); cv.width = SW; cv.height = SH;
      drawScene(cv.getContext('2d'), sc, 0);
      thumbCache.set(key, cv.toDataURL());
    }
    return thumbCache.get(key);
  }

  // ---------- 사장님 (16비트 반신, 40x48. 사진 받으면 교체) ----------
  function drawOwner(ctx, face) {
    ctx.clearRect(0, 0, 40, 48);
    const O = '#1a1426';
    const ell = (cx, cy, rx, ry, col) => { for (let y = -ry; y <= ry; y++) { const w = Math.round(rx * Math.sqrt(Math.max(0, 1 - (y * y) / (ry * ry)))); R(ctx, cx - w, cy + y, w * 2 + 1, 1, col); } };
    // 몸 (셔츠 + 앞치마)
    ell(20, 47, 18, 13, O); ell(20, 47, 17, 12, '#f4f1ea'); ell(20, 48, 17, 10, '#d9d2c4'); ell(20, 47, 15, 11, '#f4f1ea');
    R(ctx, 10, 38, 20, 10, O); R(ctx, 11, 39, 18, 9, '#2f6f8f'); R(ctx, 11, 39, 3, 9, '#4a8fb0'); R(ctx, 25, 40, 4, 8, '#245670');
    R(ctx, 12, 35, 2, 4, '#2f6f8f'); R(ctx, 26, 35, 2, 4, '#2f6f8f');
    R(ctx, 15, 42, 10, 5, O); R(ctx, 16, 43, 8, 3, '#245670');
    R(ctx, 18, 39, 4, 4, O); R(ctx, 19, 40, 2, 2, '#ff9d2e'); P(ctx, 20, 39, '#3f8a34');
    // 목
    R(ctx, 16, 27, 8, 8, O); R(ctx, 17, 27, 6, 8, '#d9a57c'); R(ctx, 17, 27, 6, 3, '#c48e66');
    R(ctx, 14, 33, 12, 2, '#ffffff'); P(ctx, 20, 34, O);
    // 머리
    ell(20, 17, 11, 12, O); ell(20, 17, 10, 11, '#f2c49b'); ell(23, 20, 7, 8, '#e8b58a'); ell(19, 16, 8, 9, '#f2c49b');
    R(ctx, 8, 16, 3, 6, O); R(ctx, 9, 17, 2, 4, '#e8b58a'); R(ctx, 29, 16, 3, 6, O); R(ctx, 29, 17, 2, 4, '#d9a57c');
    // 머리카락
    ell(20, 9, 11, 6, O); ell(20, 9, 10, 5, '#3a2a22'); R(ctx, 9, 9, 3, 8, '#3a2a22'); R(ctx, 28, 9, 3, 8, '#3a2a22');
    R(ctx, 12, 11, 16, 2, '#3a2a22'); R(ctx, 13, 13, 4, 1, '#3a2a22'); R(ctx, 21, 13, 5, 1, '#3a2a22');
    R(ctx, 14, 6, 8, 1, '#6a4a34'); R(ctx, 13, 7, 3, 2, '#5a4030'); P(ctx, 24, 6, '#5a4030');
    // 얼굴
    const f = face || 'basic';
    R(ctx, 13, 15, 5, 1, '#3a2a22'); R(ctx, 23, 15, 5, 1, '#3a2a22');
    if (f === 'smile') {
      R(ctx, 13, 18, 1, 1, O); R(ctx, 14, 17, 3, 1, O); R(ctx, 17, 18, 1, 1, O);
      R(ctx, 23, 18, 1, 1, O); R(ctx, 24, 17, 3, 1, O); R(ctx, 27, 18, 1, 1, O);
      R(ctx, 15, 24, 10, 1, O); R(ctx, 16, 25, 8, 2, '#7a2a22'); R(ctx, 17, 25, 6, 1, '#ffffff'); R(ctx, 16, 27, 8, 1, O); P(ctx, 15, 25, O); P(ctx, 24, 25, O);
    } else if (f === 'surprise') {
      R(ctx, 13, 13, 5, 1, '#3a2a22'); R(ctx, 23, 13, 5, 1, '#3a2a22');
      R(ctx, 14, 16, 3, 4, O); R(ctx, 24, 16, 3, 4, O); P(ctx, 14, 16, '#ffffff'); P(ctx, 24, 16, '#ffffff');
      R(ctx, 18, 23, 4, 4, O); R(ctx, 19, 24, 2, 2, '#7a2a22');
    } else {
      R(ctx, 13, 18, 5, 1, O); P(ctx, 13, 17, O); R(ctx, 23, 18, 5, 1, O); P(ctx, 27, 17, O);
      R(ctx, 17, 24, 6, 1, O); P(ctx, 16, 23, O); P(ctx, 23, 23, O);
    }
    R(ctx, 19, 19, 2, 3, '#d9a57c'); P(ctx, 20, 22, '#c48e66');
    R(ctx, 11, 21, 3, 2, '#f0a08a'); R(ctx, 26, 21, 3, 2, '#f0a08a');
  }

  // 이용원 간사 (40x48): 운영처 간사. 단정한 단발, 동그란 안경, 초록 조끼에 이름표
  function drawGansa(ctx, face) {
    ctx.clearRect(0, 0, 40, 48);
    const O = '#1a1426';
    const ell = (cx, cy, rx, ry, col) => { for (let y = -ry; y <= ry; y++) { const w = Math.round(rx * Math.sqrt(Math.max(0, 1 - (y * y) / (ry * ry)))); R(ctx, cx - w, cy + y, w * 2 + 1, 1, col); } };
    // 몸 (흰 셔츠 + 초록 조끼 + 이름표)
    ell(20, 47, 18, 13, O); ell(20, 47, 17, 12, '#f4f1ea'); ell(20, 48, 17, 10, '#dcd6ca');
    R(ctx, 9, 37, 22, 11, O); R(ctx, 10, 38, 20, 10, '#3f8a5a'); R(ctx, 10, 38, 3, 10, '#5aa874'); R(ctx, 26, 39, 4, 9, '#2f6a44');
    R(ctx, 17, 36, 6, 12, '#f4f1ea'); R(ctx, 19, 38, 2, 9, '#d94f4f'); P(ctx, 20, 37, '#a83838');
    R(ctx, 11, 41, 6, 4, O); R(ctx, 12, 42, 4, 2, '#ffffff'); R(ctx, 12, 42, 4, 1, '#3f7fc9');
    // 목
    R(ctx, 16, 27, 8, 9, O); R(ctx, 17, 27, 6, 9, '#f2c49b'); R(ctx, 17, 27, 6, 3, '#e0ad86');
    R(ctx, 15, 34, 4, 2, '#ffffff'); R(ctx, 21, 34, 4, 2, '#ffffff');
    // 머리
    ell(20, 17, 11, 12, O); ell(20, 17, 10, 11, '#f6cfa8'); ell(23, 20, 7, 8, '#eebd94'); ell(19, 16, 8, 9, '#f6cfa8');
    // 머리카락 (단정한 단발)
    ell(20, 10, 12, 7, O); ell(20, 10, 11, 6, '#2a2028');
    R(ctx, 8, 10, 4, 15, O); R(ctx, 9, 10, 3, 14, '#2a2028'); R(ctx, 28, 10, 4, 15, O); R(ctx, 28, 10, 3, 14, '#2a2028');
    R(ctx, 11, 11, 18, 3, '#2a2028'); R(ctx, 11, 14, 3, 1, '#2a2028'); R(ctx, 26, 14, 3, 1, '#2a2028');
    R(ctx, 14, 6, 9, 1, '#4a3a48'); R(ctx, 12, 8, 3, 2, '#3a2e3a');
    // 안경
    const f = face || 'basic';
    R(ctx, 12, 16, 7, 6, O); R(ctx, 13, 17, 5, 4, '#e8f4fa'); R(ctx, 21, 16, 7, 6, O); R(ctx, 22, 17, 5, 4, '#e8f4fa'); R(ctx, 19, 17, 2, 1, O);
    if (f === 'smile') {
      R(ctx, 14, 19, 3, 1, O); P(ctx, 13, 20, O); P(ctx, 17, 20, O); R(ctx, 23, 19, 3, 1, O); P(ctx, 22, 20, O); P(ctx, 26, 20, O);
      R(ctx, 16, 24, 8, 1, O); R(ctx, 17, 25, 6, 1, '#c0505a'); P(ctx, 15, 23, O); P(ctx, 24, 23, O);
    } else if (f === 'surprise') {
      R(ctx, 14, 18, 2, 2, O); R(ctx, 24, 18, 2, 2, O);
      R(ctx, 12, 14, 5, 1, '#2a2028'); R(ctx, 23, 14, 5, 1, '#2a2028');
      R(ctx, 18, 24, 4, 3, O); R(ctx, 19, 25, 2, 1, '#c0505a');
    } else {
      R(ctx, 14, 18, 2, 2, O); R(ctx, 24, 18, 2, 2, O); P(ctx, 14, 18, '#ffffff'); P(ctx, 24, 18, '#ffffff');
      R(ctx, 17, 24, 6, 1, O); P(ctx, 16, 23, O); P(ctx, 23, 23, O);
    }
    P(ctx, 20, 22, '#e0ad86');
    R(ctx, 11, 22, 2, 2, '#f4a8a0'); R(ctx, 27, 22, 2, 2, '#f4a8a0');
  }

  // 흑돼지 샤브샤브 냄비 (48x36). 김이 모락모락 올라감
  function drawShabu(ctx, t) {
    ctx.clearRect(0, 0, 48, 36);
    // 위에서 비스듬히 내려다본 냄비: 타원 테두리 안에 국물과 건더기가 보임
    const ell = (cx, cy, rx, ry, col) => { for (let y = -ry; y <= ry; y++) { const w = Math.round(rx * Math.sqrt(1 - (y * y) / (ry * ry))); R(ctx, cx - w, cy + y, w * 2, 1, col); } };
    R(ctx, 6, 26, 36, 8, '#4a4e62'); ell(24, 26, 18, 6, '#4a4e62');           // 냄비 옆면
    R(ctx, 6, 26, 36, 2, '#5b5e74');
    R(ctx, 1, 18, 5, 3, '#3b3f5c'); R(ctx, 42, 18, 5, 3, '#3b3f5c');         // 손잡이
    ell(24, 19, 20, 10, '#9aa0b4'); ell(24, 19, 18, 9, '#6b7088');            // 테두리
    ell(24, 20, 17, 8, '#e3a35a'); ell(24, 19, 15, 6, '#efb870');            // 국물
    // 흑돼지 (분홍 살 + 검은 껍질)
    [[11, 15], [20, 13], [28, 16], [15, 21]].forEach(([x, y]) => { R(ctx, x, y, 9, 4, '#f2a9a0'); R(ctx, x, y, 9, 1, '#2a2230'); R(ctx, x + 2, y + 2, 4, 1, '#ffd2cc'); });
    // 쑥갓 · 배추 · 버섯 · 대파
    R(ctx, 30, 21, 6, 3, '#4fa36b'); R(ctx, 32, 20, 3, 1, '#6cc04a'); R(ctx, 9, 20, 4, 3, '#6cc04a');
    R(ctx, 25, 21, 4, 2, '#f4ecd8'); R(ctx, 26, 23, 2, 1, '#d8cdb2');
    R(ctx, 34, 15, 2, 2, '#f4f1ea'); R(ctx, 36, 17, 2, 2, '#9fd27a');
    // 보글보글
    if (Math.floor(t / 250) % 2) { P(ctx, 19, 19, '#fff6dc'); P(ctx, 33, 19, '#fff6dc'); P(ctx, 12, 18, '#fff6dc'); } else { P(ctx, 24, 17, '#fff6dc'); P(ctx, 29, 24, '#fff6dc'); P(ctx, 16, 25, '#fff6dc'); }
    // 김
    for (let i = 0; i < 6; i++) {
      const ph = ((t / 900) + i / 6) % 1, x = 10 + i * 5 + Math.round(Math.sin(t / 400 + i * 2) * 1.5), y = 12 - Math.floor(ph * 11);
      ctx.fillStyle = `rgba(255,255,255,${(0.8 * (1 - ph)).toFixed(2)})`; ctx.fillRect(x, y, 2, 2);
    }
  }
  // 바위 뒤 그림자 몬스터: 돌하르방을 닮은 검은 실루엣 + 빨간 눈 (14x18)
  function drawShadowMonster(ctx) {
    const rows = [
      '....######....', '...########...', '...########...', '..##########..', '..#rr####rr#..', '..##########..',
      '..####..####..', '...########...', '..##########..', '.############.', '.##.######.##.', '.##.######.##.',
      '.############.', '..##########..', '..##########..', '..####..####..', '..####..####..', '.#####..#####.',
    ];
    ctx.clearRect(0, 0, 14, 18);
    rows.forEach((r, y) => [...r].forEach((c, x) => { if (c === '#') P(ctx, x, y, '#14121e'); if (c === 'r') P(ctx, x, y, '#ff4d4d'); }));
  }

  return { buildMap, drawMapLife, signpost, exclaim, hero, setCape, capeColors: () => heroCapeCols, drawScene, sceneImage, drawOwner, drawGansa, plotLine, drawShabu, drawShadowMonster, SW, SH };
})();
