// 제주 침공 — 프로토타입 (북 스테이지, 3분)
'use strict';
const LW = 180, LH = 320;
const cv = document.getElementById('c'), ctx = cv.getContext('2d');
cv.width = LW; cv.height = LH; ctx.imageSmoothingEnabled = false;
let scale = 1;
function fit() { const s = Math.min(innerWidth / LW, innerHeight / LH); scale = s >= 1 ? Math.floor(s) : s; cv.style.width = LW * scale + 'px'; cv.style.height = LH * scale + 'px'; }
addEventListener('resize', fit); fit();

const SAVE = 'jejuSurvivors.v1';
let save = { mikan: 0, clears: 0 };
try { Object.assign(save, JSON.parse(localStorage.getItem(SAVE) || '{}')); } catch (e) {}
const persist = () => { try { localStorage.setItem(SAVE, JSON.stringify(save)); } catch (e) {} };
const Q = new URLSearchParams(location.search);

// ---------- 도구 ----------
const rnd = (a, b) => a + Math.random() * (b - a);
const hash = (x, y) => { let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const wcache = new Map();
function white(s) { let w = wcache.get(s); if (!w) { w = document.createElement('canvas'); w.width = s.width; w.height = s.height; const x = w.getContext('2d'); x.drawImage(s, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = '#fff'; x.fillRect(0, 0, w.width, w.height); wcache.set(s, w); } return w; }
function txt(s, x, y, col = '#fff3d0', al = 'left', size = 8) {
  ctx.font = size + 'px Galmuri9, Galmuri11, monospace'; ctx.textAlign = al; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#1b1428'; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1]]) ctx.fillText(s, x + a, y + b);
  ctx.fillStyle = col; ctx.fillText(s, x, y);
}

// ---------- 데이터 ----------
const ENEMY = {
  crab:    { spr: 'crab',    hp: 3,  spd: 24, dmg: 4, r: 6, xp: 1, w: 5 },
  gull:    { spr: 'gull',    hp: 2,  spd: 58, dmg: 3, r: 6, xp: 1, w: 2, from: 20 },
  haenyeo: { spr: 'haenyeo', hp: 8,  spd: 20, dmg: 4, r: 7, xp: 2, w: 1.5, from: 45, ranged: true },
  harbang: { spr: 'harbang', hp: 40, spd: 12, dmg: 8, r: 8, xp: 6, w: 0.6, from: 80, kbRes: true },
  wisp:    { spr: 'wisp',    hp: 5,  spd: 34, dmg: 5, r: 6, xp: 1, w: 2, from: 105 },
};
const WEAPONS = {
  flame:  { name: '흑염', desc: ['가까운 적에게 검은 불꽃 발사', '공격력 증가', '불꽃 +1', '공격력 증가', '불꽃 +1, 관통'] },
  orbit:  { name: '도채비불', desc: ['내 주위를 도는 푸른 불꽃 2개', '공격력 증가', '불꽃 +1', '불꽃 +1', '불꽃 +1, 공격력 증가'] },
  mikan:  { name: '귤 폭탄', desc: ['던져서 터지는 귤', '공격력 증가', '폭발 범위 증가', '공격력 증가', '연사 + 폭발 확대'] },
  galchi: { name: '은갈치 검', desc: ['바라보는 쪽으로 베기', '공격력 증가', '양쪽으로 벤다', '범위 증가', '연사 + 공격력 증가'] },
};
const PASSIVES = {
  speed:  { name: '바람 신발', desc: '이동 속도 +10%' },
  hp:     { name: '해녀의 숨', desc: '최대 체력 +20' },
  magnet: { name: '말발굽 자석', desc: '경험치 줍는 범위 증가' },
  regen:  { name: '귤차', desc: '체력이 천천히 회복' },
  armor:  { name: '현무암 갑옷', desc: '받는 피해 -1' },
  might:  { name: '침공의 의지', desc: '모든 공격력 +15%' },
};
const wstat = {
  flame:  l => ({ cd: [0.8, 0.75, 0.7, 0.6, 0.5][l - 1], n: [2, 2, 3, 3, 4][l - 1], dmg: [4, 5, 5, 7, 8][l - 1], pierce: l >= 5 ? 2 : l >= 4 ? 1 : 0 }),
  orbit:  l => ({ n: [2, 2, 3, 4, 5][l - 1], dmg: [2, 3, 3, 4, 5][l - 1] }),
  mikan:  l => ({ cd: [2.0, 1.8, 1.6, 1.4, 1.1][l - 1], dmg: [6, 8, 10, 12, 16][l - 1], rad: [22, 24, 28, 30, 36][l - 1] }),
  galchi: l => ({ cd: [1.5, 1.3, 1.2, 1.1, 0.9][l - 1], dmg: [5, 7, 9, 11, 14][l - 1], range: [32, 34, 34, 42, 44][l - 1], both: l >= 3 }),
};

// ---------- 입력 ----------
const keys = new Set();
addEventListener('keydown', e => {
  keys.add(e.key.toLowerCase());
  if (G.state === 'levelup' && '123'.includes(e.key)) pick(+e.key - 1);
  if ((e.key === 'Enter' || e.key === ' ') && (G.state === 'title' || G.state === 'win' || G.state === 'lose')) newGame();
});
addEventListener('keyup', e => keys.delete(e.key.toLowerCase()));
const joy = { on: false, id: -1, ox: 0, oy: 0, x: 0, y: 0 };
function lpos(e) { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / scale, (e.clientY - r.top) / scale]; }
cv.addEventListener('pointerdown', e => {
  const [x, y] = lpos(e); cv.setPointerCapture(e.pointerId);
  if (G.state === 'play') { joy.on = true; joy.id = e.pointerId; joy.ox = joy.x = x; joy.oy = joy.y = y; }
  else if (G.state === 'levelup') { for (let i = 0; i < G.opts.length; i++) { const c = cardRect(i); if (x >= c[0] && x <= c[0] + c[2] && y >= c[1] && y <= c[1] + c[3]) { pick(i); break; } } }
  else if (G.state === 'title' || ((G.state === 'win' || G.state === 'lose') && G.endT > 0.8)) newGame();
});
cv.addEventListener('pointermove', e => { if (joy.on && e.pointerId === joy.id) { const [x, y] = lpos(e); joy.x = x; joy.y = y; } });
const up = e => { if (e.pointerId === joy.id) joy.on = false; };
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
function moveVec() {
  if (Q.get('bot')) { const a = G.t * 0.6; return [Math.cos(a), Math.sin(a)]; }
  let x = 0, y = 0;
  if (keys.has('a') || keys.has('arrowleft')) x--; if (keys.has('d') || keys.has('arrowright')) x++;
  if (keys.has('w') || keys.has('arrowup')) y--; if (keys.has('s') || keys.has('arrowdown')) y++;
  if (x || y) { const l = Math.hypot(x, y); return [x / l, y / l]; }
  if (joy.on) { let dx = joy.x - joy.ox, dy = joy.y - joy.oy; const l = Math.hypot(dx, dy); if (l > 3) { const m = Math.min(1, l / 24); return [dx / l * m, dy / l * m]; } }
  return [0, 0];
}

// ---------- 상태 ----------
let G = { state: 'title', t: 0, endT: 0 };
function newGame() {
  G = {
    state: 'play', t: +Q.get('t') || 0, kills: 0, lv: 1, xp: 0, need: 5, pending: 0, opts: [], endT: 0, shake: 0, hint: 5,
    p: { x: 0, y: 0, hp: 100, max: 100, inv: 0, fx: 0, fy: 1, anim: 0, weapons: { flame: { lv: 1, cd: 0.3 } }, ps: { speed: 0, hp: 0, magnet: 0, regen: 0, armor: 0, might: 0 }, orb: 0, hurt: 0 },
    enemies: [], shots: [], eshots: [], gems: [], drops: [], texts: [], fx: [], zones: [], cars: [],
    spawnCd: 0.5, carCd: 12, flags: {}, banner: null, earned: 0, boss: null,
  };
  const L = +Q.get('lv') || 0; for (let i = 0; i < L; i++) { G.pending++; }
  if (L) { G.lv += L; openLevelUp(); }
}

// ---------- 지도 ----------
const isRoad = ty => { const m = ((ty % 20) + 20) % 20; return m === 0 || m === 1; };
const GRASS = ['#5f9a5c', '#68a560', '#579456'];
function drawGround(cx, cy) {
  const x0 = Math.floor(cx / 16), y0 = Math.floor(cy / 16);
  for (let ty = y0; ty <= y0 + 21; ty++) for (let tx = x0; tx <= x0 + 12; tx++) {
    const sx = tx * 16 - cx, sy = ty * 16 - cy, h = hash(tx, ty);
    if (isRoad(ty)) {
      ctx.fillStyle = '#4a4858'; ctx.fillRect(sx, sy, 16, 16);
      const top = ((ty % 20) + 20) % 20 === 0;
      ctx.fillStyle = top ? '#6a687a' : '#34323e'; ctx.fillRect(sx, top ? sy : sy + 15, 16, 1);
      if (!top) { ctx.fillStyle = '#e8e0c0'; if (tx % 2 === 0) ctx.fillRect(sx, sy, 10, 1); }
      if (h > 0.9) { ctx.fillStyle = '#56546a'; ctx.fillRect(sx + (h * 97 % 12 | 0), sy + (h * 53 % 12 | 0) + 2, 2, 1); }
    } else {
      ctx.fillStyle = GRASS[(h * 3) | 0]; ctx.fillRect(sx, sy, 16, 16);
      const n = hash(tx + 99, ty + 7);
      if (n > 0.55) { ctx.fillStyle = '#7bb86e'; ctx.fillRect(sx + (n * 131 % 13 | 0), sy + (n * 71 % 13 | 0), 1, 2); }
      if (n < 0.08) { ctx.fillStyle = '#ffe9a0'; ctx.fillRect(sx + (n * 700 % 13 | 0) + 1, sy + (n * 400 % 13 | 0) + 1, 1, 1); }
      if (n > 0.97) { ctx.fillStyle = '#e8e0e8'; ctx.fillRect(sx + 6, sy + 6, 2, 1); ctx.fillRect(sx + 7, sy + 5, 1, 3); }
    }
  }
}
function decorList(cx, cy) {
  const out = [], c0 = Math.floor(cx / 48) - 1, r0 = Math.floor(cy / 48) - 1;
  for (let r = r0; r <= r0 + 9; r++) for (let c = c0; c <= c0 + 6; c++) {
    const h = hash(c * 7 + 3, r * 13 + 1); if (h < 0.84) continue;
    const x = c * 48 + hash(c, r) * 40, y = r * 48 + hash(r, c + 5) * 40;
    const ty = Math.floor(y / 16); if ([19, 0, 1, 2].includes(((ty % 20) + 20) % 20)) continue;
    const k = hash(c + 50, r + 50); out.push({ spr: k < 0.45 ? 'd_palm' : k < 0.8 ? 'd_rock' : 'd_tree', x, y, decor: true });
  }
  return out;
}

// ---------- 스폰 ----------
function addEnemy(type, x, y, extra) {
  const d = ENEMY[type], s = 1 + G.t / 180;
  const e = Object.assign({ type, spr: d.spr, x, y, hp: Math.ceil(d.hp * s), spd: d.spd * rnd(0.9, 1.1), dmg: d.dmg, r: d.r, xp: d.xp, kx: 0, ky: 0, flash: 0, id: Math.random() * 6, shoot: rnd(1, 2.5), ohit: 0, kbRes: d.kbRes, ranged: d.ranged }, extra);
  e.maxhp = e.hp; G.enemies.push(e); return e;
}
function ringPos(rad) { const a = rnd(0, 6.283); return [G.p.x + Math.cos(a) * rad, G.p.y + Math.sin(a) * rad]; }
function spawnTick(dt) {
  const T = G.t, p = G.p;
  if (!G.flags.warn75 && T >= 72) { G.flags.warn75 = 1; banner('엘리트: 용두암의 용!', 2.2); }
  if (!G.flags.dragon && T >= 75) { G.flags.dragon = 1; const [x, y] = ringPos(150); const e = addEnemy('crab', x, y, { type: 'dragon', spr: 'e_dragon', hp: 180, spd: 10, dmg: 10, r: 13, xp: 12, big: true, kbRes: true, ai: 'dragon', shoot: 1.5, maxhp: 180 }); }
  if (!G.flags.ring && T >= 118) { G.flags.ring = 1; banner('포위!', 1.6); for (let i = 0; i < 26; i++) { if (i >= 11 && i <= 13) continue; const a = i / 26 * 6.283; addEnemy('crab', p.x + Math.cos(a) * 120, p.y + Math.sin(a) * 120); } }
  if (!G.flags.boss && T >= 160) { startBoss(); }
  if (G.boss) { G.spawnCd -= dt; if (G.spawnCd <= 0 && G.enemies.length < 25) { G.spawnCd = 1.6; const [x, y] = ringPos(190); addEnemy('crab', x, y); } return; }
  G.spawnCd -= dt; if (G.spawnCd > 0 || G.enemies.length > 150) return;
  G.spawnCd = Math.max(0.35, 1.2 - T / 180 * 0.8);
  const n = 1 + Math.floor(T / 50);
  const pool = Object.entries(ENEMY).filter(([, d]) => !d.from || T >= d.from);
  const total = pool.reduce((s, [, d]) => s + d.w, 0);
  for (let i = 0; i < n; i++) {
    let r = Math.random() * total, ty = 'crab'; for (const [k, d] of pool) { r -= d.w; if (r <= 0) { ty = k; break; } }
    const [x, y] = ringPos(rnd(185, 215)); addEnemy(ty, x, y);
  }
}
function startBoss() {
  G.flags.boss = 1; banner('삼성혈 삼신인 출현!', 3);
  G.enemies = G.enemies.filter(e => e.type === 'dragon');
  const [x, y] = [G.p.x, G.p.y - 110];
  const b = addEnemy('crab', x, y, { type: 'boss', spr: 'b_samsin', hp: 750, maxhp: 750, spd: 16, dmg: 8, r: 15, xp: 0, big: true, kbRes: true, ai: 'boss', mode: 'idle', cdFan: 2, cdCharge: 6, cdShock: 4, mt: 0, phase: 1 });
  G.boss = b;
}
function banner(s, t) { G.banner = { s, t, max: t }; }

// ---------- 레벨업 ----------
function xpGain(n) {
  G.xp += n;
  while (G.xp >= G.need) { G.xp -= G.need; G.lv++; G.need = 5 + (G.lv - 1) * 4; G.pending++; }
  if (G.pending > 0 && G.state === 'play') openLevelUp();
}
function openLevelUp() {
  const p = G.p, pool = [];
  for (const k in WEAPONS) { const w = p.weapons[k]; if (w) { if (w.lv < 5) pool.push({ kind: 'w', id: k, to: w.lv + 1 }); } else if (Object.keys(p.weapons).length < 6) pool.push({ kind: 'w', id: k, to: 1 }); }
  for (const k in PASSIVES) if (p.ps[k] < 5) pool.push({ kind: 'p', id: k, to: p.ps[k] + 1 });
  const opts = []; while (opts.length < 3 && pool.length) opts.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
  if (!opts.length) opts.push({ kind: 'heal' });
  G.opts = opts; G.state = 'levelup';
}
function cardRect(i) { return [10, 78 + i * 70, 160, 62]; }
function pick(i) {
  const o = G.opts[i]; if (!o) return; const p = G.p;
  if (o.kind === 'w') { if (p.weapons[o.id]) p.weapons[o.id].lv++; else p.weapons[o.id] = { lv: 1, cd: 0.2 }; }
  else if (o.kind === 'p') { p.ps[o.id]++; if (o.id === 'hp') { p.max = 100 + 20 * p.ps.hp; p.hp = Math.min(p.max, p.hp + 20); } }
  else p.hp = Math.min(p.max, p.hp + 40);
  G.pending--; if (G.pending > 0) openLevelUp(); else G.state = 'play';
}

// ---------- 전투 ----------
const might = () => 1 + 0.15 * G.p.ps.might;
function hit(e, dmg, kx, ky) {
  dmg = Math.max(1, Math.round(dmg * might())); e.hp -= dmg; e.flash = 0.08;
  if (!e.kbRes) { e.kx += kx || 0; e.ky += ky || 0; }
  G.texts.push({ x: e.x + rnd(-4, 4), y: e.y - e.r - 2, s: String(dmg), t: 0.55, col: dmg >= 10 ? '#ffe15a' : '#fff' });
  if (e.hp <= 0 && !e.dead) kill(e);
}
function kill(e) {
  e.dead = true; G.kills++;
  if (e.type === 'boss') { win(); return; }
  const xp = e.xp; if (xp >= 6) { G.gems.push({ x: e.x, y: e.y, v: xp, t: 3 }); } else if (xp > 0) G.gems.push({ x: e.x, y: e.y, v: xp, t: 1 });
  if (e.type === 'dragon') { G.drops.push({ x: e.x, y: e.y, k: 'chest' }); for (let i = 0; i < 4; i++) G.gems.push({ x: e.x + rnd(-14, 14), y: e.y + rnd(-14, 14), v: 5, t: 2 }); banner('보물 궤!', 1.5); }
  else if (Math.random() < 0.03) G.drops.push({ x: e.x, y: e.y, k: 'heal' });
  for (let i = 0; i < 4; i++) G.fx.push({ k: 'dot', x: e.x, y: e.y, vx: rnd(-40, 40), vy: rnd(-40, 40), t: 0.35, col: '#ffe9a0' });
}
function hurt(d) {
  const p = G.p; if (p.inv > 0 || Q.get('god')) return; d = Math.max(1, d - p.ps.armor); p.hp -= d; p.inv = 0.6; p.hurt = 0.15; G.shake = 4;
  G.texts.push({ x: p.x, y: p.y - 14, s: '-' + d, t: 0.6, col: '#ff6a7a' });
  if (p.hp <= 0) lose();
}
function win() {
  G.state = 'win'; G.endT = 0; const gain = Math.floor(G.kills / 8) + 40; G.earned = gain; save.mikan += gain; save.clears++; persist();
}
function lose() { G.state = 'lose'; G.endT = 0; const gain = Math.floor(G.kills / 8); G.earned = gain; save.mikan += gain; persist(); }
function nearest(n) { const p = G.p; return G.enemies.filter(e => !e.dead).map(e => [Math.hypot(e.x - p.x, e.y - p.y), e]).filter(a => a[0] < 150).sort((a, b) => a[0] - b[0]).slice(0, n).map(a => a[1]); }

function weaponsUpdate(dt) {
  const p = G.p;
  for (const k in p.weapons) {
    const w = p.weapons[k], st = wstat[k](w.lv);
    if (k === 'orbit') {
      p.orb += dt * 2.8;
      for (let i = 0; i < st.n; i++) {
        const a = p.orb + i / st.n * 6.283, ox = p.x + Math.cos(a) * 26, oy = p.y + Math.sin(a) * 24;
        for (const e of G.enemies) if (!e.dead && e.ohit <= 0 && Math.hypot(e.x - ox, e.y - oy) < e.r + 5) { e.ohit = 0.45; hit(e, st.dmg, Math.cos(a + 1.57) * 40, Math.sin(a + 1.57) * 40); }
      }
      continue;
    }
    w.cd -= dt; if (w.cd > 0) continue;
    if (k === 'flame') {
      const ts = nearest(st.n); if (!ts.length) { w.cd = 0.1; continue; }
      w.cd = st.cd;
      for (let i = 0; i < st.n; i++) { const t = ts[i % ts.length], a = Math.atan2(t.y - p.y, t.x - p.x) + (i >= ts.length ? rnd(-0.25, 0.25) : 0); G.shots.push({ x: p.x, y: p.y, vx: Math.cos(a) * 140, vy: Math.sin(a) * 140, dmg: st.dmg, life: 1.1, pierce: st.pierce, hit: new Set() }); }
    } else if (k === 'mikan') {
      const ts = nearest(1); if (!ts.length) { w.cd = 0.1; continue; }
      w.cd = st.cd; const t = ts[0];
      G.shots.push({ bomb: true, x: p.x, y: p.y, sx: p.x, sy: p.y, tx: t.x + rnd(-8, 8), ty: t.y + rnd(-8, 8), t: 0, dur: 0.55, dmg: st.dmg, rad: st.rad });
    } else if (k === 'galchi') {
      w.cd = st.cd; const base = Math.atan2(p.fy, p.fx), dirs = st.both ? [base, base + Math.PI] : [base];
      for (const a of dirs) {
        G.fx.push({ k: 'slash', x: p.x, y: p.y, a, range: st.range, t: 0.18, max: 0.18 });
        for (const e of G.enemies) { if (e.dead) continue; const dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy); if (d > st.range + e.r) continue; let da = Math.atan2(dy, dx) - a; da = Math.atan2(Math.sin(da), Math.cos(da)); if (Math.abs(da) < 1.0 || d < 12) hit(e, st.dmg, dx / (d || 1) * 80, dy / (d || 1) * 80); }
      }
    }
  }
}

