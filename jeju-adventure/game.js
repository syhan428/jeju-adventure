// 제주 어드벤쳐 (정복기) - 프로토타입 v0.2
(() => {
  'use strict';

  const $ = (s) => document.querySelector(s);
  const SAVE_KEY = 'jejuAdventure.v5'; // v5: 사냥 필드와 사냥 훈련 퀘스트가 생겨 새로 시작
  const W = 480, H = 300;
  const BOUNDS = { lonMin: 126.62, lonMax: 126.88, latMin: 33.45, latMax: 33.585 };
  const spotById = Object.fromEntries(SPOTS.map((s) => [s.id, s]));
  spotById.base = BASE;
  spotById.uofn = HOME;

  // ---------- 저장 ----------
  const freshState = () => ({
    started: false,
    explored: {},           // 게임에서 탐험: id -> 날짜
    verified: {},           // 실제 방문(GPS): id -> 날짜
    quest: { index: 0, stage: 'go' }, // go: 탐험하러 가기, report: 가게에 보고
    chapterCleared: false,
    homeFound: false,       // 제주열방대학(첫 베이스)을 찾았는지
    player: null,           // { x, y, at }
    tangerine: 0,
    daily: null,
    playerName: '',         // 프롤로그에서 입력한 주인공 이름
    lv: 1, exp: 0,          // 필드 사냥 레벨
    routes: {},             // 돌파한 필드: routeId -> 날짜
    loop: 1,                // 회차 (올레 19·20코스는 2회차에 열림)
    shards: 0,              // 🗿 하르방 조각 (귀한 재화)
    kills: {},              // 몬스터 도감: type -> 잡은 수
    dexClaimed: {},         // type -> 받은 별 보상 수
    items: {},              // 특산물: id -> 모은 수
    delivered: {},          // 사장님께 처음 보여 드린 특산물
    secrets: {},            // 숨은 상자: routeId -> 날짜
    owned: { wood: 1, red: 1, none: 1 }, // 가진 장비
    equip: { ...START_EQUIP },
  });
  let state = load();
  function load() {
    try { return Object.assign(freshState(), JSON.parse(localStorage.getItem(SAVE_KEY)) || {}); }
    catch { return freshState(); }
  }
  const save = () => localStorage.setItem(SAVE_KEY, JSON.stringify(state));

  // ---------- 유틸 ----------
  const kst = () => {
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false })
      .formatToParts(new Date()).map((x) => [x.type, x.value]));
    return { date: `${p.year}-${p.month}-${p.day}`, hour: +p.hour % 24, minute: +p.minute, month: +p.month };
  };
  const today = () => kst().date;
  function distanceM(a, b) {
    const R = 6371000, rad = Math.PI / 180;
    const dLat = (b.lat - a.lat) * rad, dLon = (b.lon - a.lon) * rad;
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(h));
  }
  const fmtDist = (m) => (m < 1000 ? `${Math.round(m)}m` : `${(m / 1000).toFixed(1)}km`);
  const radiusOf = (s) => (s.cat === 'oreum' ? 300 : 200);
  const project = (lat, lon) => ({
    x: (lon - BOUNDS.lonMin) / (BOUNDS.lonMax - BOUNDS.lonMin) * W,
    y: (BOUNDS.latMax - lat) / (BOUNDS.latMax - BOUNDS.latMin) * H,
  });
  function pos(id) {
    const s = spotById[id], p = project(s.lat, s.lon);
    return { x: p.x + (s.nx || 0), y: p.y + (s.ny || 0) };
  }
  const isExplored = (id) => id === 'base' || (id === 'uofn' ? !!state.homeFound : !!state.explored[id]);
  const neighbors = (id) => EDGES.filter((e) => e.includes(id)).map((e) => (e[0] === id ? e[1] : e[0]));
  // 제주열방대학은 사장님 기본 훈련을 다 마치고 전직 퀘스트를 받아야 길이 열림
  const homeUnlocked = () => state.homeFound || state.quest.index >= MAIN_QUESTS.findIndex((q) => q.id === 'q-home');
  const loopLocked = (id) => (spotById[id]?.loop || 1) > (state.loop || 1);
  const isReachable = (id) => (loopLocked(id) || (id === 'uofn' && !homeUnlocked()) ? false : isExplored(id) || neighbors(id).some((n) => isExplored(n) && !loopLocked(n)));
  // 필드: 두 장소 사이 길마다 사냥터가 있음
  const routeBetween = (a, b) => ROUTES.find((r) => (r.from === a && r.to === b) || (r.from === b && r.to === a));
  function pathTo(from, to) {
    const prev = { [from]: null }, q = [from];
    while (q.length) { const c = q.shift(); if (c === to) break; for (const n of neighbors(c)) if (!(n in prev) && (n === to || isExplored(n)) && !loopLocked(n)) { prev[n] = c; q.push(n); } }
    if (!(to in prev)) return [from, to];
    const path = []; for (let c = to; c !== null; c = prev[c]) path.unshift(c);
    return path;
  }
  const fmtTime = (h) => `${String(Math.floor(h)).padStart(2, '0')}:${h % 1 ? '30' : '00'}`;
  function toast(msg, ms = 2400) {
    const t = $('#toast'); t.textContent = msg; t.hidden = false;
    clearTimeout(toast.timer); toast.timer = setTimeout(() => { t.hidden = true; }, ms);
  }
  const addTangerine = (n) => { state.tangerine += n; };

  // ---------- 비주얼 노벨 ----------
  const vn = { lines: [], i: 0, typing: false, full: '', timer: null, onDone: null, scene: { type: 'beach', hill: true, emerald: true }, caption: '' };
  const vnBg = $('#vn-bg').getContext('2d');
  const vnSprite = $('#vn-sprite').getContext('2d');
  const STORY_BG = {
    city: '서울, 퇴근길', crosswalk: '서울, 퇴근길', headlights: '', white: '', black: '',
    campus: '제주열방대학',
  };
  function sceneFor(bg) {
    if (bg === 'shop') return { scene: { type: 'shop' }, caption: '제주복진' };
    if (bg in STORY_BG) return { scene: { type: bg }, caption: STORY_BG[bg] };
    if (bg && bg.startsWith('spot:')) { const s = spotById[bg.slice(5)]; return { scene: s.scene, caption: s.name }; }
    return { scene: { type: 'beach', hill: true, emerald: true }, caption: '' };
  }
  function playScene(lines, onDone) {
    if (!lines || !lines.length) { onDone && onDone(); return; }
    vn.lines = lines; vn.i = 0; vn.onDone = onDone;
    $('#vn').hidden = false;
    showLine();
  }
  function showLine() {
    const L = vn.lines[vn.i];
    // 휴대폰 알림: 쌓였다가 배경이 바뀌거나 장면이 시작되면 사라짐
    const notifs = $('#vn-notifs');
    if (L.bg || vn.i === 0) notifs.innerHTML = '';
    if (L.bg) { const s = sceneFor(L.bg); vn.scene = s.scene; vn.caption = s.caption; }
    $('#vn-caption').textContent = vn.caption ? '📍 ' + vn.caption : '';
    if (L.who === 'msg') {
      const card = document.createElement('div'); card.className = 'notif';
      card.innerHTML = `<b>💬 ${L.from || '메시지'}</b><span></span>`; card.querySelector('span').textContent = L.text;
      notifs.appendChild(card);
      while (notifs.children.length > 3) notifs.removeChild(notifs.firstChild);
    }
    const stage = $('.vn-scene');
    stage.classList.remove('fx-shake', 'fx-flash', 'fx-buzz', 'fx-shadow', 'fx-eat');
    if (L.fx) { void stage.offsetWidth; stage.classList.add('fx-' + L.fx); }
    // 음식 그림 (흑돼지 샤브샤브)
    const item = $('#vn-item');
    item.hidden = L.show !== 'shabu';
    $('#vn-input').hidden = true; vn.waitInput = false;
    const nameEl = $('#vn-name'), textEl = $('#vn-text');
    textEl.className = L.who === 'sys' ? 'sys' : L.who === 'nar' ? 'nar' : L.who === 'msg' ? 'msg' : '';
    nameEl.textContent = L.who === 'owner' ? OWNER : L.who === 'me' ? (state.playerName || '나') : L.who === 'msg' ? '📱 ' + (L.from || '메시지') : '';
    nameEl.className = 'nametag' + (L.who === 'me' ? ' me' : L.who === 'msg' ? ' msg' : '');
    const showOwner = L.who === 'owner';
    $('#vn-sprite').style.display = showOwner ? 'block' : 'none';
    if (showOwner) ART.drawOwner(vnSprite, L.face);
    vn.full = fillText(L.text); vn.typing = true;
    let n = 0; textEl.textContent = '';
    clearInterval(vn.timer);
    const done = () => { clearInterval(vn.timer); vn.typing = false; if (L.input === 'name') askName(); };
    vn.timer = setInterval(() => {
      n++; textEl.textContent = vn.full.slice(0, n);
      if (n >= vn.full.length) done();
    }, 26);
    vn.finishTyping = done;
  }
  // 대사 속 {이름}, {몬스터} 채우기
  const fillText = (t) => t.replaceAll('{이름}', state.playerName || '용사').replaceAll('{몬스터}', typeof MONSTER_NAME !== 'undefined' ? MONSTER_NAME : '몬스터');
  function askName() {
    vn.waitInput = true;
    const box = $('#vn-input'), inp = $('#vn-name-input');
    box.hidden = false; inp.value = state.playerName || ''; setTimeout(() => inp.focus(), 50);
  }
  function submitName(e) {
    e && e.preventDefault();
    const v = $('#vn-name-input').value.trim().slice(0, 8);
    if (!v) { toast('이름을 적어 주세요'); return; }
    state.playerName = v; save();
    $('#vn-input').hidden = true; vn.waitInput = false;
    vn.i++; if (vn.i >= vn.lines.length) endScene(); else showLine();
  }
  $('#vn-input').addEventListener('submit', submitName);
  $('#vn-input').addEventListener('click', (e) => e.stopPropagation());
  // 샤브샤브 그림: 김이 모락모락 (보일 때만 그림)
  const itemCtx = $('#vn-item-cv').getContext('2d');
  (function itemLoop(t) { if (!$('#vn-item').hidden) ART.drawShabu(itemCtx, t); requestAnimationFrame(itemLoop); })(0);
  // 바위 뒤 그림자 (돌하르방을 닮은 실루엣)
  ART.drawShadowMonster($('#vn-shadow').getContext('2d'));
  function advance() {
    if (vn.waitInput) return;
    if (vn.typing) { $('#vn-text').textContent = vn.full; vn.finishTyping(); return; }
    vn.i++;
    if (vn.i >= vn.lines.length) endScene(); else showLine();
  }
  function endScene() {
    clearInterval(vn.timer);
    $('#vn').hidden = true;
    $('#vn-item').hidden = true; $('#vn-input').hidden = true; vn.waitInput = false;
    $('.vn-scene').classList.remove('fx-shadow', 'fx-eat');
    const cb = vn.onDone; vn.onDone = null;
    cb && cb();
  }
  $('#vn').addEventListener('click', (e) => { if (e.target.id !== 'vn-skip') advance(); });
  $('#vn-skip').addEventListener('click', (e) => {
    e.stopPropagation();
    // 이름을 아직 안 정했는데 건너뛰면, 이름 입력까지만 건너뜀
    const ni = vn.lines.findIndex((l, i) => i >= vn.i && l.input === 'name');
    if (ni >= 0 && !state.playerName) { vn.i = ni; showLine(); $('#vn-text').textContent = vn.full; vn.finishTyping(); return; }
    endScene();
  });
  document.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT') return;
    if (!$('#vn').hidden && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); advance(); }
  });

  // ---------- 지도 ----------
  const MAP = ART.buildMap(W, H, project, SPOTS, BASE, HOME);
  const mapCtx = $('#map').getContext('2d');
  const view = $('#map-view'), world = $('#world');
  const ZOOMS = [0, 2, 3]; // 0 = 화면에 맞추기
  let zoomIdx = 1, scale = 2, cam = { x: 0, y: 0 };
  const edgeAnim = {};
  let selected = null, walk = null;

  function applyCam() {
    const vw = view.clientWidth, vh = view.clientHeight, ww = W * scale, wh = H * scale;
    cam.x = ww <= vw ? (vw - ww) / 2 : Math.min(0, Math.max(vw - ww, cam.x));
    cam.y = wh <= vh ? (vh - wh) / 2 : Math.min(0, Math.max(vh - wh, cam.y));
    world.style.width = ww + 'px'; world.style.height = wh + 'px';
    world.style.transform = `translate(${Math.round(cam.x)}px, ${Math.round(cam.y)}px)`;
  }
  function setZoom(i, focus) {
    zoomIdx = Math.max(0, Math.min(ZOOMS.length - 1, i));
    const f = focus || { x: (view.clientWidth / 2 - cam.x) / scale, y: (view.clientHeight / 2 - cam.y) / scale };
    scale = ZOOMS[zoomIdx] || view.clientWidth / W;
    centerOn(f.x, f.y);
  }
  function centerOn(x, y) { cam.x = view.clientWidth / 2 - x * scale; cam.y = view.clientHeight / 2 - y * scale; applyCam(); }
  $('#zoom-in').onclick = () => setZoom(zoomIdx + 1);
  $('#zoom-out').onclick = () => setZoom(zoomIdx - 1);
  $('#zoom-me').onclick = () => centerOn(state.player.x, state.player.y);
  window.addEventListener('resize', () => setZoom(zoomIdx));

  // 드래그로 지도 이동
  let drag = null, dragged = false;
  view.addEventListener('pointerdown', (e) => {
    if (e.target.closest('.zoom')) return;
    drag = { x: e.clientX, y: e.clientY, cx: cam.x, cy: cam.y }; dragged = false;
  });
  window.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!dragged && Math.hypot(dx, dy) > 5) { dragged = true; view.classList.add('dragging'); hideTip(); }
    if (dragged) { cam.x = drag.cx + dx; cam.y = drag.cy + dy; applyCam(); }
  });
  window.addEventListener('pointerup', () => { drag = null; view.classList.remove('dragging'); });
  view.addEventListener('click', (e) => { if (dragged) { e.stopPropagation(); e.preventDefault(); dragged = false; } }, true);

  function spotState(id) {
    if (state.verified[id]) return 'verified';
    if (state.explored[id]) return 'done';
    return isReachable(id) ? 'open' : 'locked';
  }
  function questTarget() {
    const q = MAIN_QUESTS[state.quest.index];
    if (!q) return null;
    return state.quest.stage === 'report' ? 'base' : q.spot;
  }
  const dailyToday = () => (state.daily && state.daily.date === today() ? state.daily : null);

  function drawMap(t) {
    const ctx = mapCtx;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(MAP.canvas, 0, 0);
    ART.drawMapLife(ctx, MAP, t);
    // 길: 탐험한 곳끼리는 밝은 길, 탐험한 곳에서 이어진 곳은 점선
    EDGES.forEach(([a, b]) => {
      const pa = pos(a), pb = pos(b), ea = isExplored(a), eb = isExplored(b);
      if (ea && eb) {
        const key = a + '-' + b, start = edgeAnim[key];
        const len = ART.plotLine(pa.x, pa.y, pb.x, pb.y, () => {});
        const lim = start ? Math.floor(len * Math.min(1, (t - start) / 1000)) : len;
        ART.plotLine(pa.x, pa.y, pb.x, pb.y, (x, y, i) => {
          if (i > lim || i % 4 === 3) return;
          ctx.fillStyle = '#7a4a2a'; ctx.fillRect(x, y + 1, 1, 1);
          ctx.fillStyle = '#ffe9a8'; ctx.fillRect(x, y, 1, 1);
        });
      } else if (ea || eb) {
        ART.plotLine(pa.x, pa.y, pb.x, pb.y, (x, y, i) => { if (i % 5 < 2) { ctx.fillStyle = 'rgba(255,255,255,.75)'; ctx.fillRect(x, y, 1, 1); } });
      }
    });
    // 표지판
    const daily = dailyToday();
    SPOTS.forEach((s) => {
      const p = pos(s.id);
      ART.signpost(ctx, p.x, p.y, CATEGORIES[s.cat].color, spotState(s.id), t);
    });
    const target = questTarget();
    if (target) { const p = pos(target); ART.exclaim(ctx, p.x, p.y - (target === 'base' ? 4 : 0), t); }
    if (daily) daily.spots.forEach((id) => {
      if (daily.done[id]) return;
      const p = pos(id);
      if (Math.floor(t / 400) % 2) { ctx.fillStyle = '#ffcf4a'; ctx.fillRect(Math.round(p.x) - 5, Math.round(p.y) + 2, 11, 1); }
    });
    // 주인공
    if (walk) {
      const k = Math.min(1, (t - walk.start) / walk.dur);
      const e = k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
      state.player.x = walk.from.x + (walk.to.x - walk.from.x) * e;
      state.player.y = walk.from.y + (walk.to.y - walk.from.y) * e;
      const want = { x: view.clientWidth / 2 - state.player.x * scale, y: view.clientHeight / 2 - state.player.y * scale };
      cam.x += (want.x - cam.x) * 0.12; cam.y += (want.y - cam.y) * 0.12; applyCam();
      if (k >= 1) { const id = walk.id; walk = null; state.player.at = id; save(); arrive(id); }
    }
    ART.hero(ctx, state.player.x, state.player.y + 1, t, !!walk);
  }

  // 클릭 영역 + 툴팁
  function renderHits() {
    const box = $('#hits'); box.innerHTML = '';
    [BASE, HOME, ...SPOTS].forEach((s) => {
      const p = pos(s.id);
      const b = document.createElement('button');
      b.className = 'hit' + (selected === s.id ? ' selected' : '');
      b.style.left = (p.x / W * 100) + '%'; b.style.top = (p.y / H * 100) + '%';
      b.setAttribute('aria-label', s.name);
      const label = document.createElement('span'); label.className = 'label'; label.textContent = s.name;
      b.appendChild(label);
      b.addEventListener('click', () => selectSpot(s.id));
      b.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse' && !drag) showTip(s.id, b); });
      b.addEventListener('pointerleave', hideTip);
      box.appendChild(b);
    });
  }
  function statusText(id) {
    if (id === 'base') return '사장님 가게 · 언제든 돌아올 수 있는 거점';
    if (id === 'uofn') return state.homeFound ? '🏠 첫 번째 베이스' : isReachable('uofn') ? '갈 수 있어요' : '🔒 아직 길이 없어요';
    const st = spotState(id);
    return st === 'verified' ? '★ 현장 인증 완료' : st === 'done' ? '✓ 탐험 완료' : st === 'open' ? '갈 수 있어요' : loopLocked(id) ? '🔒 2회차에 열려요' : '🔒 아직 길이 없어요';
  }
  function showTip(id, el) {
    const s = spotById[id], tip = $('#tooltip');
    const img = id === 'base' ? ART.sceneImage({ type: 'shop' }) : id === 'uofn' ? ART.sceneImage({ type: 'campus' }) : ART.sceneImage(s.scene);
    tip.innerHTML = `<img class="pix" src="${img}" alt=""><b>${s.name}</b>
      ${s.cat ? `<span class="chip" style="background:${CATEGORIES[s.cat].color}">${CATEGORIES[s.cat].label}</span>` : ''}
      <span class="muted">${statusText(id)}</span><br>${s.summary || '복진 사장님이 기다리는 바닷가 가게.'}<br><span class="muted">눌러서 자세히 보기</span>`;
    tip.hidden = false;
    const vr = view.getBoundingClientRect(), r = el.getBoundingClientRect();
    let x = r.left - vr.left + r.width / 2 - 105, y = r.top - vr.top + r.height + 6;
    if (y + tip.offsetHeight > vr.height) y = r.top - vr.top - tip.offsetHeight - 6;
    tip.style.left = Math.max(4, Math.min(vr.width - 214, x)) + 'px';
    tip.style.top = Math.max(4, y) + 'px';
  }
  function hideTip() { $('#tooltip').hidden = true; }

  function selectSpot(id) {
    selected = id; hideTip();
    renderHits(); renderSpotPanel();
  }

  function renderSpotPanel() {
    const panel = $('#spot-panel');
    if (!selected) { panel.innerHTML = '<p class="muted">지도를 끌어서 둘러보고, 장소를 눌러보세요. 길이 이어진 곳만 갈 수 있어요.</p>'; return; }
    const s = spotById[selected], here = state.player.at === s.id;
    if (s.id === 'base') {
      panel.innerHTML = `<img class="pix scene-img" src="${ART.sceneImage({ type: 'shop' })}" alt="">
        <h3>${s.name}</h3><p class="muted">${statusText('base')} (가게 위치는 임시)</p>
        <p>사장님께 퀘스트를 보고하고, 오늘의 코스와 먹을 것을 추천받을 수 있어요.</p>
        <div class="btn-row"><button class="pixel-btn primary" id="btn-go">${here ? '💬 사장님과 이야기' : '🚶 가게로 돌아가기'}</button></div>`;
    } else if (s.id === 'uofn') {
      const open = isReachable('uofn');
      panel.innerHTML = `<img class="pix scene-img" src="${ART.sceneImage({ type: 'campus' })}" alt="">
        <h3>${s.name}</h3><p class="muted">${statusText('uofn')}</p>
        <p>${s.summary}</p>
        <p class="muted">안의 시설은 앞으로 하나씩 열려요. (위치: 조천읍 북흘로, 근사 좌표)</p>
        <div class="btn-row"><button class="pixel-btn primary" id="btn-go" ${open ? '' : 'disabled'}>
          ${!open ? (homeUnlocked() ? '🔒 서우봉을 먼저 탐험' : '🔒 사장님 기본 훈련을 먼저 마치기') : here ? '🏠 들어가서 쉬기' : state.homeFound ? '🚶 베이스로 돌아가기' : '🚶 찾아가기'}</button></div>`;
    } else {
      const cat = CATEGORIES[s.cat], st = spotState(s.id);
      panel.innerHTML = `<img class="pix scene-img" src="${ART.sceneImage(s.scene)}" alt="">
        <span class="chip" style="background:${cat.color}">${cat.label}</span>
        ${state.explored[s.id] ? '<span class="chip ghost">✓ 탐험</span>' : ''}
        ${state.verified[s.id] ? `<span class="chip gold">★ 현장 인증 ${state.verified[s.id]}</span>` : ''}
        <h3>${s.name}</h3>
        <p>${s.desc}</p>
        <ul class="info">
          <li>⏱ 머무는 시간: ${s.info.time}</li>
          <li>🌤 추천: ${s.info.best}</li>
          <li>💡 ${s.info.tip}</li>
        </ul>
        ${s.note ? `<p class="note">※ ${s.note}</p>` : ''}
        ${routeLine(s.id)}
        ${loopLocked(s.id) ? '<p class="note">※ 올레길은 섬 동쪽 끝 1코스부터 차례로 열려요. 19·20코스는 섬을 한 바퀴 돌고 함덕에 다시 올 때(2회차) 열려요.</p>' : ''}
        <div class="btn-row">
          <button class="pixel-btn primary" id="btn-go" ${st === 'locked' ? 'disabled' : ''}>
            ${st === 'locked' ? (loopLocked(s.id) ? '🔒 2회차에 열려요' : '🔒 이어진 곳을 먼저 탐험') : here ? '👀 다시 둘러보기' : state.explored[s.id] ? '🚶 다시 가보기' : '🚶 가보기'}</button>
          ${huntBtn(s.id)}
          <button class="pixel-btn gps" id="btn-gps" ${state.verified[s.id] ? 'disabled' : ''}>
            ${state.verified[s.id] ? '★ 인증 완료' : '📍 현장 인증 (실제 방문)'}</button>
        </div>
        <p class="muted">현장 인증: 실제로 ${radiusOf(s)}m 안에 있을 때 ★ 도장 + 🍊100</p>`;
      const g = $('#btn-gps'); if (g) g.onclick = () => verifyGPS(s.id);
    }
    const go = $('#btn-go'); if (go) go.onclick = () => travel(s.id);
    const hb = $('#btn-hunt'); if (hb) hb.onclick = () => { const r = routeBetween(state.player.at, s.id); if (r) enterField(r, state.player.at, s.id, () => arrive(s.id)); };
  }

  // ---------- 이동과 도착 ----------
  function routeLine(id) {
    const at = state.player.at, path = at ? pathTo(at, id) : [];
    for (let i = 1; i < path.length; i++) {
      const r = routeBetween(path[i - 1], path[i]);
      if (r && !state.routes[r.id]) return `<p class="route-line">🗡 가는 길: <b>${r.name}</b> (${[...new Set(Object.values(r.mobs).map((m) => FIELD.MOBS[m].name))].join(' · ')}${r.boss ? ' · 보스 ' + MONSTER_NAME : ''})</p>`;
    }
    return '';
  }
  function huntBtn(id) {
    const r = state.player.at && routeBetween(state.player.at, id);
    return r && state.routes[r.id] ? `<button class="pixel-btn" id="btn-hunt">🗡 ${r.name} 사냥하며 가기</button>` : '';
  }
  // 필드에 들어가기: 다 지나가면 b에 도착한 것으로 하고 then()
  function enterField(route, a, b, then) {
    const pa = pos(a); state.player.x = pa.x; state.player.y = pa.y; state.player.at = a;
    FIELD.start(route, {
      lv: state.lv, exp: state.exp, cleared: !!state.routes[route.id], firstTime: !Object.keys(state.routes).length,
      look: state.equip, atkBonus: EQUIPS[state.equip.sword].atk || 0, hpBonus: EQUIPS[state.equip.hat].hp || 0, secretOpen: !!state.secrets[route.id],
      onExp: (lv, exp) => { state.lv = lv; state.exp = exp; save(); },
      onTangerine: (n) => { addTangerine(n); save(); },
      onKill: (type) => {
        state.kills[type] = (state.kills[type] || 0) + 1;
        if (type === 'shubar' && gainEquip(BOSS_REWARD.equip)) news.push(`🎁 보스 보상 「${EQUIPS[BOSS_REWARD.equip].name}」! 가방에서 써 보세요.`);
        save();
      },
      onLoot: (id) => {
        const first = !state.items[id];
        state.items[id] = (state.items[id] || 0) + 1;
        if (first) news.push(`📖 특산물 「${SPECIALTIES.find((s) => s.id === id).name}」 등록! 사장님께 보여 드리자.`);
        save(); return first;
      },
      onShard: (n) => { state.shards += n; save(); },
      onSecret: () => { state.secrets[route.id] = today(); save(); },
      onClear: () => { state.routes[route.id] = state.routes[route.id] || today(); const pb = pos(b); state.player.x = pb.x; state.player.y = pb.y; state.player.at = b; save(); renderAll(); centerOn(pb.x, pb.y); then(); flushNews(); },
      onFail: () => { save(); renderAll(); toast('정신을 차려 보니 출발했던 곳이다. 레벨을 올려서 다시 가 보자!', 3000); flushNews(3100); },
      onQuit: () => { save(); renderAll(); flushNews(); },
    });
  }
  // 필드에서 생긴 소식은 필드를 나온 뒤에 차례로 알려 준다
  let news = [];
  function flushNews(delay = 0) {
    const list = news; news = [];
    if (claimable()) list.push('📖 도감에 받을 보상이 있어요!');
    list.forEach((m, i) => setTimeout(() => toast(m, 2600), delay + i * 2700));
  }
  function gainEquip(id) { if (state.owned[id]) return false; state.owned[id] = today(); return true; }

  function travel(id) {
    if (walk || FIELD.active()) return;
    if (id !== 'base' && !isReachable(id)) return;
    if (state.player.at === id) { arrive(id); return; }
    // 가는 길에 아직 돌파하지 않은 필드가 있으면, 그 필드부터 지나간다
    const path = pathTo(state.player.at, id);
    for (let i = 1; i < path.length; i++) {
      const r = routeBetween(path[i - 1], path[i]);
      if (r && !state.routes[r.id]) { const b = path[i]; enterField(r, path[i - 1], b, () => (b === id ? arrive(id) : travel(id))); return; }
    }
    const to = pos(id), from = { x: state.player.x, y: state.player.y };
    const dist = Math.hypot(to.x - from.x, to.y - from.y);
    switchTab('map');
    if (scale < 2) setZoom(1, from);
    walk = { from, to, id, start: performance.now(), dur: Math.max(600, Math.min(2600, dist * 22)) };
    state.player.at = null;
  }

  function arrive(id) {
    renderAll();
    if (id === 'base') { talkToOwner(); return; }
    if (id === 'uofn') { arriveHome(); return; }
    if (!state.explored[id]) explore(id); else revisit(id);
  }

  function arriveHome() {
    const first = !state.homeFound;
    if (first) {
      state.homeFound = true;
      const now = performance.now();
      EDGES.forEach(([a, b]) => { if ((a === 'uofn' || b === 'uofn') && isExplored(a) && isExplored(b)) edgeAnim[a + '-' + b] = now; });
    }
    const lines = [...(first ? HOME_ARRIVE : HOME_REVISIT), ...questProgress('uofn')];
    save();
    playScene(lines, renderAll);
  }

  function markExplored(id) {
    const before = new Set(SPOTS.filter((s) => isReachable(s.id)).map((s) => s.id));
    state.explored[id] = today();
    const now = performance.now();
    EDGES.forEach(([a, b]) => { if ((a === id || b === id) && isExplored(a) && isExplored(b)) edgeAnim[a + '-' + b] = now; });
    return SPOTS.filter((s) => isReachable(s.id) && !before.has(s.id)).map((s) => s.name);
  }

  function explore(id) {
    const s = spotById[id];
    const opened = markExplored(id);
    addTangerine(10);
    const lines = s.feel.map((l, i) => (i === 0 ? { ...l, bg: 'spot:' + id } : l));
    lines.push({ who: 'sys', text: `📖 도감에 「${s.name}」 기록! +10🍊` });
    lines.push(...questProgress(id), ...dailyProgress(id, 'game'));
    if (opened.length) lines.push({ who: 'sys', text: `새로운 길이 열렸다: ${opened.join(', ')}` });
    save();
    playScene(lines, renderAll);
  }

  function revisit(id) {
    const s = spotById[id];
    const lines = [
      { who: 'nar', bg: 'spot:' + id, text: s.feel[s.feel.length - 1].text },
      { who: 'me', text: '다시 와도 좋다. 처음보다 조금 더 익숙해졌다.' },
      ...dailyProgress(id, 'game'),
    ];
    save();
    playScene(lines, renderAll);
  }

  function questProgress(id) {
    const q = MAIN_QUESTS[state.quest.index];
    if (!q || state.quest.stage !== 'go' || q.spot !== id) return [];
    state.quest.stage = 'report';
    return [{ who: 'sys', text: `✅ 「${q.title}」 달성! 가게로 돌아가 사장님께 이야기하자.` }];
  }

  function dailyProgress(id, how) {
    const d = dailyToday();
    if (!d || !d.spots.includes(id) || d.done[id] === 'gps' || (d.done[id] && how === 'game')) return [];
    const first = !d.done[id];
    d.done[id] = how;
    const n = Object.keys(d.done).length, out = [];
    if (first) out.push({ who: 'sys', text: `오늘의 코스 ${n}/${d.spots.length}${how === 'gps' ? ' (실제 방문!)' : ''}` });
    if (first && n === d.spots.length) {
      addTangerine(30);
      out.push({ who: 'sys', text: '🎉 오늘의 코스 완주! +30🍊 가게에 들러 사장님께 자랑하자.' });
    }
    return out;
  }

  // ---------- 현장 인증 (GPS) ----------
  function verifyGPS(id) {
    const s = spotById[id], btn = $('#btn-gps');
    if (!navigator.geolocation) { toast('이 브라우저는 위치를 지원하지 않아요.'); return; }
    btn.disabled = true; btn.textContent = '📍 위치 확인 중…';
    navigator.geolocation.getCurrentPosition((p) => {
      const me = { lat: p.coords.latitude, lon: p.coords.longitude };
      const dist = distanceM(me, s);
      if (dist <= radiusOf(s) + Math.min(100, p.coords.accuracy || 0)) {
        state.verified[id] = today();
        addTangerine(100);
        const opened = state.explored[id] ? [] : markExplored(id);
        const lines = [
          { who: 'nar', bg: 'spot:' + id, text: `화면 속이 아니라, 진짜 ${s.name}에 서 있다.` },
          { who: 'me', text: '직접 와보니 훨씬 좋다. 이 기분은 꼭 남겨둬야지.' },
          { who: 'sys', text: `★ 현장 인증 도장 획득! +100🍊` },
          ...questProgress(id), ...dailyProgress(id, 'gps'),
        ];
        if (opened.length) lines.push({ who: 'sys', text: `새로운 길이 열렸다: ${opened.join(', ')}` });
        save();
        playScene(lines, renderAll);
      } else {
        toast(`아직 ${fmtDist(dist)} 떨어져 있어요. ${radiusOf(s)}m 안에서 다시 눌러주세요.`, 3200);
        renderSpotPanel();
      }
    }, (err) => {
      toast(err.code === 1 ? '위치 권한이 꺼져 있어요. 브라우저 설정에서 허용해 주세요.' : '위치를 못 받았어요. 잠시 후 다시 시도해 주세요.', 3200);
      renderSpotPanel();
    }, { enableHighAccuracy: true, timeout: 12000, maximumAge: 15000 });
  }

  // ---------- 사장님 ----------
  function talkToOwner() {
    const q = MAIN_QUESTS[state.quest.index];
    let lines = [];
    if (q && state.quest.stage === 'report') {
      lines.push(...q.report);
      state.quest.index++; state.quest.stage = 'go';
      const next = MAIN_QUESTS[state.quest.index];
      if (next) lines.push(...next.give, { who: 'sys', text: `메인 퀘스트 「${next.title}」를 받았다!` });
      else if (!state.chapterCleared) { state.chapterCleared = true; lines.push(...CHAPTER_CLEAR); }
    } else {
      lines.push({ who: 'owner', face: 'smile', bg: 'shop', text: '왔어요? 들어와서 좀 쉬다 가요.' });
      if (q) lines.push({ who: 'owner', face: 'basic', text: `지금 부탁한 건 「${q.title}」! ${spotById[q.spot].name}, 기억하지요?` });
    }
    // 처음 모은 특산물을 사장님께 보여 드리기
    for (const sp of SPECIALTIES) {
      if (!state.items[sp.id] || state.delivered[sp.id]) continue;
      state.delivered[sp.id] = today(); state.shards += 1;
      lines.push({ who: 'sys', bg: 'shop', text: `${sp.name}을(를) 사장님께 보여 드렸다.` },
        { who: 'owner', face: 'smile', text: sp.owner },
        { who: 'sys', text: '사장님이 고맙다며 🗿 하르방 조각 1개를 주셨다!' });
    }
    const d = dailyToday();
    if (d && Object.keys(d.done).length === d.spots.length && !d.bragged) {
      d.bragged = true;
      lines.push({ who: 'owner', face: 'surprise', text: '오늘 코스 다 돌았다고요?! 진짜 용사 맞네, 맞아!' });
    }
    save();
    playScene(lines, () => {
      renderAll();
      if (!dailyToday()) getDailyQuest();
    });
  }

  // ---------- 오늘의 코스 + 음식 (실시간 데이터) ----------
  async function fetchJSON(url, ms = 7000) {
    const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), ms);
    try { const r = await fetch(url, { signal: ctl.signal }); if (!r.ok) throw new Error(r.status); return await r.json(); }
    finally { clearTimeout(timer); }
  }
  async function getRealtime() {
    const lat = 33.54, lon = 126.70;
    const [wx, air] = await Promise.allSettled([
      fetchJSON(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,precipitation,weather_code,wind_speed_10m&daily=sunset&wind_speed_unit=ms&timezone=Asia%2FSeoul&forecast_days=1`),
      fetchJSON(`https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat}&longitude=${lon}&current=pm10,pm2_5&timezone=Asia%2FSeoul`),
    ]);
    const out = { at: kst() };
    if (wx.status === 'fulfilled') {
      const c = wx.value.current, code = c.weather_code;
      Object.assign(out, {
        temp: Math.round(c.temperature_2m), wind: Math.round(c.wind_speed_10m * 10) / 10,
        rain: c.precipitation > 0.1 || (code >= 51 && code <= 67) || (code >= 80 && code <= 82) || code >= 95,
        snow: (code >= 71 && code <= 77) || code === 85 || code === 86,
        cloudy: code === 3 || code === 45 || code === 48,
        sunset: (wx.value.daily.sunset[0] || '').slice(11, 16),
      });
    }
    if (air.status === 'fulfilled' && air.value.current) out.pm10 = Math.round(air.value.current.pm10);
    return out;
  }
  const pmLabel = (v) => (v <= 30 ? '좋음' : v <= 80 ? '보통' : v <= 150 ? '나쁨' : '매우 나쁨');

  function pickFood(slot, rt, used, seed) {
    const cold = rt.temp !== undefined && (rt.temp < 12 || rt.rain || rt.snow), hot = rt.temp !== undefined && rt.temp > 25;
    const cands = FOODS.filter((f) => f.slots.includes(slot) && (!f.months || f.months.includes(rt.at.month)) && !used.has(f.name));
    if (!cands.length) return null;
    const score = (f, i) => (f.warm && cold ? 2 : 0) + (f.cool && hot ? 2 : 0) + (f.months ? 1 : 0) + ((seed * (i + 7)) % 10) / 10;
    const best = cands.map((f, i) => [f, score(f, i)]).sort((a, b) => b[1] - a[1])[0][0];
    used.add(best.name);
    return best;
  }

  function buildDaily(rt) {
    const { hour, month, date } = rt.at;
    const seed = date.split('-').reduce((a, b) => a + +b, 0);
    const wet = rt.rain || rt.snow, windy = rt.wind >= 7, hazy = rt.pm10 > 80;
    const sunsetH = rt.sunset ? +rt.sunset.slice(0, 2) + (+rt.sunset.slice(3, 5) >= 30 ? 0.5 : 0) : (month >= 4 && month <= 9 ? 19.5 : 17.5);
    let start = hour < 6 ? 9 : Math.max(9, hour + 1);
    const evening = start >= 19;
    if (evening) start = 19;
    const count = evening ? 1 : Math.max(1, Math.min(3, Math.floor((sunsetH + 1 - start) / 1.8)));

    // 장소 고르기
    let pool = SPOTS.filter((s) => !state.verified[s.id] && !loopLocked(s.id));
    if (pool.length < count) pool = SPOTS.filter((s) => !loopLocked(s.id));
    if (wet || windy || hazy) pool = pool.filter((s) => s.cat !== 'oreum');
    if (wet) { const f = pool.filter((s) => s.cat === 'forest'); if (f.length >= count) pool = f; }
    if (evening) { const sea = pool.filter((s) => s.cat === 'sea'); if (sea.length) pool = sea; }
    pool.sort((a, b) => (state.explored[a.id] ? 1 : 0) - (state.explored[b.id] ? 1 : 0)); // 안 가본 곳 먼저
    const course = [];
    let cur = BASE;
    const candidates = pool.slice(0, Math.max(count + 3, 5));
    while (course.length < count && candidates.length) {
      candidates.sort((a, b) => distanceM(cur, a) - distanceM(cur, b));
      cur = candidates.shift(); course.push(cur);
    }
    let sunsetSpot = null;
    if (!wet && !evening) {
      const i = course.findIndex((s) => s.cat === 'sea');
      if (i >= 0) { sunsetSpot = course.splice(i, 1)[0]; course.push(sunsetSpot); }
    }

    // 일정표 (장소 + 식사)
    const used = new Set(), plan = [];
    const meal = (time, slot, label) => { const f = pickFood(slot, rt, used, seed + time); if (f) plan.push({ time, kind: 'food', label, food: f }); };
    let tcur = start;
    if (!evening && hour < 10) meal(tcur - 0.5 < 8 ? 8.5 : tcur - 0.5, 'breakfast', '아침');
    course.forEach((s, i) => {
      if (tcur >= 11.5 && !plan.some((p) => p.label === '점심') && tcur <= 14) { meal(12, 'lunch', '점심'); tcur = Math.max(tcur, 13); }
      if (sunsetSpot === s && sunsetH - 1 > tcur) tcur = sunsetH - 1;
      plan.push({ time: tcur, kind: 'spot', id: s.id });
      tcur += 1.5;
      if (i === 0 && tcur >= 14.5 && tcur <= 16 && course.length > 1) { meal(15, 'snack', '간식'); }
    });
    if (!plan.some((p) => p.label === '점심') && start <= 12 && !evening) meal(12, 'lunch', '점심');
    meal(Math.max(18, Math.min(20, Math.ceil(tcur))), 'dinner', '저녁');
    plan.sort((a, b) => a.time - b.time);

    // 사장님 대사
    const lines = [{ who: 'owner', face: 'basic', bg: 'shop', text: '자, 오늘의 코스! 잠깐만, 하늘부터 좀 보고…' }];
    const parts = [];
    if (rt.temp !== undefined) {
      parts.push(`지금 함덕은 ${rt.temp}도, 바람 ${rt.wind}m/s${rt.rain ? ', 비가 와요' : ''}${rt.snow ? ', 눈이 날려요' : ''}`);
      if (rt.pm10 !== undefined) parts.push(`미세먼지는 ${pmLabel(rt.pm10)}`);
      lines.push({ who: 'owner', face: 'basic', text: parts.join('. ') + '.' });
      if (wet) lines.push({ who: 'owner', face: 'basic', text: '이런 날엔 숲이 최고라. 비 오면 숲 냄새가 진해지고, 오름은 미끄러우니까 오늘은 쉬고!' });
      else if (windy) lines.push({ who: 'owner', face: 'surprise', text: '바람이 쎄다! 오름 꼭대기는 날아가니까 오늘은 낮은 데로 다녀요.' });
      else if (hazy) lines.push({ who: 'owner', face: 'basic', text: '먼지가 껴서 오름 올라가도 멀리 안 보일 거라. 오늘은 바다랑 숲 쪽으로!' });
      else lines.push({ who: 'owner', face: 'smile', text: '날 좋다! 이런 날은 무조건 나가야지.' });
    } else {
      lines.push({ who: 'owner', face: 'surprise', text: '어라, 오늘은 하늘이 잘 안 보이네. 내 감으로 골라줄게요!' });
    }
    if (evening) lines.push({ who: 'owner', face: 'basic', text: '오늘은 벌써 저녁이니까, 가까운 바다 한 바퀴만 걷고 맛있는 거 먹어요.' });
    lines.push({ who: 'owner', face: 'smile', text: `오늘 코스는 ${course.map((s) => s.name).join(' → ')}!` });
    plan.filter((p) => p.kind === 'food').forEach((p) => {
      lines.push({ who: 'owner', face: p.label === '저녁' ? 'smile' : 'basic', text: `${p.label}은 ${p.food.name}! ${p.food.line}` });
    });
    if (sunsetSpot && rt.sunset) lines.push({ who: 'owner', face: 'basic', text: `해는 ${rt.sunset}에 져요. 마지막은 ${sunsetSpot.name}에서 노을 보고 와요.` });
    lines.push({ who: 'owner', face: 'smile', text: '진짜로 다녀오면 현장 인증 꼭 하고! 다녀와서 얘기도 해 주고!' });
    lines.push({ who: 'sys', text: '오늘의 코스를 받았다! 퀘스트 탭에서 일정을 볼 수 있어요.' });

    const summary = rt.temp !== undefined
      ? `🌡 ${rt.temp}℃ · 💨 ${rt.wind}m/s${rt.rain ? ' · 🌧 비' : ''}${rt.snow ? ' · ❄ 눈' : ''}${rt.pm10 !== undefined ? ` · 😷 미세먼지 ${pmLabel(rt.pm10)}(${rt.pm10})` : ''}${rt.sunset ? ` · 🌇 일몰 ${rt.sunset}` : ''}`
      : '실시간 날씨를 받지 못했어요';
    return {
      date, spots: course.map((s) => s.id), done: {}, plan, lines,
      summary, updated: `${String(hour).padStart(2, '0')}:${String(rt.at.minute).padStart(2, '0')} 기준 · Open-Meteo`,
    };
  }

  async function getDailyQuest() {
    const btn = $('#btn-daily');
    if (btn) { btn.disabled = true; btn.textContent = '사장님이 하늘 보는 중…'; }
    toast('사장님이 오늘 날씨를 확인하는 중…');
    let rt;
    try { rt = await getRealtime(); } catch { rt = { at: kst() }; }
    state.daily = buildDaily(rt);
    save(); renderAll();
    playScene(state.daily.lines, renderAll);
  }

  // ---------- 화면 그리기 ----------
  function renderQuest() {
    const q = MAIN_QUESTS[state.quest.index];
    let html = '<h2>메인 퀘스트</h2>';
    if (q) {
      const report = state.quest.stage === 'report';
      html += `<h3>${q.title}</h3>
        <p>${report ? '✅ 달성! <span class="quest-target">제주복진</span>으로 돌아가 사장님께 이야기하기' : `목표: <span class="quest-target">${spotById[q.spot].name}</span> 탐험하기`}</p>
        <p class="muted">1장 진행 ${state.quest.index}/${MAIN_QUESTS.length}</p>
        <div class="btn-row"><button class="pixel-btn" id="btn-goto">지도에서 보기</button></div>`;
    } else {
      html += '<h3>1장 클리어!</h3><p class="muted">동쪽 지역은 계속 자유롭게 탐험할 수 있어요. 다음 지역은 다음 업데이트에서.</p>';
    }
    $('#quest-main').innerHTML = html;
    const g = $('#btn-goto');
    if (g) g.onclick = () => { const id = questTarget(); switchTab('map'); const p = pos(id); centerOn(p.x, p.y); selectSpot(id); };

    const d = dailyToday(), box = $('#quest-daily');
    if (d) {
      box.innerHTML = `<h2>오늘의 코스 · ${d.date}</h2>
        <div class="weather-card">${d.summary}<br><span class="muted">${d.updated}</span></div>
        <ul class="plan">${d.plan.map((p) => p.kind === 'spot'
          ? `<li class="${d.done[p.id] ? 'done' : ''}"><span class="time">${fmtTime(p.time)}</span><span class="what">📍 ${spotById[p.id].name}</span><span class="mark">${d.done[p.id] === 'gps' ? '★' : d.done[p.id] ? '✓' : ''}</span></li>`
          : `<li><span class="time">${fmtTime(p.time)}</span><span class="what food">🍴 ${p.label} · ${p.food.name}</span></li>`).join('')}</ul>
        <p class="muted">✓ 게임에서 탐험 · ★ 실제 방문 인증</p>
        <div class="btn-row"><button class="pixel-btn" id="btn-daily-again">사장님 말 다시 듣기</button><button class="pixel-btn" id="btn-daily-refresh">날씨 다시 보고 새로 받기</button></div>`;
      $('#btn-daily-again').onclick = () => playScene(d.lines);
      $('#btn-daily-refresh').onclick = getDailyQuest;
    } else {
      box.innerHTML = `<h2>오늘의 코스</h2>
        <p>사장님이 지금 날씨, 바람, 미세먼지, 일몰 시간을 보고 오늘 갈 곳과 먹을 것을 골라줘요.</p>
        <div class="btn-row"><button class="pixel-btn primary" id="btn-daily">사장님께 오늘의 코스 받기</button></div>`;
      $('#btn-daily').onclick = getDailyQuest;
    }
  }

  // ---------- 도감 (몬스터 · 특산물 · 장소 스탬프 · 숨은 비밀) ----------
  const MOB_ORDER = Object.keys(MOB_DEX);
  const mobName = (t) => (t === 'shubar' ? MONSTER_NAME : FIELD.MOBS[t].name);
  const tiersOf = (t) => (MOB_DEX[t].boss ? [1] : DEX_TIERS);
  function tierReward(t, i) {
    if (MOB_DEX[t].boss) return { tangerine: 50 };
    return [{ tangerine: 20 }, { shards: 1 }, { equip: MOB_DEX[t].hat || MOB_DEX[t].cape }][i];
  }
  const rewardText = (r) => (r.tangerine ? `🍊${r.tangerine}` : r.shards ? `🗿${r.shards}` : `🎁 ${EQUIPS[r.equip].name}`);
  const starsOf = (t) => tiersOf(t).filter((n) => (state.kills[t] || 0) >= n).length;
  const claimable = () => MOB_ORDER.some((t) => starsOf(t) > (state.dexClaimed[t] || 0));
  function claimDex(t) {
    const i = state.dexClaimed[t] || 0;
    if (starsOf(t) <= i) return;
    const r = tierReward(t, i);
    if (r.tangerine) addTangerine(r.tangerine);
    if (r.shards) state.shards += r.shards;
    if (r.equip) gainEquip(r.equip);
    state.dexClaimed[t] = i + 1;
    save(); renderAll();
    toast(`${mobName(t)} ${'★'.repeat(i + 1)} 보상: ${rewardText(r)}!${r.equip ? ' 가방에서 써 보세요.' : ''}`);
  }
  let dexPage = 'mob';
  const iconURL = (draw, w, h) => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; draw(cv.getContext('2d')); return cv.toDataURL(); };
  const mobIcon = {}, mobShadow = {};
  function mobImg(t, known) {
    const cache = known ? mobIcon : mobShadow;
    if (!cache[t]) cache[t] = iconURL((c) => {
      const big = t === 'shubar';
      FIELD.drawMobIcon(c, t, 20, big ? 34 : 22, 0);
      if (!known) { c.globalCompositeOperation = 'source-atop'; c.fillStyle = '#2a2a44'; c.fillRect(0, 0, 40, 40); }
    }, 40, 40);
    return cache[t];
  }
  function dexCounts() {
    const mob = MOB_ORDER.filter((t) => state.kills[t]).length;
    const spec = SPECIALTIES.filter((s) => state.items[s.id]).length;
    const spot = SPOTS.filter((s) => state.explored[s.id] || state.verified[s.id]).length;
    const sec = ROUTES.filter((r) => state.secrets[r.id]).length;
    return { mob, spec, spot, sec, all: mob + spec + spot + sec, max: MOB_ORDER.length + SPECIALTIES.length + SPOTS.length + ROUTES.length };
  }
  function renderDex() {
    const k = dexCounts();
    $('#dex-total').textContent = `${k.all} / ${k.max}`;
    $('#dex-total-bar').style.width = (k.all / k.max * 100) + '%';
    const tabs = [['mob', `몬스터 ${k.mob}/${MOB_ORDER.length}`], ['spec', `특산물 ${k.spec}/${SPECIALTIES.length}`], ['spot', `스탬프 ${k.spot}/${SPOTS.length}`], ['sec', `비밀 ${k.sec}/${ROUTES.length}`]];
    $('#dex-tabs').innerHTML = tabs.map(([id, l]) => `<button class="${dexPage === id ? 'on' : ''}${id === 'mob' && claimable() ? ' dot' : ''}" data-p="${id}">${l}</button>`).join('');
    $('#dex-tabs').querySelectorAll('button').forEach((b) => (b.onclick = () => { dexPage = b.dataset.p; renderDex(); }));
    let html = '';
    if (dexPage === 'mob') {
      html = MOB_ORDER.map((t) => {
        const n = state.kills[t] || 0, tiers = tiersOf(t), st = starsOf(t), got = state.dexClaimed[t] || 0;
        if (!n) return `<div class="dcard locked"><img class="pix" src="${mobImg(t, false)}" alt=""><b>???</b><span class="muted">아직 만나지 못했어요</span></div>`;
        const next = tiers[st], can = st > got;
        const stars = tiers.map((_, i) => `<i class="${i < st ? 'on' : ''}">★</i>`).join('');
        return `<div class="dcard${can ? ' can' : ''}"><img class="pix" src="${mobImg(t, true)}" alt=""><b>${mobName(t)}</b><span class="stars">${stars}</span>
          <span class="muted">${MOB_DEX[t].desc}</span><span class="cnt">잡은 수 ${n}${next ? ` · 다음 ★ ${next}마리` : ' · 완성!'}</span>
          ${can ? `<button class="pixel-btn small primary" data-claim="${t}">보상 받기 ${rewardText(tierReward(t, got))}</button>` : got < tiers.length ? `<span class="muted">다음 보상: ${rewardText(tierReward(t, got))}</span>` : '<span class="muted">보상을 모두 받았어요</span>'}</div>`;
      }).join('');
    } else if (dexPage === 'spec') {
      html = SPECIALTIES.map((s) => {
        const n = state.items[s.id] || 0;
        const where = s.secret ? '숨은 상자에서 나와요' : `${mobName(s.mob)}이(가) ${s.rate >= 1 ? '꼭' : '가끔'} 떨어뜨려요`;
        const sw = `<span class="swatch" style="background:${n ? s.col : '#2a2a44'}"></span>`;
        return n
          ? `<div class="dcard">${sw}<b>${s.name}</b><span class="muted">${s.desc}</span><span class="cnt">모은 수 ${n}${state.delivered[s.id] ? ' · 사장님께 보여 드림 ✓' : ' · 사장님께 보여 드리면 🗿1'}</span></div>`
          : `<div class="dcard locked">${sw}<b>???</b><span class="muted">힌트: ${where}</span></div>`;
      }).join('');
    } else if (dexPage === 'spot') {
      html = SPOTS.map((s) => {
        const cat = CATEGORIES[s.cat], ex = state.explored[s.id], vf = state.verified[s.id];
        return ex || vf
          ? `<div class="card done"><img class="pix" src="${ART.sceneImage(s.scene)}" alt=""><span class="chip" style="background:${cat.color}">${cat.label}</span>${vf ? '<span class="chip gold">★ 현장</span>' : ''}<b>${s.name}</b>${s.summary}</div>`
          : `<div class="card locked"><img class="pix" src="${ART.sceneImage(s.scene)}" alt=""><span class="chip" style="background:${cat.color}">${cat.label}</span><b>???</b><span class="muted">아직 탐험하지 않은 곳</span></div>`;
      }).join('');
    } else {
      html = ROUTES.map((r) => state.secrets[r.id]
        ? `<div class="dcard"><span class="swatch chest open"></span><b>${r.name}의 숨은 상자</b><span class="muted">${r.area} · ${r.no}</span><span class="cnt">찾은 날 ${state.secrets[r.id]}</span></div>`
        : `<div class="dcard locked"><span class="swatch chest"></span><b>???</b><span class="muted">「${r.name}」 어딘가 구석에 숨어 있어요</span></div>`).join('');
    }
    $('#dex-grid').className = dexPage === 'spot' ? 'grid-spot' : 'grid-dex';
    $('#dex-grid').innerHTML = html;
    $('#dex-grid').querySelectorAll('[data-claim]').forEach((b) => (b.onclick = () => claimDex(b.dataset.claim)));
  }

  // ---------- 가방 (옷장 · 가게 · 뽑기) ----------
  let bagPage = 'wear';
  const SLOT_NAME = { hat: '모자', cape: '망토', sword: '칼' };
  const statText = (e) => (e.atk ? `공격 +${e.atk}` : e.hp ? `체력 +${e.hp}` : e.slot === 'cape' ? '모양' : '기본');
  const FROM_TEXT = { start: '처음부터', shop: '가게', dex: '몬스터 도감 ★★★', boss: '보스 처치', gacha: '뽑기' };
  const lookWith = (id) => ({ ...state.equip, [EQUIPS[id].slot]: id });
  const heroImg = (look, dir = 'down') => iconURL((c) => FIELD.drawHeroIcon(c, look, 14, 26, dir), 28, 30);
  function itemCard(id, extra) {
    const e = EQUIPS[id], on = state.equip[e.slot] === id;
    return `<div class="icard${on ? ' on' : ''}" data-id="${id}"><img class="pix" src="${heroImg(lookWith(id), e.slot === 'cape' ? 'up' : 'down')}" alt=""><b>${e.name}</b><span class="muted">${SLOT_NAME[e.slot]} · ${statText(e)}</span>${extra || ''}</div>`;
  }
  function renderBag() {
    const atk = 1 + Math.floor((state.lv - 1) / 3) + (EQUIPS[state.equip.sword].atk || 0);
    const hp = Math.min(12, Math.min(10, 4 + state.lv) + (EQUIPS[state.equip.hat].hp || 0));
    $('#bag-hero').innerHTML = ['down', 'left', 'up'].map((d) => `<img class="pix" src="${heroImg(state.equip, d)}" alt="">`).join('');
    $('#bag-stats').innerHTML = `<b>${state.playerName || '용사'}</b> Lv.${state.lv}<br>⚔ 공격 ${atk} · ❤ 체력 ${hp}칸<br>🍊 ${state.tangerine} · 🗿 ${state.shards}`;
    const tabs = [['wear', '옷장'], ['shop', '사장님 가게'], ['gacha', '하르방 뽑기']];
    $('#bag-tabs').innerHTML = tabs.map(([id, l]) => `<button class="${bagPage === id ? 'on' : ''}" data-p="${id}">${l}</button>`).join('');
    $('#bag-tabs').querySelectorAll('button').forEach((b) => (b.onclick = () => { bagPage = b.dataset.p; renderBag(); }));
    const box = $('#bag-body');
    if (bagPage === 'wear') {
      box.innerHTML = ['sword', 'hat', 'cape'].map((slot) => {
        const ids = Object.keys(EQUIPS).filter((id) => EQUIPS[id].slot === slot);
        const mine = ids.filter((id) => state.owned[id]);
        return `<h3>${SLOT_NAME[slot]} <span class="muted">${mine.length}/${ids.length}</span></h3><div class="grid-items">${
          ids.map((id) => (state.owned[id] ? itemCard(id, state.equip[EQUIPS[id].slot] === id ? '<span class="tag">입는 중</span>' : '')
            : `<div class="icard locked"><span class="q">?</span><b>???</b><span class="muted">${FROM_TEXT[EQUIPS[id].from]}</span></div>`)).join('')}</div>`;
      }).join('');
      box.querySelectorAll('.icard[data-id]').forEach((el) => (el.onclick = () => {
        const id = el.dataset.id; state.equip[EQUIPS[id].slot] = id; save(); renderAll(); toast(`${EQUIPS[id].name} 장착!`, 1400);
      }));
    } else if (bagPage === 'shop') {
      const ids = Object.keys(EQUIPS).filter((id) => EQUIPS[id].from === 'shop');
      box.innerHTML = `<p class="muted">사장님: "사냥하다 모은 귤로 사 가요. 제주 사람은 귤이 돈이라!"</p><div class="grid-items">${ids.map((id) => {
        const own = state.owned[id], p = EQUIPS[id].price;
        return itemCard(id, own ? '<span class="tag">가지고 있음</span>' : `<button class="pixel-btn small${state.tangerine >= p ? ' primary' : ''}" data-buy="${id}">🍊 ${p}</button>`);
      }).join('')}</div>`;
      box.querySelectorAll('[data-buy]').forEach((b) => (b.onclick = (ev) => {
        ev.stopPropagation();
        const id = b.dataset.buy, p = EQUIPS[id].price;
        if (state.tangerine < p) { toast(`귤이 ${p - state.tangerine}개 모자라요. 사냥하러 가 볼까요?`); return; }
        state.tangerine -= p; gainEquip(id); state.equip[EQUIPS[id].slot] = id; save(); renderAll();
        toast(`${EQUIPS[id].name}을(를) 샀다! 바로 입었어요.`);
      }));
    } else {
      box.innerHTML = `<div class="gacha"><div id="gacha-stage"><canvas id="gacha-cv" width="32" height="32"></canvas><p id="gacha-msg">하르방 조각 ${GACHA_COST}개를 넣으면<br>돌하르방이 선물을 하나 줘요.</p></div>
        <button class="pixel-btn primary" id="btn-gacha"${state.shards < GACHA_COST ? ' disabled' : ''}>🗿 ${GACHA_COST}개로 뽑기 (가진 조각 ${state.shards})</button>
        <p class="muted">이미 가진 걸 뽑으면 🍊${GACHA_DUP_REFUND}으로 바꿔 줘요.</p></div>
        <h3>뽑기에서 나오는 것</h3><div class="grid-items">${GACHA_POOL.map((id) => (state.owned[id] ? itemCard(id, '<span class="tag">가지고 있음</span>') : `<div class="icard locked"><span class="q">?</span><b>${EQUIPS[id].name}</b><span class="muted">${SLOT_NAME[EQUIPS[id].slot]}</span></div>`)).join('')}</div>`;
      drawGachaStatue(0);
      $('#btn-gacha').onclick = pullGacha;
    }
  }
  function drawGachaStatue(shake) {
    const cv = $('#gacha-cv'); if (!cv) return;
    const c = cv.getContext("2d"); c.clearRect(0, 0, 32, 32);
    FIELD.drawMobIcon(c, "kid", 16 + shake, 24, 0);
  }
  function pullGacha() {
    if (state.shards < GACHA_COST) return;
    state.shards -= GACHA_COST;
    const id = GACHA_POOL[Math.floor(Math.random() * GACHA_POOL.length)];
    const dup = !gainEquip(id);
    if (dup) addTangerine(GACHA_DUP_REFUND);
    save();
    const btn = $('#btn-gacha'); btn.disabled = true;
    $('#gacha-msg').innerHTML = '두근두근…';
    let k = 0;
    const iv = setInterval(() => {
      drawGachaStatue(k % 2 ? 2 : -2); k++;
      if (k < 12) return;
      clearInterval(iv);
      const e = EQUIPS[id];
      $('#gacha-stage').innerHTML = `<img class="pix gacha-got" src="${heroImg(lookWith(id), e.slot === 'cape' ? 'up' : 'down')}" alt=""><p id="gacha-msg">${dup ? `「${e.name}」… 이미 있다! 🍊${GACHA_DUP_REFUND}으로 바꿨어요.` : `✨ NEW! 「${e.name}」 (${SLOT_NAME[e.slot]} · ${statText(e)})`}</p>`;
      setTimeout(() => { renderAll(); }, 1800);
    }, 90);
  }

  function renderAll() {
    const n = Object.keys(state.explored).length, v = Object.keys(state.verified).length;
    $('#progress-text').textContent = `탐험 ${n}/${SPOTS.length} · ★${v}`;
    $('#tangerine').textContent = `Lv.${state.lv} · 🍊 ${state.tangerine} · 🗿 ${state.shards}`;
    $('#progress-bar').style.width = (n / SPOTS.length * 100) + '%';
    document.querySelector('.tabbar [data-tab="dex"]').classList.toggle('dot', claimable());
    ART.setCape(EQUIPS[state.equip.cape].cape);
    renderHits(); renderSpotPanel(); renderQuest(); renderDex(); renderBag();
  }

  function switchTab(name) {
    document.querySelectorAll('.tab').forEach((t) => t.classList.toggle('active', t.id === 'tab-' + name));
    document.querySelectorAll('.tabbar button').forEach((b) => b.classList.toggle('active', b.dataset.tab === name));
    if (name === 'map') requestAnimationFrame(applyCam);
  }
  document.querySelectorAll('.tabbar button').forEach((b) => b.addEventListener('click', () => switchTab(b.dataset.tab)));

  $('#btn-gps-test').addEventListener('click', () => {
    const st = $('#gps-status');
    if (!navigator.geolocation) { st.textContent = '이 브라우저는 위치를 지원하지 않아요.'; return; }
    st.textContent = '위치 확인 중…';
    navigator.geolocation.getCurrentPosition((p) => {
      const me = { lat: p.coords.latitude, lon: p.coords.longitude };
      const near = SPOTS.map((s) => [s, distanceM(me, s)]).sort((a, b) => a[1] - b[1])[0];
      st.textContent = `위치 OK (오차 약 ${Math.round(p.coords.accuracy)}m). 가장 가까운 명소: ${near[0].name}, ${fmtDist(near[1])}`;
    }, (err) => { st.textContent = '위치를 못 받았어요: ' + err.message; }, { enableHighAccuracy: true, timeout: 12000 });
  });
  $('#btn-reset').addEventListener('click', () => {
    if (!confirm('진행 기록을 모두 지우고 처음부터 시작할까요?')) return;
    localStorage.removeItem(SAVE_KEY); location.reload();
  });

  // ---------- 시작 ----------
  const titleCtx = $('#title-cv').getContext('2d');
  function loop(t) {
    if ($('#title-screen').classList.contains('active')) TITLE_ART.draw(titleCtx, t);
    if (!$('#vn').hidden) ART.drawScene(vnBg, vn.scene, t);
    else if (!FIELD.active() && $('#game-screen').classList.contains('active') && $('#tab-map').classList.contains('active')) drawMap(t);
    requestAnimationFrame(loop);
  }

  function enterGame() {
    $('#title-screen').classList.remove('active');
    $('#game-screen').classList.add('active');
    if (!state.player) { const b = pos('base'); state.player = { x: b.x, y: b.y, at: 'base' }; }
    scale = ZOOMS[zoomIdx];
    centerOn(state.player.x, state.player.y);
    renderAll();
  }

  // 게임 시작: 기록이 있으면 이어서, 없으면 새로 시작
  $('#btn-play').addEventListener('click', () => { if (state.started) enterGame(); else startNewGame(); });
  $('#btn-settings').addEventListener('click', () => { $('#title-panel').hidden = false; });
  $('#btn-panel-close').addEventListener('click', () => { $('#title-panel').hidden = true; });
  let toastTimer = 0;
  $('#btn-quit').addEventListener('click', () => {
    const el = $('#title-toast');
    el.textContent = '브라우저 탭을 닫으면 종료돼요. 기록은 자동 저장!';
    el.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => { el.hidden = true; }, 2200);
  });
  $('#btn-start').addEventListener('click', () => {
    if (state.started && !confirm('새로 시작하면 기존 기록이 지워져요. 계속할까요?')) return;
    $('#title-panel').hidden = true;
    startNewGame();
  });
  function startNewGame() {
    state = freshState();
    save();
    enterGame();
    const q = MAIN_QUESTS[0];
    playScene([...PROLOGUE, ...q.give, { who: 'sys', text: `메인 퀘스트 「${q.title}」를 받았다!` }], () => {
      state.started = true; save();
      const p = pos(q.spot); centerOn(p.x, p.y); selectSpot(q.spot);
    });
  }
  requestAnimationFrame(loop);
})();
