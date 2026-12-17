// 미니게임: 다랑쉬오름 오르기
// 계단을 저절로 오른다. 왼쪽·오른쪽(3줄)으로 피해 굴러떨어지는 돌을 피하고 귤을 줍는다. 하트 3개, 정상까지 약 50초.
// MINIGAME.start(route, { onClear(tangerines), onFail(), onQuit() })
const MINIGAME = (() => {
  'use strict';
  const VW = 180, VH = 320, O = '#1a1426';
  const LANES = [54, 90, 126];
  const GOAL = 1500; // 오를 거리 (px)
  let G = null, root = null, cv = null, ctx = null;
  const R = (x, y, w, h, col) => { ctx.fillStyle = col; ctx.fillRect(Math.round(x), Math.round(y), w, h); };
  const hash = (x, y) => { let h = (x * 374761393 + y * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

  function makeDom() {
    if (root) return;
    root = document.createElement('div');
    root.id = 'mini';
    root.hidden = true;
    root.innerHTML = `
      <canvas id="mini-cv" width="${VW}" height="${VH}"></canvas>
      <div class="mini-hud">
        <span id="mini-hearts"></span><span id="mini-name">다랑쉬오름</span><button id="mini-quit" class="pixel-btn small">↩ 지도</button>
        <div class="mini-bar"><div id="mini-prog"></div></div>
      </div>
      <div id="mini-msg"></div>
      <div class="mini-pad"><button id="mini-l" class="pixel-btn">◀</button><button id="mini-r" class="pixel-btn">▶</button></div>`;
    document.getElementById('app').appendChild(root);
    cv = root.querySelector('#mini-cv'); ctx = cv.getContext('2d');
    const tapMove = (d) => (e) => { e.preventDefault(); move(d); };
    root.querySelector('#mini-l').addEventListener('pointerdown', tapMove(-1));
    root.querySelector('#mini-r').addEventListener('pointerdown', tapMove(1));
    cv.addEventListener('pointerdown', (e) => { const r = cv.getBoundingClientRect(); move(e.clientX - r.left < r.width / 2 ? -1 : 1); });
    root.querySelector('#mini-quit').addEventListener('click', () => end('quit'));
    document.addEventListener('keydown', (e) => {
      if (!G) return;
      if (e.key === 'ArrowLeft' || e.key === 'a') { e.preventDefault(); move(-1); }
      if (e.key === 'ArrowRight' || e.key === 'd') { e.preventDefault(); move(1); }
    });
  }
  function move(d) {
    if (!G || G.done || G.intro > 0) return;
    G.lane = Math.max(0, Math.min(2, G.lane + d));
  }
  function msg(html, ms) {
    const m = root.querySelector('#mini-msg'); m.innerHTML = html; m.classList.add('show');
    clearTimeout(msg.t); if (ms) msg.t = setTimeout(() => m.classList.remove('show'), ms);
  }

  function start(route, opts) {
    makeDom();
    root.hidden = false;
    G = { opts, route, lane: 1, x: LANES[1], climb: 0, hp: 3, inv: 0, rocks: [], gyul: [], dust: [], spawnT: 1.2, gyulT: 2, got: 0,
      last: performance.now(), done: false, intro: 2.2, shake: 0, step: 0 };
    root.querySelector('#mini-name').textContent = route.name;
    msg('<small>미니게임</small><b>다랑쉬오름 오르기</b><span>◀ ▶ 로 굴러오는 돌을 피해요!</span>', 2200);
    hud();
    requestAnimationFrame(tick);
  }
  function hud() {
    root.querySelector('#mini-hearts').innerHTML = [0, 1, 2].map((i) => `<i class="${i < G.hp ? 'on' : ''}"></i>`).join('');
    root.querySelector('#mini-prog').style.width = Math.min(100, G.climb / GOAL * 100) + '%';
  }
  function end(kind) {
    if (!G || (G.done && kind !== 'go')) return;
    const g = G; G.done = true;
    if (kind === 'quit') { G = null; root.hidden = true; g.opts.onQuit && g.opts.onQuit(); return; }
    if (kind === 'clear') {
      msg(`<small>정상 도착!</small><b>오름의 여왕, 다랑쉬</b><span>🍊 +${g.got}</span>`);
      setTimeout(() => { G = null; root.hidden = true; root.querySelector('#mini-msg').classList.remove('show'); g.opts.onClear && g.opts.onClear(g.got); }, 2600);
    } else {
      msg('<small>앗!</small><b>미끄러졌다…</b><span>숨 고르고 다시 도전!</span>');
      setTimeout(() => { G = null; root.hidden = true; root.querySelector('#mini-msg').classList.remove('show'); g.opts.onFail && g.opts.onFail(); }, 2000);
    }
  }

  function tick(now) {
    if (!G) return;
    const dt = Math.min(0.05, (now - G.last) / 1000); G.last = now;
    update(dt, now);
    draw(now);
    if (G) requestAnimationFrame(tick);
  }
  function update(dt, now) {
    G.x += (LANES[G.lane] - G.x) * Math.min(1, dt * 18);
    G.inv = Math.max(0, G.inv - dt); G.shake = Math.max(0, G.shake - dt);
    if (G.done) return;
    if (G.intro > 0) { G.intro -= dt; return; }
    const k = G.climb / GOAL, speed = 28 + k * 10;
    G.climb += speed * dt; G.step += speed * dt;
    // 돌: 위에서 굴러옴. 그림자로 미리 알려 줌
    G.spawnT -= dt;
    if (G.spawnT <= 0) {
      const lanes = [0, 1, 2].sort(() => Math.random() - 0.5), n = k > 0.55 && Math.random() < 0.45 ? 2 : 1;
      for (let i = 0; i < n; i++) G.rocks.push({ lane: lanes[i], y: -30 - i * 6, v: 70 + k * 70 + Math.random() * 20, big: Math.random() < 0.3 + k * 0.3, rot: 0 });
      G.spawnT = Math.max(0.55, 1.35 - k * 0.8) + Math.random() * 0.3;
    }
    G.gyulT -= dt;
    if (G.gyulT <= 0) { G.gyul.push({ lane: Math.floor(Math.random() * 3), y: -10 }); G.gyulT = 1.6 + Math.random() * 1.4; }
    const py = 250;
    for (const r of G.rocks) {
      r.y += (r.v + speed) * dt; r.rot += dt * 8;
      const hitR = r.big ? 11 : 8;
      if (!r.hit && Math.abs(r.y - py) < hitR && Math.abs(LANES[r.lane] - G.x) < hitR + 2 && G.inv <= 0) {
        r.hit = true; G.hp--; G.inv = 1.1; G.shake = 0.3;
        for (let i = 0; i < 8; i++) G.dust.push({ x: G.x, y: py, vx: (Math.random() - 0.5) * 60, vy: -Math.random() * 50, t: 0.6 });
        hud();
        if (G.hp <= 0) { end('fail'); return; }
      }
    }
    G.rocks = G.rocks.filter((r) => r.y < VH + 30);
    for (const g of G.gyul) {
      g.y += speed * dt;
      if (!g.got && Math.abs(g.y - py) < 10 && Math.abs(LANES[g.lane] - G.x) < 12) { g.got = true; G.got++; }
    }
    G.gyul = G.gyul.filter((g) => !g.got && g.y < VH + 10);
    for (const d of G.dust) { d.x += d.vx * dt; d.y += d.vy * dt; d.vy += 120 * dt; d.t -= dt; }
    G.dust = G.dust.filter((d) => d.t > 0);
    hud();
    if (G.climb >= GOAL) { G.rocks = []; end('clear'); }
  }

  // ---------- 그리기 (16비트) ----------
  function draw(now) {
    const k = Math.min(1, G.climb / GOAL), sx = G.shake > 0 ? Math.round((Math.random() - 0.5) * 4) : 0;
    ctx.save(); ctx.translate(sx, 0);
    // 하늘: 오를수록 넓게 보임
    const sky = ['#7ec8f0', '#9ad6f4', '#b8e4f6', '#d8f0f4'];
    const skyH = 60 + k * 50;
    sky.forEach((c, i) => R(-4, i * skyH / 4, VW + 8, skyH / 4 + 1, c));
    // 멀리 오름들 (구좌 오름군락)
    const far = [[20, 22, 14], [60, 30, 10], [150, 26, 16], [120, 34, 9]];
    far.forEach(([x, w, h]) => { for (let i = -w; i <= w; i++) { const hh = Math.round(h * Math.sqrt(Math.max(0, 1 - (i / w) ** 2))); R(x + i, skyH - hh, 1, hh, '#6a9a7a'); } });
    if (k > 0.7) { const a = (k - 0.7) / 0.3; ctx.globalAlpha = a; R(150, skyH - 18, 10, 18, '#8aa090'); R(146, skyH - 10, 18, 10, '#8aa090'); ctx.globalAlpha = 1; } // 성산일출봉
    // 경사면 (억새 + 풀)
    R(-4, skyH, VW + 8, VH - skyH, '#6aa84a');
    for (let y = Math.floor(skyH); y < VH; y += 3) for (let x = 0; x < VW; x += 3) {
      const wy = Math.floor(y + (G.step % 3)), h = hash(x, Math.floor((y - G.step) / 3));
      if (h < 0.12) R(x, wy, 2, 1, '#4f8a3a'); else if (h > 0.9) R(x, wy, 1, 2, '#e8dcb0');
    }
    // 억새 (양옆, 바람에 흔들림)
    for (let i = 0; i < 14; i++) {
      const side = i % 2, y = ((i * 41 + G.step * 1.0) % (VH - skyH + 20)) + skyH - 10, x = side ? VW - 14 - (i % 3) * 5 : 6 + (i % 3) * 5;
      const sw = Math.round(Math.sin(now / 400 + i) * 2);
      R(x, y, 1, 10, '#b8a070'); R(x + sw, y - 4, 2, 5, '#f4ecd0'); R(x + sw + 1, y - 6, 1, 3, '#ffffff');
    }
    // 나무 계단 (가운데 길)
    R(36, skyH, 108, VH - skyH, '#b8915c');
    R(36, skyH, 2, VH - skyH, '#8a6a3a'); R(142, skyH, 2, VH - skyH, '#8a6a3a');
    for (let y = (G.step % 14) + skyH - 14; y < VH; y += 14) {
      if (y < skyH) continue;
      R(38, y, 104, 3, '#6b4a2f'); R(38, y + 3, 104, 1, '#d8b880');
      R(38, y - 1, 104, 1, O);
    }
    // 밧줄 난간
    for (let y = (G.step % 20) + skyH; y < VH; y += 20) { R(33, y, 3, 6, '#5a3a20'); R(144, y, 3, 6, '#5a3a20'); }
    R(34, skyH, 1, VH - skyH, '#e0c890'); R(145, skyH, 1, VH - skyH, '#e0c890');
    // 정상 (분화구 테두리)이 내려옴
    const topY = (G.climb - GOAL) + 200;
    if (topY > -40) {
      R(0, topY - 30, VW, 34, '#7cbd58');
      for (let i = 0; i < VW; i += 4) R(i, topY - 30 + (i % 8 ? 0 : 1), 3, 2, '#94d06c');
      R(60, topY - 26, 60, 10, '#5a9a40'); R(66, topY - 24, 48, 6, '#3f7a30');
      R(78, topY - 44, 2, 18, '#6b4a2f'); R(80, topY - 44, 14, 9, '#e5534b'); R(80, topY - 44, 14, 1, O);
      ctx.fillStyle = '#ffffff'; ctx.font = 'bold 7px monospace'; ctx.fillText('정상', 82, topY - 37);
    }
    // 그림자 경고 (돌이 올 줄)
    for (const r of G.rocks) if (r.y < 40 && !r.hit) {
      const a = 0.25 + 0.25 * Math.sin(now / 60);
      ctx.fillStyle = `rgba(255,60,60,${a.toFixed(2)})`; ctx.fillRect(LANES[r.lane] - 10, skyH + 2, 20, 4);
    }
    // 귤
    for (const g of G.gyul) {
      const x = LANES[g.lane], y = g.y, b = Math.round(Math.sin(now / 200 + g.lane) * 1);
      R(x - 4, y - 4 + b, 8, 8, O); R(x - 3, y - 3 + b, 6, 6, '#ff9a1f'); R(x - 2, y - 3 + b, 2, 2, '#ffd27a'); R(x - 1, y - 6 + b, 2, 3, '#3f7a30');
    }
    // 주인공 (등 보이며 오름)
    const px = Math.round(G.x), py = 250, f = Math.floor(G.step / 7) % 2;
    if (!(G.inv > 0 && Math.floor(now / 80) % 2)) heroBack(px, py, f);
    // 돌
    for (const r of G.rocks) {
      if (r.hit) continue;
      const s = r.big ? 9 : 6, x = LANES[r.lane], y = r.y;
      ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(x - s, y + s - 1, s * 2, 3);
      for (let yy = -s - 1; yy <= s + 1; yy++) { const w = Math.round(Math.sqrt(Math.max(0, (s + 1) ** 2 - yy * yy))); R(x - w, y + yy, w * 2, 1, O); }
      for (let yy = -s; yy <= s; yy++) { const w = Math.round(Math.sqrt(Math.max(0, s * s - yy * yy))); R(x - w, y + yy, w * 2, 1, yy < -s / 3 ? '#6d6f82' : '#4a4858'); }
      const a = r.rot; R(x + Math.cos(a) * s * 0.5 - 1, y + Math.sin(a) * s * 0.5 - 1, 2, 2, '#2a2836'); R(x - Math.cos(a) * s * 0.4, y - Math.sin(a) * s * 0.4, 2, 1, '#8a8a9a');
    }
    for (const d of G.dust) R(d.x, d.y, 2, 2, '#d8c8a0');
    ctx.restore();
  }
  function heroBack(x, y, f) {
    const cape = (typeof ART !== 'undefined' && ART.capeColors && ART.capeColors()) || ['#c8312b', '#e85046', '#951f1b'];
    const parts = [
      [-4, -16, 8, 6, '#6b3f22'],          // 머리 (뒤통수)
      [-5, -10, 10, 9, cape[0]],           // 망토
      [-4, -10, 3, 7, cape[1]],
      [-3 + (f ? -1 : 1), -1, 2, 4, '#3b3346'], // 다리
      [1 + (f ? 1 : -1), -1, 2, 4, '#3b3346'],
      [-7, -9 + (f ? 1 : -1), 2, 5, '#f2c49b'], [5, -9 + (f ? -1 : 1), 2, 5, '#f2c49b'], // 팔
    ];
    ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.fillRect(x - 5, y + 2, 10, 2);
    parts.forEach(([dx, dy, w, h]) => R(x + dx - 1, y + dy - 1, w + 2, h + 2, O));
    parts.forEach(([dx, dy, w, h, c]) => R(x + dx, y + dy, w, h, c));
    R(x - 5, y - 2, 10, 1, cape[2]);
  }
  return { start, active: () => !!G, _debug: () => G };
})();