function enemiesUpdate(dt) {
  const p = G.p;
  for (const e of G.enemies) {
    if (e.dead) continue;
    e.flash -= dt; e.ohit -= dt;
    const dx = p.x - e.x, dy = p.y - e.y, d = Math.hypot(dx, dy) || 1, ux = dx / d, uy = dy / d;
    let vx = 0, vy = 0;
    if (e.ai === 'boss') bossAI(e, dt, ux, uy, d);
    else if (e.ai === 'dragon') {
      if (d > 90) { vx = ux * e.spd; vy = uy * e.spd; }
      e.shoot -= dt; if (e.shoot <= 0) { e.shoot = 2.4; for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283 + G.t; G.eshots.push({ x: e.x, y: e.y, vx: Math.cos(a) * 50, vy: Math.sin(a) * 50, dmg: 6, life: 4, r: 3, col: '#5ad0ff' }); } }
    } else {
      let s = e.spd;
      if (e.type === 'gull' || e.type === 'wisp') { const w = Math.sin(G.t * (e.type === 'wisp' ? 4 : 2) + e.id * 3) * (e.type === 'wisp' ? 0.9 : 0.4); vx = (ux - uy * w) * s; vy = (uy + ux * w) * s; }
      else if (e.ranged) { if (d > 75) { vx = ux * s; vy = uy * s; } else if (d < 55) { vx = -ux * s; vy = -uy * s; } else { vx = -uy * s * 0.6; vy = ux * s * 0.6; }
        e.shoot -= dt; if (e.shoot <= 0 && d < 140) { e.shoot = 2.4; G.eshots.push({ x: e.x, y: e.y, vx: ux * 62, vy: uy * 62, dmg: 5, life: 3, r: 3, col: '#ff9d6a' }); } }
      else { vx = ux * s; vy = uy * s; }
    }
    e.x += (vx + e.kx) * dt; e.y += (vy + e.ky) * dt; const f = Math.pow(0.002, dt); e.kx *= f; e.ky *= f;
    if (!e.big && d > 420) { const [x, y] = ringPos(200); e.x = x; e.y = y; }
    if (d < e.r + 5) { let dm = e.dmg; if (e.ai === 'boss' && e.mode === 'charge' && e.mt < 0.7) dm = 15; hurt(dm); }
  }
  // 겹침 풀기
  const L = G.enemies;
  for (let i = 0; i < L.length; i++) { const a = L[i]; if (a.dead) continue; for (let j = i + 1; j < L.length; j++) { const b = L[j]; if (b.dead) continue;
    const dx = b.x - a.x, dy = b.y - a.y, m = (a.r + b.r) * 0.8; if (dx > m || dx < -m || dy > m || dy < -m) continue;
    const d = Math.hypot(dx, dy) || 0.01; if (d >= m) continue; const push = (m - d) / 2, nx = dx / d, ny = dy / d, wa = a.big ? 0 : 1, wb = b.big ? 0 : 1;
    a.x -= nx * push * wa * 1.4; a.y -= ny * push * wa * 1.4; b.x += nx * push * wb * 1.4; b.y += ny * push * wb * 1.4; } }
  G.enemies = L.filter(e => !e.dead);
}

