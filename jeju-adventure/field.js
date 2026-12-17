// 필드(사냥터) 엔진: 위에서 내려다보는 맵을 돌아다니며 몹을 사냥하고 맨 위 출구로 간다.
// FIELD.start(route, opts) - opts: { lv, exp, cleared, onExp(lv, exp), onTangerine(n), onClear(), onFail(), onQuit() }
const FIELD = (() => {
  'use strict';
  const TS = 16, COLS = 11, VW = COLS * TS;
  const $ = (s) => document.querySelector(s);
  const R = (c, x, y, w, h, col) => { c.fillStyle = col; c.fillRect(Math.round(x), Math.round(y), w, h); };
  const P = (c, x, y, col) => R(c, x, y, 1, 1, col);
  const hash = (x, y, s = 0) => { let h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

  const THEMES = {
    sand:  { g: '#f0dcaa', d: '#e0c78f', l: '#f8ebc6' },
    grass: { g: '#7cbd58', d: '#62a045', l: '#94d06c' },
    dirt:  { g: '#c9a46f', d: '#ad8857', l: '#dcbb88' },
    cave:  { g: '#4a4252', d: '#3a3342', l: '#5c5466' },
  };
  const SOLID = new Set(['#', 'T', 'q', '~', 'o', 'h', 'n', 'G']);

  // 몹 종류: hp, 속도, 공격력, 경험치, 귤, 날기(지형 무시), 몸 크기
  const MOBS = {
    crab:   { name: '모래게', hp: 2, spd: 22, dmg: 1, exp: 3, drop: 1, r: 5 },
    gull:   { name: '바당갈매기', hp: 1, spd: 30, dmg: 1, exp: 3, drop: 1, r: 5, fly: true },
    bee:    { name: '유채벌', hp: 1, spd: 20, dmg: 1, exp: 4, drop: 1, r: 4, fly: true },
    kid:    { name: '꼬마르방', hp: 3, spd: 14, dmg: 1, exp: 6, drop: 2, r: 6 },
    crow:   { name: '돌담까마귀', hp: 2, spd: 28, dmg: 1, exp: 4, drop: 1, r: 5, fly: true },
    pig:    { name: '꼬마 도새기', hp: 3, spd: 16, dmg: 1, exp: 6, drop: 2, r: 6 },
    bat:    { name: '동굴박쥐', hp: 2, spd: 32, dmg: 1, exp: 5, drop: 1, r: 5, fly: true },
    shubar: { name: '', hp: 12, spd: 15, dmg: 1, exp: 40, drop: 15, r: 12, boss: true,
      wake: '슈바르방이 깨어났다!', defeat: '슈바르방의 붉은 눈빛이 사라졌다…<br><small>검은 기운이 빠져나가고, 순한 돌하르방으로 돌아왔다! 위쪽 문이 열렸다.</small>' },
    snake:  { name: '김녕굴 큰 뱀', hp: 44, spd: 34, dmg: 1, exp: 160, drop: 40, r: 9, boss: true,
      wake: '굴 깊은 곳에서 거대한 뱀이 고개를 들었다!', defeat: '큰 뱀의 몸에서 검은 기운이 빠져나간다…<br><small>뱀은 조용히 굴 깊은 곳으로 돌아갔다. 길이 열렸다!</small>' },
  };
  MOBS.shubar.name = typeof MONSTER_NAME !== 'undefined' ? MONSTER_NAME : '슈바르방';

  let F = null; // 지금 필드 상태
  const keys = new Set();

  // ---------- 맵 그리기 (한 번만, 16비트) ----------
  const O = '#1a1426';
  function tileAt(m, tx, ty) {
    if (tx < 0 || tx >= COLS || ty < 0 || ty >= m.rows.length) return '#';
    return m.rows[ty][tx];
  }
  const isW = (ch) => ch === '~' || ch === 'w';
  const DITHER = { sand: '#e3c584', grass: '#6aab4a', dirt: '#b8915c', cave: '#403848' };
  function drawGround(c, m, x, y, tx, ty) {
    const th = THEMES[m.theme];
    R(c, x, y, TS, TS, th.g);
    for (let yy = 0; yy < TS; yy += 2) for (let xx = (yy / 2) % 2; xx < TS; xx += 4) if (hash(x + xx, y + yy, 3) < .32) R(c, x + xx, y + yy, 1, 1, DITHER[m.theme]);
    for (let i = 0; i < 2; i++) R(c, x + hash(tx, ty, i) * 13, y + hash(ty, tx, i) * 13, 2, 1, th.l);
    if (m.theme === 'grass') for (let i = 0; i < 3; i++) { const gx = x + 2 + hash(tx, ty, i + 9) * 12, gy = y + 3 + hash(ty, tx, i + 9) * 10; R(c, gx, gy, 1, 2, '#4f8f38'); R(c, gx + 1, gy - 1, 1, 2, '#9fdc78'); }
    if (m.theme === 'dirt') for (let i = 0; i < 2; i++) { const px = x + 2 + hash(tx, ty, i + 4) * 11, py = y + 2 + hash(ty, tx, i + 4) * 11; R(c, px, py, 3, 2, '#8e6a3e'); R(c, px, py, 2, 1, '#e8c996'); }
    // 물가: 젖은 모래
    if (isW(tileAt(m, tx - 1, ty))) { R(c, x, y, 4, TS, m.theme === 'sand' ? '#d9bf86' : '#5a9a48'); R(c, x + 4, y, 1, TS, m.theme === 'sand' ? '#e6cd92' : '#6aab4a'); }
  }
  const shadowAt = (c, cx, cy, w) => { c.fillStyle = 'rgba(60,35,25,.28)'; c.fillRect(Math.round(cx - w / 2), Math.round(cy), w, 2); c.fillRect(Math.round(cx - w / 2 + 1), Math.round(cy - 1), w - 2, 4); };
  function drawTile(c, m, ch, tx, ty) {
    const x = tx * TS, y = ty * TS;
    if (!isW(ch)) drawGround(c, m, x, y, tx, ty);
    switch (ch) {
      case ',':
        [[3, 6], [6, 8], [10, 5], [12, 9]].forEach(([a, b], i) => { R(c, x + a, y + b, 1, 7 - i, '#3f8a34'); R(c, x + a + 1, y + b + 1, 1, 6 - i, '#62a845'); R(c, x + a, y + b, 1, 1, '#9fdc78'); });
        break;
      case 'f':
        for (let i = 0; i < 4; i++) {
          const px = x + 2 + Math.floor(hash(tx, ty, i) * 10), py = y + 2 + Math.floor(hash(ty, tx, i) * 10);
          R(c, px + 1, py + 3, 1, 3, '#3f8a34'); R(c, px + 2, py + 4, 1, 1, '#62a845');
          R(c, px - 1, py - 1, 5, 5, '#7a5a10'); R(c, px, py, 3, 3, '#ffd84a'); R(c, px + 1, py + 1, 1, 1, '#f08a1e'); R(c, px, py, 1, 1, '#fff5b0');
        }
        break;
      case '#': {
        R(c, x, y, TS, TS, O);
        [[1, 1, 7, 4], [9, 1, 6, 4], [1, 6, 4, 4], [6, 6, 9, 4], [1, 11, 8, 4], [10, 11, 5, 4]].forEach(([a, b, w, h], i) => {
          const v = hash(tx, ty, i) * 14;
          R(c, x + a, y + b, w, h, `rgb(${70 + v},${70 + v},${86 + v})`);
          R(c, x + a, y + b, w, 1, `rgb(${102 + v},${102 + v},${120 + v})`);
          R(c, x + a, y + b + h - 1, w, 1, `rgb(${50 + v},${50 + v},${62 + v})`);
          R(c, x + a + 1 + (i % 3), y + b + 2, 1, 1, '#24242e');
        });
        break; }
      case 'T': {
        shadowAt(c, x + 8, y + 14, 14);
        R(c, x + 6, y + 10, 4, 6, O); R(c, x + 7, y + 10, 2, 5, '#7a4a24');
        R(c, x + 1, y, 14, 12, O); R(c, x, y + 2, 16, 8, O);
        R(c, x + 2, y + 1, 12, 10, '#2f7d3f'); R(c, x + 1, y + 3, 14, 6, '#2f7d3f');
        R(c, x + 2, y + 7, 12, 3, '#22602f'); R(c, x + 3, y + 2, 7, 4, '#3f9a4c'); R(c, x + 4, y + 2, 3, 2, '#6cc46a');
        for (let i = 0; i < 4; i++) R(c, x + 3 + hash(tx, ty, i) * 9, y + 4 + hash(ty, tx, i) * 4, 1, 1, '#22602f');
        break; }
      case 'q': {
        shadowAt(c, x + 8, y + 14, 14);
        R(c, x + 6, y + 10, 4, 6, O); R(c, x + 7, y + 10, 2, 5, '#7a4a24');
        R(c, x + 1, y + 1, 14, 11, O); R(c, x + 2, y + 2, 12, 9, '#2f7d3f'); R(c, x + 2, y + 8, 12, 3, '#22602f'); R(c, x + 3, y + 3, 6, 3, '#3f9a4c');
        [[4, 6], [9, 4], [11, 8], [6, 9]].forEach(([a, b]) => { R(c, x + a - 1, y + b - 1, 4, 4, '#7a3a0a'); R(c, x + a, y + b, 2, 2, '#ff9a1f'); R(c, x + a, y + b, 1, 1, '#ffe0a0'); });
        break; }
      case '~': {
        for (let yy = 0; yy < TS; yy++) R(c, x, y + yy, TS, 1, (yy + ty * TS) % 8 < 4 ? '#2b7fd0' : '#2f89d8');
        for (let xx = 0; xx < TS; xx += 2) R(c, x + xx + (ty % 2), y + ((ty * TS) % 8 === 0 ? 4 : 0), 1, 1, '#2f89d8');
        R(c, x + 3 + hash(tx, ty) * 6, y + 5, 5, 1, '#5fb4f0'); R(c, x + 8 - hash(ty, tx) * 4, y + 11, 4, 1, '#4aa3e6');
        break; }
      case 'w': {
        R(c, x, y, TS, TS, '#62c4e2');
        for (let i = 0; i < 6; i++) if ((i + ty) % 2) R(c, x + i * 3, y + ((i * 5 + ty) % 12), 2, 1, '#8fdcef');
        if (tileAt(m, tx - 1, ty) === '~') { for (let yy = 0; yy < TS; yy += 2) R(c, x + (yy % 4 ? 0 : 1), y + yy, 1, 1, '#3f9fdc'); }
        break; }
      case 'o':
        shadowAt(c, x + 8, y + 13, 14);
        R(c, x + 3, y + 4, 10, 10, O); R(c, x + 2, y + 6, 12, 7, O);
        R(c, x + 4, y + 5, 8, 8, '#4b4c5c'); R(c, x + 3, y + 7, 10, 5, '#4b4c5c');
        R(c, x + 4, y + 5, 5, 2, '#6d6f82'); R(c, x + 4, y + 7, 2, 2, '#6d6f82'); R(c, x + 8, y + 11, 4, 1, '#363746');
        R(c, x + 7, y + 8, 1, 1, '#24242e'); R(c, x + 10, y + 7, 1, 1, '#24242e');
        break;
      case 'h': // 돌하르방 석상
        shadowAt(c, x + 8, y + 15, 12);
        R(c, x + 3, y, 10, 4, O); R(c, x + 2, y + 3, 12, 2, O); R(c, x + 3, y + 4, 10, 12, O);
        R(c, x + 4, y + 1, 8, 2, '#80828e'); R(c, x + 3, y + 3, 10, 1, '#80828e'); R(c, x + 4, y + 1, 3, 1, '#a6a8b4');
        R(c, x + 4, y + 5, 8, 10, '#8d8f9a'); R(c, x + 4, y + 5, 2, 10, '#a6a8b4'); R(c, x + 10, y + 5, 2, 10, '#6e707c');
        R(c, x + 5, y + 6, 2, 2, '#2a2a36'); R(c, x + 9, y + 6, 2, 2, '#2a2a36'); R(c, x + 7, y + 7, 2, 3, '#6e707c'); R(c, x + 7, y + 7, 1, 2, '#a6a8b4');
        R(c, x + 4, y + 11, 3, 2, '#6e707c'); R(c, x + 9, y + 11, 3, 2, '#6e707c');
        for (let i = 0; i < 5; i++) R(c, x + 5 + hash(tx, ty, i) * 6, y + 9 + hash(ty, tx, i) * 5, 1, 1, '#5c5e6a');
        break;
      case 'n':
        shadowAt(c, x + 8, y + 15, 8);
        R(c, x + 6, y + 8, 4, 8, O); R(c, x + 7, y + 8, 2, 7, '#7a4a24');
        R(c, x + 1, y + 2, 14, 8, O); R(c, x + 2, y + 3, 12, 6, '#d39a52'); R(c, x + 2, y + 3, 12, 1, '#f0bd78'); R(c, x + 2, y + 8, 12, 1, '#a8703a');
        R(c, x + 4, y + 5, 8, 1, '#6b4423'); R(c, x + 4, y + 7, 5, 1, '#6b4423');
        break;
    }
  }
  function buildMap(route) {
    const cv = document.createElement('canvas');
    cv.width = VW; cv.height = route.rows.length * TS;
    const c = cv.getContext('2d');
    route.rows.forEach((row, ty) => { for (let tx = 0; tx < COLS; tx++) drawTile(c, route, row[tx] || '#', tx, ty); });
    // 나무·돌담은 아래 칸 위로 살짝 겹쳐 그림자를 드리움
    route.rows.forEach((row, ty) => { for (let tx = 0; tx < COLS; tx++) if ((row[tx] === '#' || row[tx] === 'T') && ty + 1 < route.rows.length && !SOLID.has(route.rows[ty + 1][tx])) { c.fillStyle = 'rgba(40,25,30,.22)'; c.fillRect(tx * TS, (ty + 1) * TS, TS, 3); } });
    return cv;
  }

  // ---------- 스프라이트 (16비트: 외곽선 + 명암) ----------
  // parts: [x, y, w, h, color] 목록. 먼저 1px 넓힌 외곽선을 다 그리고, 그 위에 색을 채움
  function parts(c, list, ox, oy) {
    for (const [x, y, w, h] of list) R(c, ox + x - 1, oy + y - 1, w + 2, h + 2, O);
    for (const [x, y, w, h, col] of list) if (col) R(c, ox + x, oy + y, w, h, col);
  }
  // 모자 (머리 꼭대기 y-16 기준, 머리 폭 x-6..x+6)
  function drawHat(c, x, y, hat, dir) {
    const side = dir === 'left' ? -1 : dir === 'right' ? 1 : 0;
    switch (hat) {
      case 'galot':
        parts(c, [[-6, -18, 12, 4, '#a0643a']], x, y); R(c, x - 6, y - 18, 12, 1, '#c4864e');
        if (dir !== 'down') R(c, x - side * 5 - 1, y - 15, 2, 4, '#a0643a');
        break;
      case 'crab':
        parts(c, [[-6, -19, 12, 4, '#e5573c'], [-4, -22, 2, 3], [2, -22, 2, 3], [-9, -20, 3, 3, '#e5573c'], [6, -20, 3, 3, '#e5573c']], x, y);
        R(c, x - 6, y - 19, 12, 1, '#ff8a62'); P(c, x - 4, y - 22, '#ffffff'); P(c, x + 2, y - 22, '#ffffff');
        break;
      case 'gull':
        parts(c, [[-1, -24, 3, 8, '#ffffff'], [2, -22, 2, 5, '#e3e9f2']], x, y); P(c, x, y - 24, '#555b70');
        break;
      case 'bee':
        R(c, x - 4, y - 22, 1, 5, O); R(c, x + 3, y - 22, 1, 5, O);
        parts(c, [[-5, -24, 2, 2, '#ffcf3a'], [3, -24, 2, 2, '#ffcf3a']], x, y);
        break;
      case 'kid': case 'stonehat': {
        const big = hat === 'stonehat';
        parts(c, [[-7, -18, 14, 3, '#7d7f8a'], [-4, big ? -24 : -22, 8, big ? 6 : 4, '#8d8f9a']], x, y);
        R(c, x - 4, y - (big ? 24 : 22), 3, 1, '#a6a8b4'); R(c, x - 7, y - 16, 14, 1, '#5c5e6a');
        if (big) { R(c, x - 3, y - 21, 1, 1, '#5c5e6a'); R(c, x + 2, y - 22, 1, 1, '#5c5e6a'); }
        break; }
      case 'pig':
        parts(c, [[-7, -19, 4, 4, '#2b2730'], [3, -19, 4, 4, '#2b2730']], x, y);
        R(c, x - 6, y - 18, 2, 2, '#e79a9a'); R(c, x + 4, y - 18, 2, 2, '#e79a9a');
        break;
      case 'goggles':
        if (dir === 'up') { R(c, x - 6, y - 12, 12, 2, '#2b2730'); break; }
        parts(c, side ? [[side > 0 ? 0 : -6, -13, 6, 4, '#7fd0e8']] : [[-6, -13, 5, 4, '#7fd0e8'], [1, -13, 5, 4, '#7fd0e8']], x, y);
        R(c, x - 6, y - 13, 12, 1, '#2b2730');
        break;
      case 'gyulhat':
        parts(c, [[-6, -21, 12, 6, '#ff9a1f'], [-1, -24, 3, 3, '#3f8a34']], x, y);
        R(c, x - 5, y - 21, 4, 2, '#ffd27a'); R(c, x - 6, y - 16, 12, 1, '#d06a10'); P(c, x + 2, y - 23, '#62a845');
        break;
    }
  }
  function drawHero(c, p, t, look) {
    look = look || START_EQUIP;
    const capeC = (EQUIPS[look.cape] || EQUIPS.red).cape, sw = (EQUIPS[look.sword] || EQUIPS.wood).col;
    const x = Math.round(p.x), y = Math.round(p.y), step = p.moving ? Math.floor(t / 140) % 2 : 0;
    if (p.inv > 0 && Math.floor(t / 70) % 2) return;
    shadowAt(c, x, y + 7, 12);
    const sway = p.moving ? (step ? 1 : -1) : 0;
    const [CAPE, CAPEL, CAPED] = capeC, SKIN = '#f2c39a', HAIR = '#6b3f22', HAIRL = '#8a5630', SHIRT = '#f1ece0', PANTS = '#3b3346';
    const legs = [[-4, 4, 3, 4 - step, PANTS], [1, 4, 3, 3 + step, PANTS]];
    if (p.dir === 'up') {
      parts(c, [...legs, [-6 + sway, -6, 12, 11, CAPE], [-5, -15, 10, 9, HAIR], [-1, -18, 2, 3, HAIR]], x, y);
      R(c, x - 6 + sway, y - 6, 2, 11, CAPEL); R(c, x + 3 + sway, y - 4, 3, 9, CAPED); R(c, x - 5, y - 15, 10, 2, HAIRL); R(c, x - 4, y - 13, 2, 3, HAIRL);
    } else if (p.dir === 'down') {
      parts(c, [...legs, [-7, -6, 2, 9, CAPE], [5, -6, 2, 9, CAPE], [-5, -6, 10, 10, SHIRT], [-5, -15, 10, 9, SKIN], [-6, -16, 12, 4, HAIR], [-1, -18, 2, 3, HAIR]], x, y);
      R(c, x - 5, y, 10, 1, '#8a5a2b'); R(c, x - 1, y, 2, 1, '#ffcf4a'); R(c, x + 3, y - 6, 2, 6, '#d8d0c0');
      R(c, x - 6, y - 13, 2, 4, HAIR); R(c, x + 4, y - 13, 2, 4, HAIR); R(c, x - 5, y - 16, 10, 1, HAIRL);
      R(c, x - 3, y - 11, 2, 3, O); R(c, x + 1, y - 11, 2, 3, O); R(c, x - 3, y - 11, 1, 1, '#ffffff'); R(c, x + 1, y - 11, 1, 1, '#ffffff');
      R(c, x - 4, y - 8, 1, 1, '#f0a08a'); R(c, x + 3, y - 8, 1, 1, '#f0a08a');
    } else {
      const s = p.dir === 'left' ? -1 : 1;
      parts(c, [...legs, [-6 * s - (s > 0 ? 0 : 2) - sway * s, -6, 4, 10, CAPE], [-4, -6, 8, 10, SHIRT], [-5, -15, 10, 9, SKIN], [-6, -16, 12, 4, HAIR], [s > 0 ? -6 : 1, -13, 5, 6, HAIR], [-1, -18, 2, 3, HAIR]], x, y);
      R(c, x - 4, y, 8, 1, '#8a5a2b');
      R(c, x + (s > 0 ? 2 : -3), y - 11, 1, 3, O); R(c, x + (s > 0 ? 4 : -5), y - 9, 1, 1, '#e8a888');
    }
    // 손에 든 칼 (휘두를 때는 숨김)
    if (!(p.swing > 0) && p.dir !== 'up') { const hx = p.dir === 'left' ? x - 7 : x + 6; R(c, hx - 1, y - 9, 3, 9, O); R(c, hx, y - 8, 1, 6, sw); R(c, hx - 1, y - 2, 3, 1, '#6b4423'); P(c, hx, y - 8, '#ffffff'); }
    drawHat(c, x, y, look.hat, p.dir);
    // 칼 휘두르기
    if (p.swing > 0) {
      const k = 1 - p.swing / 0.18, d = DIRS[p.dir];
      const cx = x + d[0] * 10, cy = y - 4 + d[1] * 10, base = Math.atan2(d[1], d[0]);
      for (let i = -4; i <= 4; i++) {
        const a = base + i * 0.26 + (k - 0.5) * 0.9;
        c.fillStyle = (sw === '#c8a060' ? 'rgba(150,210,255,' : sw === '#ff9a1f' ? 'rgba(255,170,60,' : 'rgba(190,195,220,') + (0.9 - k * 0.6).toFixed(2) + ')'; c.fillRect(Math.round(cx + Math.cos(a) * 9), Math.round(cy + Math.sin(a) * 9), 2, 2);
        c.fillStyle = `rgba(255,255,255,${(0.95 - k * 0.6).toFixed(2)})`; c.fillRect(Math.round(cx + Math.cos(a) * 7), Math.round(cy + Math.sin(a) * 7), 2, 2);
      }
    }
  }
  const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };

  function drawMob(c, e, t) {
    const x = Math.round(e.x), y = Math.round(e.y), f = Math.floor(t / 180 + e.seed * 10) % 2;
    if (e.hitT > 0 && Math.floor(t / 50) % 2) return;
    switch (e.type) {
      case 'crab':
        shadowAt(c, x, y + 5, 12);
        parts(c, [[-6, -3, 12, 7, '#e5573c'], [-10, -5 - f, 4, 4, '#e5573c'], [6, -5 - (1 - f), 4, 4, '#e5573c'], [-3, -7, 2, 3], [1, -7, 2, 3]], x, y);
        R(c, x - 6, y - 3, 12, 2, '#ff8a62'); R(c, x - 6, y + 3, 12, 1, '#b8392a'); R(c, x - 10, y - 5 - f, 4, 1, '#ff8a62'); R(c, x + 6, y - 5 - (1 - f), 4, 1, '#ff8a62');
        R(c, x - 3, y - 7, 1, 1, '#ffffff'); R(c, x + 1, y - 7, 1, 1, '#ffffff');
        for (let l = 0; l < 3; l++) { R(c, x - 7 + l * 2, y + 4, 1, 2, O); R(c, x + 2 + l * 2, y + 4, 1, 2, O); }
        break;
      case 'gull': case 'crow': {
        const gull = e.type === 'gull', body = gull ? '#ffffff' : '#2f2f42', wing = gull ? '#e3e9f2' : '#454560', bob = Math.round(Math.sin(t / 300 + e.seed * 9));
        c.fillStyle = 'rgba(60,35,25,.2)'; c.fillRect(x - 4, y + 9, 8, 2);
        const wy = f ? -7 : -1;
        parts(c, [[-4, -3 + bob, 9, 6, body], [4, -2 + bob, 3, 2, '#f5a23a'], [-11, wy + bob, 7, 3, wing], [4, wy + bob, 7, 3, wing]], x, y);
        R(c, x - 4, y + 2 + bob, 9, 1, gull ? '#cfd8e6' : '#22222f'); R(c, x + 2, y - 2 + bob, 1, 1, gull ? O : '#ff4040');
        R(c, x - 11, wy + bob, 1, 1, gull ? '#555b70' : '#22222f'); R(c, x + 10, wy + bob, 1, 1, gull ? '#555b70' : '#22222f');
        break; }
      case 'bat': {
        const bob = Math.round(Math.sin(t / 200 + e.seed * 9) * 2), wy = f ? -6 : 0;
        c.fillStyle = 'rgba(0,0,0,.3)'; c.fillRect(x - 3, y + 9, 6, 2);
        parts(c, [[-3, -3 + bob, 7, 6, '#3a2f4a'], [-10, wy - 1 + bob, 7, 3, '#5a4a70'], [4, wy - 1 + bob, 7, 3, '#5a4a70'], [-3, -6 + bob, 2, 3, '#3a2f4a'], [2, -6 + bob, 2, 3, '#3a2f4a']], x, y);
        R(c, x - 2, y - 1 + bob, 1, 1, '#ff4040'); R(c, x + 2, y - 1 + bob, 1, 1, '#ff4040'); R(c, x - 1, y + 1 + bob, 3, 1, '#e8e0f0');
        break; }
      case 'snake': { // 김녕굴 큰 뱀
        const tr = e.trail && e.trail.length ? e.trail : Array.from({ length: 67 }, (_, i) => ({ x: x - i * 0.35, y: y + Math.sin(i / 9) * 6 + i * 0.1 }));
        const glow = (e.tell > 0 || e.lunge > 0) && Math.floor(t / 60) % 2;
        c.fillStyle = `rgba(150,60,220,${(0.12 + 0.06 * Math.sin(t / 250)).toFixed(2)})`; c.fillRect(x - 18, y - 18, 36, 36);
        const blob = (bx, by, r, col, hi) => {
          bx = Math.round(bx); by = Math.round(by);
          for (let yy = -r - 1; yy <= r + 1; yy++) { const w = Math.round(Math.sqrt(Math.max(0, (r + 1) ** 2 - yy * yy))); R(c, bx - w, by + yy, w * 2 + 1, 1, O); }
          for (let yy = -r; yy <= r; yy++) { const w = Math.round(Math.sqrt(Math.max(0, r * r - yy * yy))); R(c, bx - w, by + yy, w * 2 + 1, 1, col); }
          R(c, bx - Math.round(r / 2), by - Math.round(r / 2), Math.max(1, Math.round(r / 2)), 1, hi);
        };
        // 꼬리부터 머리 쪽으로: 외곽선을 먼저 다 그리고 몸을 덮어서 하나로 이어진 몸통처럼
        const segs = [];
        for (let i = Math.min(tr.length - 1, 66); i >= 2; i -= 2) { const k = i / 66; segs.push({ s: tr[i], r: Math.max(2, Math.round(7 - k * 5)), i }); }
        segs.forEach(({ s, r }) => shadowAt(c, s.x, s.y + r, r * 2));
        segs.forEach(({ s, r }) => { const bx = Math.round(s.x), by = Math.round(s.y); for (let yy = -r - 1; yy <= r + 1; yy++) { const w = Math.round(Math.sqrt(Math.max(0, (r + 1) ** 2 - yy * yy))); R(c, bx - w, by + yy, w * 2 + 1, 1, O); } });
        segs.forEach(({ s, r, i }) => {
          const bx = Math.round(s.x), by = Math.round(s.y), band = Math.floor(i / 8) % 2;
          for (let yy = -r; yy <= r; yy++) { const w = Math.round(Math.sqrt(Math.max(0, r * r - yy * yy))); R(c, bx - w, by + yy, w * 2 + 1, 1, yy > r / 3 ? '#c8b860' : band ? '#2f5a34' : '#4a7a40'); }
          if (i % 8 === 0 && r > 3) { R(c, bx - 1, by - Math.round(r / 2), 2, 2, '#e0c040'); }
        });
        // 머리: 넓적한 삼각 머리 + 노란 눈 + 날름거리는 혀
        const tg = F && F.p ? F.p : { x: x + 10, y: y + 4 }, a = Math.atan2(tg.y - y, tg.x - x), ex = Math.cos(a), ey = Math.sin(a);
        shadowAt(c, x, y + 9, 20);
        const hc = glow ? '#8a3ab0' : '#3f7038', hl = glow ? '#b070d0' : '#6aa050';
        for (let yy = -8; yy <= 8; yy++) for (let xx = -11; xx <= 11; xx++) {
          const fx = xx * ex + yy * ey, fy = -xx * ey + yy * ex; // 머리 방향 좌표
          const wdt = 7 - Math.max(0, fx) * 0.45 + Math.min(0, fx) * 0.2;
          if (fx < -8 || fx > 10 || Math.abs(fy) > wdt + 1) continue;
          R(c, x + xx, y + yy, 1, 1, Math.abs(fy) > wdt || fx > 9 || fx < -7 ? O : fy < -2 ? hl : hc);
        }
        const eye = (side) => { const px = Math.round(x + ex * 3 - ey * 4 * side), py = Math.round(y + ey * 3 + ex * 4 * side); R(c, px - 1, py - 1, 3, 3, O); R(c, px, py - 1, 2, 2, '#ffe040'); P(c, px, py, '#c01010'); };
        eye(1); eye(-1);
        if (Math.floor(t / 250) % 3 !== 0) { const tx0 = x + ex * 10, ty0 = y + ey * 10; for (let j = 0; j < 5; j++) P(c, Math.round(tx0 + ex * j), Math.round(ty0 + ey * j), '#ff4060'); P(c, Math.round(tx0 + ex * 6 - ey * 2), Math.round(ty0 + ey * 6 + ex * 2), '#ff4060'); P(c, Math.round(tx0 + ex * 6 + ey * 2), Math.round(ty0 + ey * 6 - ex * 2), '#ff4060'); }
        break; }
      case 'bee':
        c.fillStyle = 'rgba(60,35,25,.2)'; c.fillRect(x - 2, y + 7, 5, 1);
        parts(c, [[-3, -2, 7, 5, '#ffcf3a'], [4, 0, 1, 1]], x, y);
        R(c, x - 1, y - 2, 1, 5, O); R(c, x + 1, y - 2, 1, 5, O); R(c, x - 3, y - 2, 7, 1, '#fff0a0');
        R(c, x - 3, y - 6 + f, 3, 3, 'rgba(255,255,255,.85)'); R(c, x + 1, y - 6 + f, 3, 3, 'rgba(255,255,255,.85)');
        break;
      case 'kid': // 꼬마르방: 작은 돌하르방, 붉은 눈
        shadowAt(c, x, y + 6, 12);
        parts(c, [[-4, -10, 8, 3, '#5c5e6a'], [-5, -7, 10, 1, '#5c5e6a'], [-4, -6, 8, 11, '#7d7f8a'], [-4 + f, 5, 3, 1, '#4a4c58'], [1 - f, 5, 3, 1, '#4a4c58']], x, y);
        R(c, x - 4, y - 6, 2, 11, '#9a9ca8'); R(c, x + 2, y - 6, 2, 11, '#62646f'); R(c, x - 4, y - 10, 3, 1, '#8a8c98');
        R(c, x - 3, y - 4, 2, 1, '#ff4040'); R(c, x + 1, y - 4, 2, 1, '#ff4040'); R(c, x - 3, y - 5, 2, 1, O); R(c, x + 1, y - 5, 2, 1, O);
        R(c, x - 1, y - 3, 2, 3, '#62646f'); R(c, x - 3, y + 1, 6, 1, '#5c5e6a');
        break;
      case 'pig': { // 꼬마 도새기 (제주 흑돼지)
        shadowAt(c, x, y + 6, 14);
        const s = e.face < 0 ? -1 : 1, sx = s > 0 ? 5 : -8;
        parts(c, [[-6, -4, 12, 8, '#2b2730'], [sx, -2, 3, 3, '#e79a9a'], [s > 0 ? -5 : 2, -6, 3, 2, '#2b2730'], [-5, 4, 2, 2 - f, '#2b2730'], [3, 4, 2, 1 + f, '#2b2730']], x, y);
        R(c, x - 6, y - 4, 12, 2, '#4a4452'); R(c, x - 6, y + 2, 12, 1, '#1d1a22');
        R(c, sx + 1 + x, y - 1, 1, 1, '#7a3a3a');
        R(c, x + (s > 0 ? 2 : -3), y - 3, 1, 1, e.charge ? '#ff4040' : '#ffffff');
        if (e.charge) { c.fillStyle = 'rgba(255,255,255,.6)'; c.fillRect(x - 9 * s, y - 2, 2, 1); c.fillRect(x - 11 * s, y + 1, 2, 1); }
        break; }
      case 'shubar': { // 슈바르방: 검게 물든 큰 돌하르방
        shadowAt(c, x, y + 12, 26);
        const glow = e.tell > 0 ? (Math.floor(t / 60) % 2 ? '#ff3030' : '#ffd0d0') : '#ff3b3b';
        c.fillStyle = `rgba(120,40,170,${(0.18 + 0.08 * Math.sin(t / 250)).toFixed(2)})`; c.fillRect(x - 15, y - 24, 30, 37);
        parts(c, [[-8, -22, 16, 4, '#2a2836'], [-11, -18, 22, 2, '#2a2836'], [-9, -16, 18, 26, '#34313f'], [-13, -2 + f, 4, 9, '#34313f'], [9, -2 + (1 - f), 4, 9, '#34313f'], [-8, 10, 6, 2, '#2a2836'], [2, 10, 6, 2, '#2a2836']], x, y);
        R(c, x - 9, y - 16, 3, 26, '#4a4658'); R(c, x + 6, y - 16, 3, 26, '#24222e'); R(c, x - 8, y - 22, 6, 1, '#4a4658');
        R(c, x - 6, y - 12, 4, 2, glow); R(c, x + 2, y - 12, 4, 2, glow); R(c, x - 6, y - 13, 4, 1, O); R(c, x + 2, y - 13, 4, 1, O);
        R(c, x - 2, y - 9, 4, 5, '#24222e'); R(c, x - 2, y - 9, 1, 4, '#4a4658'); R(c, x - 6, y - 2, 12, 2, '#24222e');
        R(c, x - 4, y + 2, 1, 4, '#8a3ac0'); R(c, x + 3, y - 6, 1, 3, '#8a3ac0');
        break; }
    }
    if (e.hp < e.maxHp && !e.boss) { R(c, x - 7, y - 13, 14, 4, O); R(c, x - 6, y - 12, 12, 2, '#4a2030'); R(c, x - 6, y - 12, Math.ceil(12 * e.hp / e.maxHp), 2, '#ff5a4a'); }
  }

  // ---------- 시작 ----------
  function start(route, opts) {
    const rows = route.rows.map((r) => (r + '###########').slice(0, COLS));
    const m = { ...route, rows };
    const el = $('#field'), cv = $('#field-cv');
    el.hidden = false;
    const rect = el.getBoundingClientRect();
    const VH = Math.max(200, Math.round(VW * rect.height / rect.width));
    cv.width = VW; cv.height = VH;
    F = {
      m, opts, mapCv: buildMap(m), ctx: cv.getContext('2d'), VH, camY: 0,
      p: { x: 0, y: 0, dir: 'up', hp: 0, maxHp: 0, inv: 0, swing: 0, cd: 0, kb: [0, 0], moving: false },
      lv: opts.lv || 1, exp: opts.exp || 0, gold: 0, kills: 0,
      mobs: [], shots: [], drops: [], texts: [], rings: [], gateOpen: !!opts.cleared || !route.boss,
      last: performance.now(), done: false, shake: 0, joy: null, signShown: -1,
    };
    F.p.maxHp = maxHp(F.lv); F.p.hp = F.p.maxHp;
    let signIdx = 0;
    F.signAt = {};
    rows.forEach((row, ty) => [...row].forEach((ch, tx) => {
      const cx = tx * TS + 8, cy = ty * TS + 8;
      if (ch === 'S') { F.p.x = cx; F.p.y = cy; }
      else if (ch === 'X') F.chest = { x: cx, y: cy, open: !!opts.secretOpen };
      else if (ch === 'n') F.signAt[tx + ',' + ty] = route.signs?.[signIdx++] || '';
      else if (ch === 'B') { if (!opts.cleared && route.boss) spawn(route.boss, cx + 8, cy + 8); }
      else if (m.mobs?.[ch]) spawn(m.mobs[ch], cx, cy);
    }));
    $('#field-name').textContent = route.name;
    $('#field-banner').innerHTML = `<small>${route.area} · ${route.no}</small><b>${route.name}</b>`;
    $('#field-banner').classList.remove('show'); void $('#field-banner').offsetWidth; $('#field-banner').classList.add('show');
    $('#field-help').hidden = !opts.firstTime;
    hud();
    requestAnimationFrame(tick);
  }
  const maxHp = (lv) => Math.min(12, Math.min(10, 4 + lv) + ((F && F.opts.hpBonus) || 0));
  const needExp = (lv) => 6 + lv * 6;
  const atk = () => 1 + Math.floor((F.lv - 1) / 3) + (F.opts.atkBonus || 0);

  function spawn(type, x, y) {
    const d = MOBS[type];
    F.mobs.push({ type, x, y, hx: x, hy: y, hp: d.hp, maxHp: d.hp, r: d.r, spd: d.spd, fly: !!d.fly, boss: !!d.boss,
      t: Math.random() * 2, seed: Math.random(), vx: 0, vy: 0, hitT: 0, kb: [0, 0], face: 1, mode: 'idle', cool: 1 + Math.random() * 2, tell: 0 });
  }

  // ---------- 충돌 ----------
  function solidAt(px, py) {
    const tx = Math.floor(px / TS), ty = Math.floor(py / TS);
    if (tx < 0 || tx >= COLS || ty < 0 || ty >= F.m.rows.length) return true;
    const ch = F.m.rows[ty][tx];
    if (ch === 'G') return !F.gateOpen;
    return SOLID.has(ch);
  }
  const boxFree = (x, y, r) => !solidAt(x - r, y - r) && !solidAt(x + r, y - r) && !solidAt(x - r, y + r) && !solidAt(x + r, y + r);
  function move(e, dx, dy, r, fly) {
    if (fly) {
      e.x = Math.max(r, Math.min(VW - r, e.x + dx)); e.y = Math.max(r, Math.min(F.m.rows.length * TS - r, e.y + dy)); return;
    }
    if (boxFree(e.x + dx, e.y, r)) e.x += dx;
    if (boxFree(e.x, e.y + dy, r)) e.y += dy;
  }
  const tileUnder = (x, y) => F.m.rows[Math.floor(y / TS)]?.[Math.floor(x / TS)];

  // ---------- 매 프레임 ----------
  function tick(now) {
    if (!F || F.done) return;
    const dt = Math.max(0, Math.min(0.05, (now - F.last) / 1000)); F.last = now;
    update(dt, now);
    render(now);
    requestAnimationFrame(tick);
  }

  function update(dt, now) {
    const p = F.p;
    // 이동 입력
    let ix = 0, iy = 0;
    if (keys.has('ArrowLeft') || keys.has('a')) ix -= 1;
    if (keys.has('ArrowRight') || keys.has('d')) ix += 1;
    if (keys.has('ArrowUp') || keys.has('w')) iy -= 1;
    if (keys.has('ArrowDown') || keys.has('s')) iy += 1;
    if (F.joy && F.joy.dx !== undefined) {
      const len = Math.hypot(F.joy.dx, F.joy.dy);
      if (len > 8) { ix = F.joy.dx / len; iy = F.joy.dy / len; }
    }
    const il = Math.hypot(ix, iy);
    p.moving = il > 0;
    if (p.moving && !F.helpHidden) { F.helpHidden = true; setTimeout(() => { if (F) $('#field-help').hidden = true; }, 1500); }
    if (il > 0) {
      ix /= il; iy /= il;
      if (Math.abs(ix) > Math.abs(iy)) p.dir = ix < 0 ? 'left' : 'right'; else p.dir = iy < 0 ? 'up' : 'down';
      const slow = tileUnder(p.x, p.y) === 'w' ? 0.55 : 1;
      move(p, ix * 52 * slow * dt, iy * 52 * slow * dt, 5);
    }
    if (p.kb[0] || p.kb[1]) { move(p, p.kb[0] * dt, p.kb[1] * dt, 5); p.kb = p.kb.map((v) => (Math.abs(v) < 5 ? 0 : v * 0.85)); }
    p.inv = Math.max(0, p.inv - dt); p.swing = Math.max(0, p.swing - dt); p.cd = Math.max(0, p.cd - dt);

    // 표지판
    let near = -1;
    for (const k in F.signAt) { const [tx, ty] = k.split(',').map(Number); if (Math.hypot(tx * TS + 8 - p.x, ty * TS + 8 - p.y) < 22) near = k; }
    if (near !== F.signShown) { F.signShown = near; const b = $('#field-sign'); b.hidden = near === -1; if (near !== -1) b.textContent = '🪧 ' + F.signAt[near]; }

    // 몹
    for (const e of F.mobs) updateMob(e, dt, now);
    F.mobs = F.mobs.filter((e) => !e.dead);

    // 탄
    for (const s of F.shots) {
      s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt;
      if (!s.fly && solidAt(s.x, s.y)) s.life = 0;
      if (s.life > 0 && Math.hypot(s.x - p.x, s.y - (p.y - 3)) < 6) { hurt(s.dmg, s.x, s.y); s.life = 0; }
    }
    F.shots = F.shots.filter((s) => s.life > 0);
    // 충격파
    for (const g of F.rings) {
      g.r += 70 * dt; g.life -= dt;
      const d = Math.hypot(g.x - p.x, g.y - p.y);
      if (!g.hit && Math.abs(d - g.r) < 5) { g.hit = true; hurt(1, g.x, g.y); }
    }
    F.rings = F.rings.filter((g) => g.life > 0);
    // 숨은 상자
    const chest = F.chest;
    if (chest && !chest.open && Math.hypot(chest.x - p.x, chest.y - p.y) < 13) {
      chest.open = true; F.opts.onSecret?.();
      for (let i = 0; i < SECRET_REWARD.tangerine; i++) F.drops.push({ x: chest.x + (Math.random() - .5) * 22, y: chest.y + 8 + Math.random() * 8, t: 0 });
      F.drops.push({ x: chest.x - 7, y: chest.y + 12, t: 0, shard: true });
      F.drops.push({ x: chest.x + 7, y: chest.y + 12, t: 0, item: 'choco', col: '#ff9d2e' });
      showBig('✨ 숨은 상자를 찾았다!<br><small>도감 「숨은 비밀」에 기록됐어요</small>', 1800);
    }
    // 귤 줍기
    for (const d of F.drops) {
      d.t += dt; const dist = Math.hypot(d.x - p.x, d.y - p.y);
      if (dist < 26 && d.t > 0.3) { d.x += (p.x - d.x) * Math.min(1, dt * 8); d.y += (p.y - d.y) * Math.min(1, dt * 8); }
      if (dist < 7 && d.t > 0.3) {
        d.got = true;
        if (d.heart) { p.hp = Math.min(p.maxHp, p.hp + 1); floatText(p.x, p.y - 14, '+1 ❤', '#ff7a8a'); }
        else if (d.shard) { F.opts.onShard?.(1); floatText(p.x, p.y - 14, '+1 하르방 조각', '#d8dae6', 1.3); }
        else if (d.item) {
          const first = F.opts.onLoot?.(d.item);
          floatText(p.x, p.y - 16, (first ? 'NEW! ' : '') + SPECIALTIES.find((s) => s.id === d.item).name, '#ffe14a', 1.6);
        }
        else { F.gold += 1; F.opts.onTangerine?.(1); }
        hud();
      }
    }
    F.drops = F.drops.filter((d) => !d.got);
    for (const tx of F.texts) { tx.y -= 14 * dt; tx.life -= dt; }
    F.texts = F.texts.filter((t) => t.life > 0);
    F.shake = Math.max(0, F.shake - dt);

    // 카메라
    const mapH = F.m.rows.length * TS;
    const target = Math.max(0, Math.min(mapH - F.VH, p.y - F.VH * 0.58));
    F.camY += (target - F.camY) * Math.min(1, dt * 6);
    if (mapH <= F.VH) F.camY = 0;

    // 도착
    if (tileUnder(p.x, p.y - 4) === 'E' && F.gateOpen) finish(true);
  }

  function updateMob(e, dt, now) {
    const p = F.p, d = MOBS[e.type];
    e.t += dt; e.hitT = Math.max(0, e.hitT - dt); e.cool -= dt;
    const dx = p.x - e.x, dy = p.y - e.y, dist = Math.hypot(dx, dy);
    if (e.kb[0] || e.kb[1]) { move(e, e.kb[0] * dt, e.kb[1] * dt, e.r, e.fly); e.kb = e.kb.map((v) => (Math.abs(v) < 5 ? 0 : v * 0.82)); }
    const wander = (sp) => {
      if (e.t > 1.4) { e.t = 0; const a = Math.random() * Math.PI * 2; e.vx = Math.cos(a) * sp; e.vy = Math.sin(a) * sp; if (Math.random() < .3) { e.vx = 0; e.vy = 0; } }
      // 집에서 너무 멀어지면 돌아감
      if (Math.hypot(e.x - e.hx, e.y - e.hy) > 40) { const a = Math.atan2(e.hy - e.y, e.hx - e.x); e.vx = Math.cos(a) * sp; e.vy = Math.sin(a) * sp; }
      move(e, e.vx * dt, e.vy * dt, e.r, e.fly);
    };
    const chase = (sp) => { move(e, dx / dist * sp * dt, dy / dist * sp * dt, e.r, e.fly); };
    if (dx) e.face = dx < 0 ? -1 : 1;
    switch (e.type) {
      case 'crab':
        if (dist < 48) chase(d.spd); else { e.vy *= 0.2; wander(d.spd * 0.7); }
        break;
      case 'gull': case 'crow': case 'bat':
        if (e.mode === 'dive') { move(e, e.vx * dt, e.vy * dt, e.r, true); if (e.t > 0.6) { e.mode = 'idle'; e.t = 0; e.cool = 1.6 + Math.random(); } }
        else if (dist < 70 && e.cool <= 0) { e.mode = 'dive'; e.t = 0; e.vx = dx / dist * 95; e.vy = dy / dist * 95; }
        else wander(d.spd * 0.6);
        break;
      case 'bee':
        e.x += Math.cos(now / 400 + e.seed * 6) * 10 * dt; e.y += Math.sin(now / 300 + e.seed * 6) * 10 * dt;
        if (dist < 80 && e.cool <= 0) { e.cool = 2.2; F.shots.push({ x: e.x, y: e.y, vx: dx / dist * 60, vy: dy / dist * 60, life: 2, dmg: 1, fly: true, col: '#2a2230' }); }
        else if (dist >= 80) wander(d.spd * 0.5);
        break;
      case 'kid':
        if (dist < 72) chase(d.spd); else wander(d.spd * 0.6);
        break;
      case 'pig':
        if (e.charge) { move(e, e.vx * dt, e.vy * dt, e.r, false); e.charge -= dt; if (e.charge <= 0) { e.charge = 0; e.cool = 1.5; } }
        else if (dist < 60 && e.cool <= 0 && (Math.abs(dx) < 10 || Math.abs(dy) < 10)) { e.charge = 0.7; const l = dist || 1; e.vx = dx / l * 85; e.vy = dy / l * 85; }
        else wander(d.spd * 0.6);
        break;
      case 'shubar':
        if (dist > 90) break; // 아레나에 들어오기 전엔 가만히
        if (!wakeBoss(e)) break;
        if (e.tell > 0) {
          e.tell -= dt;
          if (e.tell <= 0) {
            F.shake = 0.25;
            if (e.next === 'ring') F.rings.push({ x: e.x, y: e.y + 6, r: 6, life: 0.9 });
            else for (let i = -2; i <= 2; i++) { const a = Math.atan2(dy, dx) + i * 0.28; F.shots.push({ x: e.x, y: e.y - 4, vx: Math.cos(a) * 55, vy: Math.sin(a) * 55, life: 2.4, dmg: 1, fly: true, col: '#55535f', big: true }); }
            e.cool = e.hp < e.maxHp / 2 ? 1.6 : 2.4;
          }
        } else if (e.cool <= 0) { e.tell = 0.55; e.next = Math.random() < 0.5 ? 'ring' : 'stone'; }
        else chase(d.spd * (e.hp < e.maxHp / 2 ? 1.4 : 1));
        $('#field-boss-bar').style.width = (100 * e.hp / e.maxHp) + '%';
        break;
      case 'snake': { // 김녕굴 큰 뱀: 꼬리가 따라오고, 독 부채꼴 · 독 고리 · 돌진
        e.trail = e.trail || [];
        if (dist > 110 && !e.awake) break;
        wakeBoss(e);
        const rage = e.hp < e.maxHp / 2;
        const shoot = (a, sp, big) => F.shots.push({ x: e.x, y: e.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 3, dmg: 1, fly: true, col: big ? '#9be05a' : '#c46bff', big });
        if (e.lunge > 0) {
          e.lunge -= dt; move(e, e.vx * dt, e.vy * dt, e.r, false);
          if (e.lunge <= 0) { e.cool = rage ? 0.9 : 1.4; for (let i = 0; i < 8; i++) shoot(i * Math.PI / 4, 40, false); }
        } else if (e.tell > 0) {
          e.tell -= dt;
          if (e.tell <= 0) {
            F.shake = 0.2;
            const a0 = Math.atan2(dy, dx);
            if (e.next === 'fan') { const n = rage ? 9 : 7; for (let i = 0; i < n; i++) shoot(a0 + (i - (n - 1) / 2) * 0.2, 62, true); e.cool = rage ? 1.3 : 1.9; }
            else if (e.next === 'ring') {
              const n = rage ? 18 : 14, off = Math.random();
              for (let i = 0; i < n; i++) shoot(off + i * Math.PI * 2 / n, 46, false);
              if (rage) setTimeout(() => { if (F && !e.dead) for (let i = 0; i < n; i++) shoot(off + (i + 0.5) * Math.PI * 2 / n, 46, false); }, 380);
              e.cool = rage ? 1.4 : 2;
            } else { e.lunge = 0.5; const l = dist || 1; e.vx = dx / l * 150; e.vy = dy / l * 150; }
          }
        } else if (e.cool <= 0) {
          const pick = Math.random(); e.next = pick < 0.4 ? 'fan' : pick < 0.75 ? 'ring' : 'lunge';
          e.tell = e.next === 'lunge' ? 0.7 : 0.5;
        } else {
          // 좌우로 몸을 흔들며 다가옴
          const a = Math.atan2(dy, dx) + Math.sin(now / 300) * 0.9;
          if (dist > 34) move(e, Math.cos(a) * d.spd * (rage ? 1.3 : 1) * dt, Math.sin(a) * d.spd * (rage ? 1.3 : 1) * dt, e.r, false);
          else move(e, -dx / dist * 20 * dt, -dy / dist * 20 * dt, e.r, false);
        }
        // 꼬리: 머리가 지나간 자리를 따라감
        const last = e.trail[0];
        if (!last || Math.hypot(last.x - e.x, last.y - e.y) > 2) { e.trail.unshift({ x: e.x, y: e.y }); if (e.trail.length > 70) e.trail.pop(); }
        for (let i = 12; i < e.trail.length; i += 12) { const s = e.trail[i]; if (Math.hypot(p.x - s.x, p.y - s.y) < 8) hurt(1, s.x, s.y); }
        // 체력이 줄 때마다 하트를 하나씩
        const q = Math.floor(4 * e.hp / e.maxHp);
        if (e.q === undefined) e.q = q;
        if (q < e.q) { e.q = q; F.drops.push({ x: F.p.x + (Math.random() - .5) * 40, y: F.p.y - 20, t: 0, heart: true }); }
        $('#field-boss-bar').style.width = (100 * e.hp / e.maxHp) + '%';
        break; }
    }
    if (dist < e.r + 5 && !(e.boss && !e.awake)) hurt(MOBS[e.type].dmg, e.x, e.y);
  }
  function wakeBoss(e) {
    if (e.awake) return true;
    e.awake = true;
    $('#field-boss-name').textContent = MOBS[e.type].name;
    $('#field-boss').hidden = false;
    floatText(e.x, e.y - 26, MOBS[e.type].wake, '#ff7070', 1.8);
    return true;
  }

  function hurt(n, fx, fy) {
    const p = F.p;
    if (p.inv > 0 || F.done) return;
    p.hp -= n; p.inv = 1; F.shake = 0.2;
    const a = Math.atan2(p.y - fy, p.x - fx); p.kb = [Math.cos(a) * 140, Math.sin(a) * 140];
    floatText(p.x, p.y - 14, '-' + n, '#ff5050');
    hud();
    if (p.hp <= 0) finish(false);
  }

  function attack() {
    if (!F || F.done || F.p.cd > 0) return;
    const p = F.p, d = DIRS[p.dir];
    p.swing = 0.18; p.cd = 0.32;
    const hx = p.x + d[0] * 11, hy = p.y - 3 + d[1] * 11;
    for (const e of F.mobs) {
      if (Math.hypot(e.x - hx, e.y - hy) > 10 + e.r) continue;
      if (e.boss && !e.awake) continue;
      const dmg = atk();
      e.hp -= dmg; e.hitT = 0.25;
      const a = Math.atan2(e.y - p.y, e.x - p.x), kb = e.boss ? 40 : 130; e.kb = [Math.cos(a) * kb, Math.sin(a) * kb];
      floatText(e.x, e.y - 12, String(dmg), '#ffd84a');
      if (e.hp <= 0) kill(e);
    }
  }

  function kill(e) {
    const d = MOBS[e.type];
    e.dead = true; F.kills++;
    F.opts.onKill?.(e.type);
    const sp = SPEC_BY_MOB[e.type];
    if (sp && Math.random() < sp.rate) F.drops.push({ x: e.x, y: e.y - 4, t: 0, item: sp.id, col: sp.col });
    if (e.boss) for (let i = 0; i < (BOSS_REWARD[e.type]?.shards || 0); i++) F.drops.push({ x: e.x + (i - 2) * 8, y: e.y + 8, t: 0, shard: true });
    for (let i = 0; i < d.drop; i++) F.drops.push({ x: e.x + (Math.random() - .5) * 14, y: e.y + (Math.random() - .5) * 10, t: 0 });
    if (!e.boss && Math.random() < 0.22) F.drops.push({ x: e.x, y: e.y, t: 0, heart: true });
    gainExp(d.exp, e.x, e.y);
    if (e.boss) {
      F.gateOpen = true; $('#field-boss').hidden = true; F.shots = []; F.rings = [];
      showBig(d.defeat, 3200);
    }
  }

  function gainExp(n, x, y) {
    F.exp += n; floatText(x, y - 20, `+${n} EXP`, '#9fe870');
    while (F.exp >= needExp(F.lv)) {
      F.exp -= needExp(F.lv); F.lv++;
      F.p.maxHp = maxHp(F.lv); F.p.hp = F.p.maxHp;
      showBig(`LEVEL UP! Lv.${F.lv}`, 1600);
    }
    F.opts.onExp?.(F.lv, F.exp);
    hud();
  }

  function floatText(x, y, s, col, life = 0.9) { F.texts.push({ x, y, s, col, life }); }
  let bigTimer = 0;
  function showBig(html, ms) {
    const b = $('#field-big'); b.innerHTML = html; b.hidden = false;
    clearTimeout(bigTimer); bigTimer = setTimeout(() => { b.hidden = true; }, ms);
  }

  function hud() {
    if (!F) return;
    const p = F.p;
    $('#field-hearts').innerHTML = Array.from({ length: p.maxHp }, (_, i) => `<i class="${i < p.hp ? 'on' : ''}"></i>`).join('');
    $('#field-lv').textContent = 'Lv.' + F.lv;
    $('#field-exp').style.width = Math.round(100 * F.exp / needExp(F.lv)) + '%';
    $('#field-gold').textContent = '🍊 +' + F.gold;
  }

  // ---------- 그리기 ----------
  function render(now) {
    const c = F.ctx, VH = F.VH;
    const sx = F.shake > 0 ? Math.round((Math.random() - .5) * 3) : 0, sy = F.shake > 0 ? Math.round((Math.random() - .5) * 3) : 0;
    const cy = Math.round(F.camY);
    c.save(); c.translate(sx, sy);
    c.drawImage(F.mapCv, 0, cy, VW, VH, 0, 0, VW, VH);
    c.translate(0, -cy);
    // 물결 반짝임, 출구 표시, 문
    const t0 = Math.max(0, Math.floor(cy / TS)), t1 = Math.min(F.m.rows.length - 1, Math.ceil((cy + VH) / TS));
    for (let ty = t0; ty <= t1; ty++) for (let tx = 0; tx < COLS; tx++) {
      const ch = F.m.rows[ty][tx], x = tx * TS, y = ty * TS;
      if (ch === '~' || ch === 'w') { const ph = (now / 700 + hash(tx, ty) * 6) % 6; if (ph < 1) R(c, x + 4 + ph * 6, y + 4 + (tx % 3) * 3, 3, 1, 'rgba(255,255,255,.75)'); }
      if (!isW(ch) && isW(F.m.rows[ty][tx - 1] || '')) { const fo = Math.round(Math.sin(now / 450 + ty * 1.7) * 1.5); for (let yy = 0; yy < TS; yy += 2) R(c, x - 1 + fo + (yy % 4 ? 1 : 0), y + yy, 2, 2, '#ffffff'); }
      if (F.m.rows[ty][tx] === 'E' && F.gateOpen) { const b = Math.floor(now / 250) % 3; R(c, x + 6, y + 4 + b, 4, 2, '#ffe14a'); R(c, x + 5, y + 6 + b, 1, 1, '#ffe14a'); R(c, x + 10, y + 6 + b, 1, 1, '#ffe14a'); }
      else if (ch === 'G') {
        if (!F.gateOpen) { R(c, x, y, TS, TS, '#2c2238'); R(c, x + 1, y + 2, 14, 3, '#3e3150'); R(c, x + 1, y + 8, 14, 3, '#3e3150'); c.fillStyle = `rgba(200,60,255,${(0.25 + 0.2 * Math.sin(now / 200)).toFixed(2)})`; c.fillRect(x, y, TS, TS); }
      }
    }
    // 숨은 상자
    if (F.chest) {
      const { x, y } = F.chest, cx = x - 7, cy = y - 5;
      if (F.chest.open) { R(c, cx - 1, cy + 2, 16, 10, O); R(c, cx, cy + 3, 14, 8, '#6b4423'); R(c, cx, cy + 3, 14, 2, '#3a2412'); }
      else {
        shadowAt(c, x, y + 6, 14);
        R(c, cx - 1, cy - 1, 16, 13, O); R(c, cx, cy, 14, 11, '#a0643a'); R(c, cx, cy, 14, 4, '#c4864e'); R(c, cx, cy + 4, 14, 1, O);
        R(c, cx + 6, cy + 3, 2, 3, '#ffcf4a'); R(c, cx, cy + 10, 14, 1, '#6b4423');
        if (Math.floor(now / 400) % 3 === 0) { R(c, cx + 12, cy - 3, 1, 3, '#ffffff'); R(c, cx + 11, cy - 2, 3, 1, '#ffffff'); }
      }
    }
    // 귤·조각·특산물
    for (const d of F.drops) {
      const bob = Math.round(Math.sin(now / 150 + d.x) * 1);
      if (d.shard) { R(c, d.x - 3, d.y - 4 + bob, 6, 7, O); R(c, d.x - 2, d.y - 3 + bob, 4, 5, '#8d8f9a'); R(c, d.x - 2, d.y - 3 + bob, 2, 2, '#d8dae6'); continue; }
      if (d.item) {
        R(c, d.x - 4, d.y - 4 + bob, 8, 8, O); R(c, d.x - 3, d.y - 3 + bob, 6, 6, d.col); R(c, d.x - 3, d.y - 3 + bob, 2, 2, '#ffffff');
        if (Math.floor(now / 200) % 2) { R(c, d.x + 4, d.y - 7 + bob, 1, 3, '#ffe14a'); R(c, d.x + 3, d.y - 6 + bob, 3, 1, '#ffe14a'); }
        continue;
      }
      if (d.heart) { R(c, d.x - 3, d.y - 2 + bob, 2, 2, '#ff4d5e'); R(c, d.x + 1, d.y - 2 + bob, 2, 2, '#ff4d5e'); R(c, d.x - 3, d.y + bob, 6, 1, '#ff4d5e'); R(c, d.x - 2, d.y + 1 + bob, 4, 1, '#ff4d5e'); R(c, d.x - 1, d.y + 2 + bob, 2, 1, '#ff4d5e'); continue; } R(c, d.x - 2, d.y - 2 + bob, 4, 4, '#ff9a1f'); R(c, d.x - 1, d.y - 3 + bob, 2, 1, '#4f8f38'); R(c, d.x - 1, d.y - 1 + bob, 1, 1, '#ffd27a'); }
    // 충격파
    for (const g of F.rings) { c.strokeStyle = `rgba(160,80,255,${(g.life).toFixed(2)})`; c.lineWidth = 2; c.beginPath(); c.ellipse(g.x, g.y, g.r, g.r * 0.6, 0, 0, Math.PI * 2); c.stroke(); }
    // 몹 + 주인공 (y 순서)
    const all = [...F.mobs.map((e) => ({ y: e.y, f: () => drawMob(c, e, now) })), { y: F.p.y, f: () => drawHero(c, F.p, now, F.opts.look) }];
    all.sort((a, b) => a.y - b.y).forEach((o) => o.f());
    // 보스 경고
    for (const e of F.mobs) if (e.tell > 0) { c.fillStyle = '#ff3030'; c.font = 'bold 10px monospace'; c.fillText('!', e.x - 2, e.y - 26); }
    // 탄
    for (const s of F.shots) {
      if (s.big) { R(c, s.x - 3, s.y - 3, 7, 7, O); R(c, s.x - 2, s.y - 2, 5, 5, s.col); R(c, s.x - 1, s.y - 2, 2, 1, '#ffffff'); }
      else { R(c, s.x - 2, s.y - 2, 5, 5, O); R(c, s.x - 1, s.y - 1, 3, 3, s.col); }
    }
    // 동굴: 주인공 둘레만 밝게
    if (F.m.theme === 'cave') {
      const g = c.createRadialGradient(F.p.x, F.p.y - 4, 30, F.p.x, F.p.y - 4, 120);
      g.addColorStop(0, 'rgba(8,6,16,0)'); g.addColorStop(1, 'rgba(8,6,16,.82)');
      c.fillStyle = g; c.fillRect(0, cy - 10, VW, F.VH + 20);
    }
    // 떠오르는 글자
    c.font = 'bold 8px monospace'; c.textAlign = 'center';
    for (const t of F.texts) { c.fillStyle = '#1b1f3b'; c.fillText(t.s, t.x + 1, t.y + 1); c.fillStyle = t.col; c.fillText(t.s, t.x, t.y); }
    c.textAlign = 'left';
    c.restore();
  }

  // ---------- 끝 ----------
  function finish(ok) {
    if (F.done) return;
    F.done = true;
    const f = F, el = $('#field');
    const close = () => { el.hidden = true; $('#field-boss').hidden = true; $('#field-big').hidden = true; $('#field-sign').hidden = true; F = null; };
    if (ok) {
      showBig(`🏁 「${f.m.name}」 돌파!<br><small>사냥 ${f.kills}마리 · 🍊 +${f.gold}</small>`, 1500);
      setTimeout(() => { close(); f.opts.onClear?.({ kills: f.kills, gold: f.gold }); }, 1500);
    } else {
      showBig('쓰러졌다…<br><small>정신을 차려 보니 출발했던 곳이다. (주운 귤과 경험치는 남아요)</small>', 2200);
      setTimeout(() => { close(); f.opts.onFail?.(); }, 2200);
    }
  }
  function quit() {
    if (!F || F.done) return;
    F.done = true; const f = F;
    $('#field').hidden = true; $('#field-boss').hidden = true; $('#field-big').hidden = true; $('#field-sign').hidden = true; F = null;
    f.opts.onQuit?.();
  }

  // ---------- 조작 ----------
  function setupInput() {
    const pad = $('#field-pad'), joy = $('#field-joy'), knob = $('#field-knob');
    pad.addEventListener('pointerdown', (e) => {
      if (!F || e.target.closest('button')) return;
      $('#field-help').hidden = true;
      pad.setPointerCapture(e.pointerId);
      const r = pad.getBoundingClientRect();
      F.joy = { id: e.pointerId, ox: e.clientX, oy: e.clientY, dx: 0, dy: 0 };
      joy.hidden = false; joy.style.left = (e.clientX - r.left) + 'px'; joy.style.top = (e.clientY - r.top) + 'px'; knob.style.transform = 'translate(-50%,-50%)';
    });
    pad.addEventListener('pointermove', (e) => {
      if (!F || !F.joy || F.joy.id !== e.pointerId) return;
      let dx = e.clientX - F.joy.ox, dy = e.clientY - F.joy.oy; const l = Math.hypot(dx, dy), max = 36;
      if (l > max) { dx = dx / l * max; dy = dy / l * max; }
      F.joy.dx = dx; F.joy.dy = dy;
      knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
    });
    const end = (e) => { if (F && F.joy && F.joy.id === e.pointerId) { F.joy = null; joy.hidden = true; } };
    pad.addEventListener('pointerup', end); pad.addEventListener('pointercancel', end);
    $('#field-atk').addEventListener('pointerdown', (e) => { e.preventDefault(); $('#field-help').hidden = true; attack(); });
    $('#field-quit').addEventListener('click', () => { if (confirm('지도로 돌아갈까요? 이 구간은 처음부터 다시 걸어야 해요.')) quit(); });
    window.addEventListener('keydown', (e) => {
      if (!F) return;
      const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      if ([' ', 'j', 'z'].includes(k)) { e.preventDefault(); attack(); return; }
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'w', 'a', 's', 'd'].includes(k)) { e.preventDefault(); keys.add(k); }
    });
    window.addEventListener('keyup', (e) => { keys.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', setupInput); else setupInput();

  // 도감·옷장용 그림
  function drawMobIcon(c, type, x, y, t = 0) { drawMob(c, { type, x, y, seed: 0, hitT: 0, hp: 1, maxHp: 1, face: 1, tell: 0, boss: !!MOBS[type].boss }, t); }
  function drawHeroIcon(c, look, x, y, dir = 'down') { drawHero(c, { x, y, dir, inv: 0, swing: 0, moving: false }, 0, look); }
  return { start, MOBS, drawMobIcon, drawHeroIcon, active: () => !!F, _debug: () => F, _attack: attack };
})();
