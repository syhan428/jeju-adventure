// 타이틀 화면 (16비트, 180x320). 서우봉 아래 돌담길에서 용사가 슈바르방과 맞서는 장면.
const TITLE_ART = (() => {
  'use strict';
  const W = 180, H = 320, O = '#1a1426';
  const R = (c, x, y, w, h, col) => { c.fillStyle = col; c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
  const P = (c, x, y, col) => R(c, x, y, 1, 1, col);
  const hash = (x, y, s = 0) => { let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 982451653)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const ell = (c, cx, cy, rx, ry, col) => { for (let y = -ry; y <= ry; y++) { const w = Math.round(rx * Math.sqrt(Math.max(0, 1 - (y * y) / (ry * ry)))); R(c, cx - w, cy + y, w * 2 + 1, 1, col); } };
  const ellO = (c, cx, cy, rx, ry, col) => { ell(c, cx, cy, rx + 1, ry + 1, O); ell(c, cx, cy, rx, ry, col); };
  const rr = (c, x, y, w, h, r, col) => { for (let yy = 0; yy < h; yy++) { const dy = yy < r ? r - yy : yy >= h - r ? yy - (h - r - 1) : 0; const dx = dy ? Math.round(r - Math.sqrt(Math.max(0, r * r - dy * dy))) : 0; R(c, x + dx, y + yy, w - dx * 2, 1, col); } };
  const rrO = (c, x, y, w, h, r, col) => { rr(c, x - 1, y - 1, w + 2, h + 2, r + 1, O); rr(c, x, y, w, h, r, col); };

  function bands(c, y0, y1, cols) {
    const bh = (y1 - y0) / cols.length;
    cols.forEach((col, i) => R(c, 0, y0 + i * bh, W, Math.ceil(bh) + 1, col));
    for (let i = 1; i < cols.length; i++) { const by = Math.round(y0 + i * bh); for (let x = 0; x < W; x += 2) { P(c, x + 1, by - 1, cols[i]); P(c, x, by, cols[i - 1]); } for (let x = 0; x < W; x += 4) P(c, x + 2, by - 2, cols[i]); }
  }
  function cloud(c, x, y, s) {
    const puffs = [[0, 6, 10, 6], [9, 2, 10, 8], [20, 0, 12, 10], [31, 4, 10, 7], [40, 7, 8, 5]].map(([a, b, rx, ry]) => [x + a * s, y + b * s, rx * s, ry * s]);
    puffs.forEach(([cx, cy, rx, ry]) => ell(c, cx, cy, rx + 1, ry + 1, '#8fb3da'));
    puffs.forEach(([cx, cy, rx, ry]) => ell(c, cx, cy, rx, ry, '#ffffff'));
    puffs.forEach(([cx, cy, rx, ry]) => { for (let yy = Math.round(ry * 0.3); yy <= ry; yy++) { const w = Math.round(rx * Math.sqrt(Math.max(0, 1 - (yy * yy) / (ry * ry)))); R(c, cx - w, cy + yy, w * 2 + 1, 1, yy > ry * 0.6 ? '#c9dcf0' : '#e4eef9'); } });
    R(c, x - 8 * s, y + 9 * s, 56 * s, 3 * s, '#c9dcf0');
  }

  // ---------- 움직이지 않는 배경 ----------
  let cache = null;
  function paintStatic() {
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const c = cv.getContext('2d');
    // 하늘
    bands(c, 0, 178, ['#2e7fd8', '#3a8ee0', '#4a9de6', '#5cacec', '#70baf0', '#86c8f3', '#9fd5f6', '#bde3f9']);
    // 바람결
    for (let i = 0; i < 7; i++) { const y = 20 + i * 22 + hash(i, 1) * 8, x = hash(i, 2) * 120; R(c, x, y, 30 + hash(i, 3) * 30, 1, 'rgba(255,255,255,.35)'); }
    cloud(c, -10, 58, 1); cloud(c, 128, 40, 0.8); cloud(c, 120, 118, 0.7); cloud(c, 4, 128, 0.6);
    // 한라산 (멀리)
    for (let x = 40; x < 150; x++) {
      const d = Math.abs(x - 98) / 58, h = Math.round(34 * Math.pow(Math.max(0, 1 - d), 1.3) + hash(x, 5) * 1.5);
      R(c, x, 178 - h, 1, h, x < 98 ? '#7a9cc4' : '#6a8bb5');
      if (h > 26) R(c, x, 178 - h, 1, Math.min(4, h - 26), '#ffffff');
      P(c, x, 178 - h, '#4f6d96');
    }
    // 바다
    bands(c, 178, 214, ['#2b6fc2', '#2f86d0', '#3aa0da', '#4fbde0', '#76d4e0']);
    for (let i = 0; i < 40; i++) R(c, hash(i, 7) * W, 180 + hash(i, 8) * 32, 3 + hash(i, 9) * 5, 1, 'rgba(255,255,255,.5)');
    // 작은 섬 (왼쪽)
    ellO(c, 18, 182, 18, 5, '#4f9a44'); R(c, 0, 182, 36, 4, '#3d7a37'); ell(c, 14, 179, 8, 2, '#6cc04a');
    // 서우봉 절벽 (오른쪽)
    c.save();
    for (let x = 96; x < W; x++) {
      const k = (x - 96) / (W - 96), top = Math.round(150 - Math.sin(k * Math.PI * 0.9) * 26 - k * 6 + hash(x, 11) * 2);
      R(c, x, top - 1, 1, 1, O);
      R(c, x, top, 1, 10, x % 7 < 4 ? '#5fae4a' : '#4f9a40');
      R(c, x, top, 1, 2, '#8fd36a');
      // 절벽 면 (줄무늬 바위)
      for (let y = top + 10; y < 222; y++) R(c, x, y, 1, 1, (y + Math.floor(x / 3)) % 9 < 2 ? '#8a6a52' : (y % 5 === 0 ? '#c49a74' : '#b0866a'));
      if (hash(x, 12) < .3) R(c, x, top + 10, 1, 3, '#4f9a40');
    }
    c.restore();
    // 땅 (돌담길)
    R(c, 0, 212, W, 108, '#c9a46f');
    for (let y = 212; y < H; y += 2) for (let x = (y / 2) % 2; x < W; x += 4) if (hash(x, y, 3) < .3) P(c, x, y, '#b8915c');
    // 길 (가운데 밝은 흙길, 아래로 갈수록 넓게)
    for (let y = 214; y < H; y++) { const k = (y - 214) / (H - 214), w = 30 + k * 120, cx = 92 + k * 6; R(c, cx - w / 2, y, w, 1, '#dcbb88'); if (y % 3 === 0) P(c, cx - w / 2 + hash(y, 1) * w, y, '#e8cfa0'); }
    // 풀밭 가장자리
    for (let y = 212; y < H; y++) { const k = (y - 212) / (H - 212); R(c, 0, y, 16 + k * 10, 1, '#6aab4a'); R(c, W - 14 - k * 8, y, 30, 1, '#6aab4a'); }
    // 돌담 (왼쪽, 오른쪽)
    const wall = (x0, y0, n, dir) => {
      for (let i = 0; i < n; i++) {
        const x = x0 + i * 9 * dir, y = y0 + i * 6, s = 1 + i * 0.12;
        for (let j = 0; j < 3; j++) { const sx = x + (j % 2) * 4 * s, sy = y - j * 5 * s, rx = 5 * s, ry = 3.4 * s; ell(c, sx, sy, rx + 1, ry + 1, O); ell(c, sx, sy, rx, ry, '#4d4e5e'); ell(c, sx - 1, sy - 1, rx - 2, ry - 1.5, '#6a6b7e'); P(c, sx + 1, sy, '#24242e'); P(c, sx - 2, sy + 1, '#24242e'); }
      }
    };
    wall(4, 236, 6, 0.4); wall(176, 232, 6, -0.4);
    // 유채꽃 덤불
    const yuchae = (cx, cy, r) => {
      ell(c, cx, cy, r + 1, r * 0.7 + 1, '#2f6a2a'); ell(c, cx, cy, r, r * 0.7, '#4f9a40'); ell(c, cx - 1, cy - 1, r * 0.7, r * 0.45, '#62b04a');
      for (let i = 0; i < r * 3; i++) { const fx = cx - r + hash(i, cx, 1) * r * 2, fy = cy - r * 0.6 + hash(i, cy, 2) * r * 1.1; R(c, fx - 1, fy - 1, 3, 3, '#a07a10'); R(c, fx, fy, 2, 2, '#ffd84a'); P(c, fx, fy, '#fff5b0'); }
    };
    yuchae(14, 220, 12); yuchae(164, 218, 12); yuchae(6, 300, 18); yuchae(176, 296, 16); yuchae(30, 268, 10); yuchae(156, 262, 9);
    // 큰 꽃 (앞쪽)
    [[10, 312], [24, 306], [170, 314], [152, 308]].forEach(([fx, fy]) => { for (let a = 0; a < 5; a++) { const px = fx + Math.cos(a * 1.256) * 3, py = fy + Math.sin(a * 1.256) * 3; ell(c, px, py, 2, 2, '#a07a10'); ell(c, px, py, 1, 1, '#ffd84a'); } P(c, fx, fy, '#f08a1e'); });
    cache = cv;
  }

  // ---------- 움직이는 것 ----------
  function shubar(c, t) {
    const bx = 112, by = 214 + Math.round(Math.sin(t / 700) * 1), raise = Math.sin(t / 420) * 3;
    // 그림자 · 보라 기운
    c.fillStyle = 'rgba(40,20,30,.35)'; ell(c, bx, by + 2, 30, 5, 'rgba(40,20,30,.35)');
    for (let i = 0; i < 26; i++) { const a = t / 900 + i * 0.24, r = 40 + Math.sin(t / 300 + i) * 4; P(c, bx + Math.cos(a) * r * 0.8, by - 50 + Math.sin(a) * r, `rgba(170,90,230,${(0.35 + 0.3 * Math.sin(t / 200 + i)).toFixed(2)})`); }
    const STONE = '#8d8f9a', STL = '#aeb0bc', STD = '#686a76';
    // 몸통
    rrO(c, bx - 22, by - 62, 44, 62, 12, STONE);
    rr(c, bx - 22, by - 60, 9, 56, 6, STL); rr(c, bx + 13, by - 58, 9, 56, 6, STD); R(c, bx - 13, by - 58, 26, 56, STONE);
    R(c, bx - 22, by - 4, 44, 2, STD);
    // 머리
    rrO(c, bx - 19, by - 92, 34, 34, 13, STONE); rr(c, bx - 18, by - 88, 8, 26, 4, STL); rr(c, bx + 8, by - 86, 7, 26, 4, STD);
    // 모자
    ellO(c, bx - 2, by - 90, 18, 6, '#7d7f8a'); ellO(c, bx - 2, by - 96, 12, 8, '#7d7f8a'); ell(c, bx - 6, by - 99, 5, 3, STL);
    // 얼굴 (붉은 눈)
    const glow = Math.floor(t / 400) % 5 === 0 ? '#ffd0d0' : '#ff3b3b';
    R(c, bx - 13, by - 80, 9, 2, '#3a3a46'); R(c, bx + 2, by - 80, 9, 2, '#3a3a46');
    ell(c, bx - 9, by - 75, 3, 2, O); ell(c, bx + 6, by - 75, 3, 2, O); R(c, bx - 10, by - 76, 3, 2, glow); R(c, bx + 5, by - 76, 3, 2, glow);
    ellO(c, bx - 2, by - 66, 4, 6, STONE); P(c, bx - 4, by - 69, STL); R(c, bx - 4, by - 61, 5, 1, STD);
    R(c, bx - 10, by - 57, 16, 2, '#3a3a46'); R(c, bx - 9, by - 56, 14, 1, '#5c5e6a');
    // 팔: 오른손 들어올림, 왼손 배 앞
    ellO(c, bx + 24, by - 52 - raise, 8, 14, STONE); ellO(c, bx + 28, by - 74 - raise, 9, 8, STONE); ell(c, bx + 25, by - 77 - raise, 4, 3, STL);
    for (let k = 0; k < 3; k++) R(c, bx + 22 + k * 4, by - 80 - raise, 1, 5, STD);
    ellO(c, bx - 14, by - 36, 13, 7, STONE); ell(c, bx - 17, by - 38, 6, 3, STL); for (let k = 0; k < 3; k++) R(c, bx - 20 + k * 5, by - 38, 1, 5, STD);
    // 돌 결
    for (let i = 0; i < 70; i++) { const px = bx - 24 + hash(i, 1, 4) * 48, py = by - 108 + hash(i, 2, 4) * 104; P(c, px, py, i % 3 ? '#5c5e6a' : STL); }
    // 금 (물든 자국)
    c.fillStyle = `rgba(170,90,230,${(0.6 + 0.3 * Math.sin(t / 250)).toFixed(2)})`;
    [[bx + 4, by - 40, 1, 8], [bx + 5, by - 33, 3, 1], [bx - 12, by - 20, 1, 6], [bx + 10, by - 70, 1, 5]].forEach(([x, y, w, h]) => c.fillRect(x, y, w, h));
  }
  function rocks(c, t) {
    for (let i = 0; i < 12; i++) {
      const a = t / 1400 + i * 0.52, r = 46 + (i % 3) * 14;
      const x = 108 + Math.cos(a) * r * 1.05, y = 150 + Math.sin(a) * r * 0.55 - (i % 4) * 8, s = 2 + (i % 3);
      ellO(c, x, y, s, s - 1, '#6d6f82'); P(c, x - 1, y - 1, '#a6a8b4');
    }
    // 흙먼지
    for (let i = 0; i < 10; i++) { const ph = (t / 1600 + i / 10) % 1; ell(c, 70 + i * 9, 230 - ph * 14, 3 + ph * 4, 2 + ph * 2, `rgba(255,240,220,${(0.5 * (1 - ph)).toFixed(2)})`); }
  }
  function hero(c, t) {
    const x = 58, y = 254, sway = Math.round(Math.sin(t / 220) * 2);
    ell(c, x + 2, y + 18, 18, 4, 'rgba(40,20,30,.35)');
    // 망토 (바람에 날림)
    c.fillStyle = O;
    const cape = (col, off) => { c.fillStyle = col; c.beginPath(); c.moveTo(x - 10 + off, y - 18 + off); c.lineTo(x + 10 - off, y - 18 + off); c.lineTo(x + 18 - off + sway, y + 6 - off); c.lineTo(x - 22 + off + sway * 2, y + 8 - off); c.closePath(); c.fill(); };
    cape(O, 0); cape('#c8312b', 1); c.fillStyle = '#951f1b'; c.fillRect(x + 4, y - 8, 10, 12); c.fillStyle = '#e85046'; c.fillRect(x - 12 + sway, y - 12, 4, 16);
    // 다리 (넓게 버팀)
    R(c, x - 12, y + 4, 8, 14, O); R(c, x - 11, y + 4, 6, 12, '#3b3346'); R(c, x - 12, y + 14, 8, 5, '#6b4423');
    R(c, x + 6, y + 2, 8, 16, O); R(c, x + 7, y + 2, 6, 14, '#3b3346'); R(c, x + 6, y + 14, 8, 5, '#6b4423');
    // 몸
    R(c, x - 9, y - 18, 18, 16, O); R(c, x - 8, y - 17, 16, 14, '#f1ece0'); R(c, x + 3, y - 17, 5, 14, '#d8d0c0'); R(c, x - 8, y - 5, 16, 2, '#8a5a2b');
    // 왼팔 (귤 들고 위로)
    R(c, x - 22, y - 26, 14, 6, O); R(c, x - 21, y - 25, 12, 4, '#f1ece0');
    ellO(c, x - 26, y - 30, 6, 6, '#ff9a1f'); ell(c, x - 28, y - 32, 2, 2, '#ffd27a'); R(c, x - 27, y - 38, 3, 3, '#3f8a34'); R(c, x - 24, y - 39, 4, 2, '#62a845');
    // 오른팔 (칼)
    R(c, x + 8, y - 16, 12, 6, O); R(c, x + 9, y - 15, 10, 4, '#f1ece0');
    // 머리 (뒷모습, 삐죽 머리)
    ellO(c, x, y - 28, 12, 11, '#6b3f22');
    for (let i = 0; i < 6; i++) { const hx = x - 11 + i * 4.4; c.fillStyle = O; c.beginPath(); c.moveTo(hx - 3, y - 32); c.lineTo(hx + (i - 2.5) * 1.6, y - 44 + Math.abs(i - 2.5) * 2); c.lineTo(hx + 4, y - 32); c.fill(); c.fillStyle = '#6b3f22'; c.beginPath(); c.moveTo(hx - 2, y - 32); c.lineTo(hx + (i - 2.5) * 1.6, y - 42 + Math.abs(i - 2.5) * 2); c.lineTo(hx + 3, y - 32); c.fill(); }
    ell(c, x - 4, y - 32, 5, 3, '#8a5630');
    R(c, x - 13, y - 28, 3, 5, O); R(c, x - 12, y - 27, 2, 3, '#f2c39a');
    // 칼 휘두르는 빛 (회전)
    const a0 = t / 380;
    for (let i = 0; i < 26; i++) {
      const a = a0 + i * 0.09, r = 46 - i * 0.4;
      const px = x + 30 + Math.cos(a) * r * 1.3, py = y - 30 + Math.sin(a) * r * 0.45;
      c.fillStyle = `rgba(120,190,255,${(0.9 - i / 30).toFixed(2)})`; c.fillRect(Math.round(px), Math.round(py), 3, 3);
      c.fillStyle = `rgba(255,255,255,${(0.95 - i / 28).toFixed(2)})`; c.fillRect(Math.round(px), Math.round(py), 2, 1);
    }
  }
  function sparkle(c, t) {
    for (let i = 0; i < 14; i++) { const x = hash(i, 21) * W, y = 182 + hash(i, 22) * 28; if ((Math.floor(t / 300) + i) % 5 === 0) { R(c, x, y, 3, 1, '#ffffff'); R(c, x + 1, y - 1, 1, 3, '#ffffff'); } }
  }

  function draw(c, t) {
    if (!cache) paintStatic();
    c.imageSmoothingEnabled = false;
    c.drawImage(cache, 0, 0);
    sparkle(c, t);
    rocks(c, t);
    shubar(c, t);
    hero(c, t);
  }
  return { draw, W, H };
})();