function bossAI(e, dt, ux, uy, d) {
  const p = G.p, hpf = e.hp / e.maxhp; const ph = hpf > 0.66 ? 1 : hpf > 0.33 ? 2 : 3;
  if (ph !== e.phase) { e.phase = ph; banner(ph === 2 ? '땅이 갈라진다!' : '세 신인이 하나로!', 2); }
  if (e.mode === 'charge') {
    e.mt -= dt;
    if (e.mt > 0.7) { e.dx = ux; e.dy = uy; }
    else if (e.mt > 0) { e.x += e.dx * 170 * dt; e.y += e.dy * 170 * dt; }
    else { e.mode = 'idle'; }
    return;
  }
  if (d > 80) { e.x += ux * e.spd * dt; e.y += uy * e.spd * dt; }
  e.cdFan -= dt; if (e.cdFan <= 0) {
    e.cdFan = [2.4, 1.9, 1.4][ph - 1]; const n = ph === 3 ? 7 : 5, base = Math.atan2(p.y - e.y, p.x - e.x);
    for (let i = 0; i < n; i++) { const a = base + (i - (n - 1) / 2) * 0.28; G.eshots.push({ x: e.x, y: e.y, vx: Math.cos(a) * 72, vy: Math.sin(a) * 72, dmg: 8, life: 4, r: 3, col: '#ffe15a', arrow: a }); }
  }
  e.cdCharge -= dt; if (e.cdCharge <= 0) { e.cdCharge = [7, 6, 4.5][ph - 1]; e.mode = 'charge'; e.mt = 1.4; }
  if (ph >= 2) { e.cdShock -= dt; if (e.cdShock <= 0) { e.cdShock = ph === 3 ? 3.6 : 5; for (let i = 0; i < 3; i++) { const a = rnd(0, 6.283), r = i === 0 ? 0 : rnd(25, 60); G.zones.push({ x: p.x + Math.cos(a) * r, y: p.y + Math.sin(a) * r, r: 26, t: 1.1, max: 1.1 }); } } }
}

function updateCars(dt) {
  const p = G.p;
  G.carCd -= dt; if (G.carCd <= 0 && G.t >= 12 && !G.boss) {
    G.carCd = 11; const k = Math.round((p.y - 16) / 320), y = k * 320 + 16 + (Math.random() < 0.5 ? 0 : 16);
    G.cars.push({ y, warn: 1.5, dir: Math.random() < 0.5 ? 1 : -1, x: 0, hit: new Set(), ph: 'warn' });
  }
  for (const c of G.cars) {
    if (c.ph === 'warn') { c.warn -= dt; if (c.warn <= 0) { c.ph = 'go'; c.x = c.dir > 0 ? G.camX - 30 : G.camX + LW + 30; } }
    else {
      c.x += c.dir * 250 * dt;
      if (Math.abs(p.y - c.y) < 10 && Math.abs(p.x - c.x) < 16) hurt(16);
      for (const e of G.enemies) if (!e.dead && !c.hit.has(e) && !e.big && Math.abs(e.y - c.y) < 12 && Math.abs(e.x - c.x) < 16) { c.hit.add(e); hit(e, 30, c.dir * 120, 0); }
      if (c.x < G.camX - 50 || c.x > G.camX + LW + 50) c.done = true;
    }
  }
  G.cars = G.cars.filter(c => !c.done);
}

function update(dt) {
  const p = G.p;
  G.t += dt; G.hint -= dt; if (G.banner && (G.banner.t -= dt) <= 0) G.banner = null;
  const [mx, my] = moveVec(), sp = 62 * (1 + 0.1 * p.ps.speed);
  if (mx || my) { p.x += mx * sp * dt; p.y += my * sp * dt; const l = Math.hypot(mx, my); p.fx = mx / l; p.fy = my / l; p.anim += dt; }
  p.inv -= dt; p.hurt -= dt; p.hp = Math.min(p.max, p.hp + 0.6 * p.ps.regen * dt);
  spawnTick(dt); weaponsUpdate(dt); enemiesUpdate(dt); updateCars(dt);
  if (G.state !== 'play') return;
  const mag = 36 + 18 * p.ps.magnet;
  // 투사체
  for (const s of G.shots) {
    if (s.bomb) { s.t += dt; const k = s.t / s.dur; s.x = s.sx + (s.tx - s.sx) * k; s.y = s.sy + (s.ty - s.sy) * k; s.z = Math.sin(k * 3.14159) * 22;
      if (k >= 1) { s.dead = true; G.fx.push({ k: 'boom', x: s.tx, y: s.ty, r: s.rad, t: 0.3, max: 0.3 }); for (const e of G.enemies) if (!e.dead && Math.hypot(e.x - s.tx, e.y - s.ty) < s.rad + e.r) hit(e, s.dmg, (e.x - s.tx) * 4, (e.y - s.ty) * 4); } continue; }
    s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt; if (s.life <= 0) s.dead = true;
    for (const e of G.enemies) { if (e.dead || s.hit.has(e)) continue; if (Math.hypot(e.x - s.x, e.y - s.y) < e.r + 3) { s.hit.add(e); hit(e, s.dmg, s.vx * 0.5, s.vy * 0.5); if (s.pierce-- <= 0) { s.dead = true; break; } } }
  }
  G.shots = G.shots.filter(s => !s.dead);
  for (const s of G.eshots) { s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt; if (Math.hypot(p.x - s.x, p.y - s.y) < s.r + 4) { hurt(s.dmg); s.life = 0; } }
  G.eshots = G.eshots.filter(s => s.life > 0);
  for (const z of G.zones) { z.t -= dt; if (z.t <= 0) { z.done = true; G.fx.push({ k: 'boom', x: z.x, y: z.y, r: z.r, t: 0.3, max: 0.3, red: true }); if (Math.hypot(p.x - z.x, p.y - z.y) < z.r + 3) hurt(14); G.shake = 3; } }
  G.zones = G.zones.filter(z => !z.done);
  // 경험치·아이템
  for (const g of G.gems) { const d = Math.hypot(p.x - g.x, p.y - g.y); if (d < mag || g.pull) { g.pull = true; g.x += (p.x - g.x) / d * 150 * dt; g.y += (p.y - g.y) / d * 150 * dt; } if (d < 7) { g.dead = true; xpGain(g.v); } }
  G.gems = G.gems.filter(g => !g.dead);
  for (const d of G.drops) { if (Math.hypot(p.x - d.x, p.y - d.y) < 10) { d.dead = true; if (d.k === 'chest') { G.pending++; } else { p.hp = Math.min(p.max, p.hp + 25); G.texts.push({ x: p.x, y: p.y - 14, s: '+25', t: 0.6, col: '#7aea6a' }); } } }
  G.drops = G.drops.filter(d => !d.dead);
  if (G.pending > 0) openLevelUp();
  for (const t of G.texts) { t.t -= dt; t.y -= 18 * dt; } G.texts = G.texts.filter(t => t.t > 0);
  for (const f of G.fx) { f.t -= dt; if (f.k === 'dot') { f.x += f.vx * dt; f.y += f.vy * dt; } } G.fx = G.fx.filter(f => f.t > 0);
  G.shake = Math.max(0, G.shake - dt * 14);
}

// ---------- 그리기 ----------
function sprAt(name, x, y, flash, flip) {
  const s = SPR[name], dx = Math.round(x - s.width / 2 - G.camX), dy = Math.round(y - s.height / 2 - G.camY);
  if (flip) { ctx.save(); ctx.translate(dx + s.width, dy); ctx.scale(-1, 1); ctx.drawImage(flash ? white(s) : s, 0, 0); ctx.restore(); }
  else ctx.drawImage(flash ? white(s) : s, dx, dy);
}
function shadow(x, y, h, w = 16) { ctx.globalAlpha = 1; ctx.drawImage(SPR.shadow, Math.round(x - 8 - G.camX), Math.round(y + h / 2 - 5 - G.camY)); }
function circ(x, y, r, col) { ctx.fillStyle = col; for (let j = -r; j <= r; j++) { const w = Math.round(Math.sqrt(r * r - j * j)); ctx.fillRect(Math.round(x - G.camX) - w, Math.round(y - G.camY) + j, w * 2 + 1, 1); } }

function render() {
  const p = G.p || { x: 0, y: 0 };
  G.camX = Math.round(p.x - LW / 2); G.camY = Math.round(p.y - LH / 2);
  let sx = 0, sy = 0; if (G.shake > 0) { sx = rnd(-1, 1) * G.shake / 2 | 0; sy = rnd(-1, 1) * G.shake / 2 | 0; }
  ctx.save(); ctx.translate(sx, sy);
  drawGround(G.camX, G.camY);
  if (G.state === 'title') { ctx.restore(); return; }
  // 경고선·장판
  for (const c of G.cars) if (c.ph === 'warn') { const a = 0.18 + 0.15 * Math.sin(c.warn * 18); ctx.fillStyle = `rgba(232,69,60,${a + .1})`; ctx.fillRect(0, Math.round(c.y - 10 - G.camY), LW, 20); }
  for (const z of G.zones) { const k = 1 - z.t / z.max; circ(z.x, z.y, z.r, 'rgba(232,69,60,.25)'); circ(z.x, z.y, Math.max(1, z.r * k), 'rgba(255,120,80,.35)'); }
  if (G.boss && G.boss.mode === 'charge' && G.boss.mt > 0.7) { const b = G.boss; ctx.strokeStyle = 'rgba(255,225,90,.6)'; ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.moveTo(b.x - G.camX, b.y - G.camY); ctx.lineTo(b.x + b.dx * 120 - G.camX, b.y + b.dy * 120 - G.camY); ctx.stroke(); ctx.setLineDash([]); }
  for (const g of G.gems) { const s = SPR['gem' + g.t]; ctx.drawImage(s, Math.round(g.x - s.width / 2 - G.camX), Math.round(g.y - s.height / 2 - G.camY)); }
  for (const d of G.drops) { const s = d.k === 'chest' ? SPR.chest : SPR.mikan; ctx.drawImage(s, Math.round(d.x - s.width / 2 - G.camX), Math.round(d.y - s.height / 2 - G.camY + Math.sin(G.t * 5) * 1.5)); }
  // 정렬 그리기
  const items = decorList(G.camX, G.camY);
  for (const e of G.enemies) items.push(e);
  for (const c of G.cars) if (c.ph === 'go') items.push({ car: c, y: c.y + 8, x: c.x });
  items.push({ player: true, x: p.x, y: p.y });
  items.sort((a, b) => a.y - b.y);
  for (const it of items) {
    if (it.decor) { sprAt(it.spr, it.x, it.y - SPR[it.spr].height / 2 + 2); continue; }
    if (it.car) { shadow(it.x, it.y - 6, 14); sprAt('rentcar', it.x, it.car.y, false, it.car.dir < 0); continue; }
    if (it.player) {
      shadow(p.x, p.y, 20); const bob = (G.state === 'play' && (p.anim % 0.3) < 0.15 && (moveVec()[0] || moveVec()[1])) ? -1 : 0;
      if (p.inv > 0 && Math.floor(p.inv * 20) % 2 === 0) ctx.globalAlpha = 0.5;
      sprAt('p_tourist', p.x, p.y + bob, p.hurt > 0, p.fx < 0); ctx.globalAlpha = 1; continue;
    }
    const e = it, s = SPR[e.spr]; shadow(e.x, e.y, s.height);
    sprAt(e.spr, e.x, e.y, e.flash > 0, e.x > p.x && e.type !== 'boss' && e.type !== 'dragon' ? false : false);
    if (e.ai && e.hp < e.maxhp) { const w = e.type === 'boss' ? 0 : 24; if (w) { } }
  }
  // 무기 이펙트
  const w = G.p.weapons;
  if (w.orbit) { const st = wstat.orbit(w.orbit.lv); for (let i = 0; i < st.n; i++) { const a = G.p.orb + i / st.n * 6.283, x = G.p.x + Math.cos(a) * 26, y = G.p.y + Math.sin(a) * 24; circ(x, y, 5, '#1b1428'); circ(x, y, 4, '#3b9fe8'); circ(x, y, 2, '#bff1ff'); } }
  for (const s of G.shots) {
    if (s.bomb) { ctx.drawImage(SPR.shadow, Math.round(s.x - 8 - G.camX), Math.round(s.y - 3 - G.camY)); ctx.drawImage(SPR.mikan, Math.round(s.x - 5 - G.camX), Math.round(s.y - 5 - s.z - G.camY)); }
    else { circ(s.x, s.y, 4, '#1b1428'); circ(s.x, s.y, 3, '#6a2aa8'); circ(s.x, s.y, 1, '#ff8a3a'); }
  }
  for (const s of G.eshots) { if (s.arrow !== undefined) { ctx.strokeStyle = '#1b1428'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(s.x - G.camX - Math.cos(s.arrow) * 4, s.y - G.camY - Math.sin(s.arrow) * 4); ctx.lineTo(s.x - G.camX + Math.cos(s.arrow) * 4, s.y - G.camY + Math.sin(s.arrow) * 4); ctx.stroke(); ctx.strokeStyle = s.col; ctx.lineWidth = 1; ctx.stroke(); } else { circ(s.x, s.y, 4, '#1b1428'); circ(s.x, s.y, 3, s.col); circ(s.x, s.y, 1, '#fff'); } }
  for (const f of G.fx) {
    const k = f.t / (f.max || 1);
    if (f.k === 'slash') { ctx.strokeStyle = `rgba(230,240,255,${k + 0.2})`; ctx.lineWidth = 4 * k + 1; ctx.beginPath(); ctx.arc(f.x - G.camX, f.y - G.camY, f.range * (1.1 - k * 0.25), f.a - 1.0, f.a + 1.0); ctx.stroke(); }
    else if (f.k === 'boom') { ctx.strokeStyle = f.red ? '#ff6a4a' : '#ffb03a'; ctx.fillStyle = f.red ? 'rgba(255,100,60,.35)' : 'rgba(255,200,90,.4)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(f.x - G.camX, f.y - G.camY, f.r * (1.1 - k * 0.3), 0, 6.3); ctx.fill(); ctx.stroke(); }
    else { ctx.fillStyle = f.col; ctx.fillRect(Math.round(f.x - G.camX), Math.round(f.y - G.camY), 2, 2); }
  }
  for (const t of G.texts) txt(t.s, Math.round(t.x - G.camX), Math.round(t.y - G.camY), t.col, 'center');
  const pl = G.p; ctx.fillStyle = '#1b1428'; ctx.fillRect(Math.round(pl.x - 9 - G.camX), Math.round(pl.y + 13 - G.camY), 18, 4); ctx.fillStyle = '#6a2a3a'; ctx.fillRect(Math.round(pl.x - 8 - G.camX), Math.round(pl.y + 14 - G.camY), 16, 2); ctx.fillStyle = '#ff4a5a'; ctx.fillRect(Math.round(pl.x - 8 - G.camX), Math.round(pl.y + 14 - G.camY), Math.max(0, 16 * pl.hp / pl.max), 2);
  ctx.restore();
  hud();
}

function hud() {
  ctx.fillStyle = '#14112a'; ctx.fillRect(0, 0, LW, 9); ctx.fillStyle = '#5ad0ff'; ctx.fillRect(0, 0, LW * G.xp / G.need, 8); ctx.fillStyle = '#bff1ff'; ctx.fillRect(0, 0, LW * G.xp / G.need, 1);
  ctx.fillStyle = '#2a2150'; ctx.fillRect(0, 8, LW, 1);
  txt('LV ' + G.lv, 3, 4, '#14112a'); txt('LV ' + G.lv, 3, 4, '#fff3d0');
  const T = Math.min(G.t, 999), mm = String(Math.floor(T / 60)).padStart(2, '0'), ss = String(Math.floor(T % 60)).padStart(2, '0');
  txt(mm + ':' + ss, LW / 2, 17, '#fff3d0', 'center'); txt('처치 ' + G.kills, LW - 3, 17, '#fff3d0', 'right');
  ctx.drawImage(SPR.mikan, 3, 12); txt(String(save.mikan + 0), 14, 17);
  if (G.boss && G.boss.hp > 0) { const b = G.boss, w = 130, x = (LW - w) / 2; ctx.fillStyle = '#1b1428'; ctx.fillRect(x - 1, 24, w + 2, 7); ctx.fillStyle = '#4a2a5a'; ctx.fillRect(x, 25, w, 5); ctx.fillStyle = '#ff5a7a'; ctx.fillRect(x, 25, w * Math.max(0, b.hp) / b.maxhp, 5); txt('삼성혈 삼신인', LW / 2, 37, '#ffd0e0', 'center'); }
  // 무기 목록
  let i = 0; for (const k in G.p.weapons) { txt(WEAPONS[k].name + ' ' + G.p.weapons[k].lv, 3, 312 - i * 9, '#cfc6e6'); i++; }
  if (G.banner) { const a = Math.min(1, G.banner.t * 2); ctx.globalAlpha = a; txt(G.banner.s, LW / 2, 62, '#ffe15a', 'center', 10); ctx.globalAlpha = 1; }
  if (G.hint > 0 && G.state === 'play') { txt('화면을 끌어서 이동 (키보드: WASD)', LW / 2, 270, '#fff3d0', 'center'); txt('공격은 자동!', LW / 2, 282, '#ffe15a', 'center'); }
  if (joy.on && G.state === 'play') { circle(joy.ox, joy.oy, 24, 'rgba(255,255,255,.25)'); const dx = joy.x - joy.ox, dy = joy.y - joy.oy, l = Math.hypot(dx, dy) || 1, m = Math.min(l, 24); circle(joy.ox + dx / l * m, joy.oy + dy / l * m, 8, 'rgba(255,255,255,.55)'); }
  if (G.state === 'levelup') levelUI();
  if (G.state === 'win' || G.state === 'lose') endUI();
}
function circle(x, y, r, col) { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.3); ctx.fill(); }

function levelUI() {
  ctx.fillStyle = 'rgba(10,6,24,.72)'; ctx.fillRect(0, 0, LW, LH);
  txt('LEVEL UP!', LW / 2, 50, '#ffe15a', 'center', 12); txt('하나를 고르세요', LW / 2, 64, '#cfc6e6', 'center');
  G.opts.forEach((o, i) => {
    const [x, y, w, h] = cardRect(i);
    ctx.fillStyle = '#1b1428'; ctx.fillRect(x - 1, y - 1, w + 2, h + 2); ctx.fillStyle = '#2a2150'; ctx.fillRect(x, y, w, h); ctx.fillStyle = '#4a3a88'; ctx.fillRect(x, y, w, 1); ctx.fillRect(x, y + h - 1, w, 1);
    let name, desc, tag, col = '#7fc8f8';
    if (o.kind === 'w') { name = WEAPONS[o.id].name; desc = WEAPONS[o.id].desc[o.to - 1]; tag = o.to === 1 ? '새 무기!' : `Lv ${o.to - 1} → ${o.to}`; col = o.to === 1 ? '#ffe15a' : '#ff9ac0'; }
    else if (o.kind === 'p') { name = PASSIVES[o.id].name; desc = PASSIVES[o.id].desc; tag = o.to === 1 ? '새 패시브' : `Lv ${o.to - 1} → ${o.to}`; col = '#7aea6a'; }
    else { name = '귤 먹기'; desc = '체력 40 회복'; tag = ''; col = '#7aea6a'; }
    txt(String(i + 1), x + 7, y + 12, '#a59ccb'); txt(name, x + 16, y + 14, '#fff3d0', 'left', 10); txt(tag, x + w - 6, y + 14, col, 'right');
    txt(desc, x + 8, y + 38, '#cfc6e6');
  });
}
function endUI() {
  ctx.fillStyle = 'rgba(10,6,24,.75)'; ctx.fillRect(0, 0, LW, LH); const win = G.state === 'win';
  txt(win ? '북쪽 정복 완료!' : '정복 실패…', LW / 2, 90, win ? '#ffe15a' : '#ff6a7a', 'center', 14);
  txt(win ? '삼성혈 삼신인을 쓰러뜨렸다' : '제주가 침입자를 몰아냈다', LW / 2, 112, '#cfc6e6', 'center');
  const T = Math.floor(G.t); txt(`버틴 시간 ${Math.floor(T / 60)}분 ${T % 60}초`, LW / 2, 150, '#fff3d0', 'center'); txt(`처치 ${G.kills}마리 · 레벨 ${G.lv}`, LW / 2, 164, '#fff3d0', 'center');
  ctx.drawImage(SPR.mikan, LW / 2 - 40, 178); txt(`약탈품 +${G.earned}  (보유 ${save.mikan})`, LW / 2 - 28, 183, '#ff9d2e');
  if (win) txt('다음: 동쪽 (아직 없음)', LW / 2, 210, '#a59ccb', 'center');
  if (G.endT > 0.8) txt('화면을 눌러 다시 하기', LW / 2, 250, '#ffe15a', 'center');
}
function titleUI() {
  ctx.fillStyle = 'rgba(10,6,24,.55)'; ctx.fillRect(0, 0, LW, LH);
  const s = SPR.p_tourist, k = 4; ctx.drawImage(s, LW / 2 - s.width * k / 2, 70 + Math.sin(performance.now() / 300) * 2, s.width * k, s.height * k);
  txt('제주 침공', LW / 2, 40, '#ffcf4a', 'center', 18); txt('프로토타입 · 북쪽 제주시', LW / 2, 58, '#cfc6e6', 'center');
  txt('악당 관광객이 제주를 정복하러 왔다!', LW / 2, 190, '#fff3d0', 'center');
  txt('보스: 삼성혈 삼신인', LW / 2, 206, '#ff9ac0', 'center'); txt(`정복 ${save.clears}회 · 약탈품 ${save.mikan}`, LW / 2, 222, '#ff9d2e', 'center');
  if (Math.floor(performance.now() / 500) % 2) txt('화면을 눌러 시작', LW / 2, 262, '#ffe15a', 'center', 10);
  txt('끌어서 이동 · 공격은 자동 (WASD)', LW / 2, 290, '#a59ccb', 'center');
}

// ---------- 루프 ----------
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (Q.get('bot')) { // 테스트용 자동 조종
    if (G.state === 'levelup') pick(0);
    if (G.state === 'play' && G.logged !== Math.floor(G.t / 15)) { G.logged = Math.floor(G.t / 15); console.log('t', Math.floor(G.t), 'en', G.enemies.length, 'hp', Math.round(G.p.hp), 'lv', G.lv, 'kills', G.kills, G.boss ? 'boss ' + Math.round(G.boss.hp) : ''); }
    if ((G.state === 'win' || G.state === 'lose') && !G.said) { G.said = 1; console.log('END', G.state, G.t.toFixed(1), 'kills', G.kills, 'lv', G.lv); }
  }
  if (G.state === 'play') update(dt);
  else if (G.state === 'win' || G.state === 'lose') G.endT += dt;
  if (G.state === 'title') { G.camX = 0; G.camY = 0; render(); titleUI(); }
  else render();
  requestAnimationFrame(frame);
}
G.camX = 0; G.camY = 0;
(document.fonts && document.fonts.load ? Promise.all(['8px Galmuri9', '10px Galmuri9', '18px Galmuri9'].map(f => document.fonts.load(f, '가나다 0123'))).catch(() => {}) : Promise.resolve()).then(() => requestAnimationFrame(frame));
if (Q.get('auto')) newGame();
if (Q.get('sim')) { // 테스트용: 화면 없이 N초를 먼저 돌려 본다
  const n = (+Q.get('sim')) * 30;
  for (let i = 0; i < n && G.state !== 'win' && G.state !== 'lose'; i++) { if (G.state === 'levelup') pick(0); update(1 / 30); if (i % 450 === 0) console.log('t', Math.floor(G.t), 'en', G.enemies.length, 'hp', Math.round(G.p.hp), 'lv', G.lv, 'kills', G.kills, G.boss ? 'boss ' + Math.round(G.boss.hp) : ''); }
  console.log('SIM END', G.state, G.t.toFixed(1), 'kills', G.kills, 'lv', G.lv, 'hp', Math.round(G.p.hp));
}
