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
  // 예전 저장(열방대학·간사 퀘스트가 있던 판)을 새 퀘스트 순서로 옮김
  if (!state.questV2) {
    const idx = (id) => MAIN_QUESTS.findIndex((q) => q.id === id), oldId = OLD_QUEST_IDS[state.quest.index];
    if (state.started) {
      if (!oldId) state.quest = { index: MAIN_QUESTS.length, stage: 'go' };
      else if (oldId === 'q-home') { state.quest = { index: idx('q-gimnyeong'), stage: 'go' }; state.worldOpen = true; }
      else if (oldId === 'q-final') state.quest = { index: idx('q-boss'), stage: 'report' };
      else state.quest.index = idx(oldId);
    }
    if (state.player && state.player.at === 'uofn') state.player.at = 'base';
    state.questV2 = true;
  }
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
  const isExplored = (id) => id === 'base' || (id === 'uofn' ? homeUnlocked() && !!state.homeFound : !!state.explored[id]);
  const neighbors = (id) => EDGES.filter((e) => e.includes(id)).map((e) => (e[0] === id ? e[1] : e[0]));
  // 제주열방대학은 앞으로 추가할 곳: 지금은 잠가 둠 (지도에는 ???로 보임)
  const homeUnlocked = () => false;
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
    nameEl.textContent = L.who === 'owner' ? OWNER : L.who === 'gansa' ? GANSA : L.who === 'me' ? (state.playerName || '나') : L.who === 'msg' ? '📱 ' + (L.from || '메시지') : '';
    nameEl.className = 'nametag' + (L.who === 'me' ? ' me' : L.who === 'msg' ? ' msg' : '');
    const showOwner = L.who === 'owner' || L.who === 'gansa';
    $('#vn-sprite').style.display = showOwner ? 'block' : 'none';
    if (L.who === 'owner') ART.drawOwner(vnSprite, L.face);
    else if (L.who === 'gansa') ART.drawGansa(vnSprite, L.face);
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

  // ---------- 지도 (2단: 섬 전체 ↔ 마을. worldmap.js) ----------
  let selected = null, walk = null, pendingUnlock = false, pendingChapter = false;
  const worldOpen = () => !!state.worldOpen;
  function spotState(id) {
    if (state.verified[id]) return 'verified';
    if (state.explored[id]) return 'done';
    return isReachable(id) ? 'open' : 'locked';
  }
  // 퀘스트: spots(목표 장소들)를 다 가 보면 달성 → reportAt(보고할 곳)에서 보고
  const questOf = () => MAIN_QUESTS[state.quest.index];
  const spotsOf = (q) => q.spots || [q.spot];
  const reportAt = (q) => q.reportAt || (q.giver === 'gansa' ? 'uofn' : 'base');
  const placeName = (id) => spotById[id].name;
  const reportHint = (q) => (reportAt(q) === 'uofn' ? '제주열방대학 운영처로 돌아가 이용원 간사님께 이야기하자.' : '제주복진으로 돌아가 사장님께 이야기하자.');
  function questTarget() {
    const q = questOf();
    if (!q) return null;
    if (state.quest.stage === 'report') return reportAt(q);
    return spotsOf(q).find((id) => !isExplored(id)) || spotsOf(q)[0];
  }
  const dailyToday = () => (state.daily && state.daily.date === today() && state.daily.places ? state.daily : null);
  const mapActive = () => $('#game-screen').classList.contains('active') && $('#tab-map').classList.contains('active') && !FIELD.active() && !MINIGAME.active();

  WORLDMAP.init({
    view: $('#map-view'), canvas: $('#map'), fade: $('#map-fade'), back: $('#map-back'), place: $('#map-place'),
    zoomIn: $('#zoom-in'), zoomOut: $('#zoom-out'), zoomMe: $('#zoom-me'),
    hooks: {
      active: mapActive,
      worldOpen,
      spotView: (id) => ({
        show: true,
        state: id === 'base' ? 'done' : id === 'uofn' ? 'locked' : spotState(id),
        name: shownName(id),
        quest: questTarget() === id,
      }),
      playerAt: () => (walk ? null : state.player && state.player.at),
      walk: () => (walk ? { from: walk.from, to: walk.id, k: Math.min(1, (performance.now() - walk.start) / walk.dur) } : null),
      cape: () => EQUIPS[state.equip.cape].cape[0],
      questSpot: questTarget,
      onSelect: (id) => { selected = id; renderBubble(); },
      onDouble: (id) => { if (!goLabel(id)) { selected = id; renderBubble(); toast('🔒 아직 갈 수 없어요'); return; } travel(id); },
      onLockedVillage: (v) => toast(`??? · ${v.ch === 5 ? "최종장" : v.ch + "장"} 지역이에요. 아직 갈 수 없어요!`),
    },
  });
  // 섬 지도가 처음 열릴 때 (열방대학 도착)
  function unlockWorld() {
    pendingUnlock = false;
    switchTab('map');
    setTimeout(async () => {
      await WORLDMAP.openWorld();
      const mv = $('#map-view'); mv.classList.remove('unlock'); void mv.offsetWidth; mv.classList.add('unlock');
      toast('🗺 섬 지도가 열렸다! 마을을 눌러 들어가고, ◀ 제주 전체로 나와요.', 3600);
    }, 250);
  }
  function chapterReveal() {
    pendingChapter = false;
    switchTab('map');
    setTimeout(async () => {
      await WORLDMAP.openWorld(0.01);
      WORLDMAP.setLevel(2, true);
      toast('🌅 2장 「???」 지역이 보이기 시작했다! (준비 중)', 3600);
    }, 250);
  }
  const afterScene = () => { renderAll(); if (pendingUnlock) unlockWorld(); else if (pendingChapter) chapterReveal(); };

  // 아직 모르는 곳(잠긴 곳)은 이름 대신 ???
  const known = (id) => id === 'base' || (id === 'uofn' ? homeUnlocked() : spotState(id) !== 'locked');
  const shownName = (id) => (known(id) ? spotById[id].name : '???');
  function statusText(id) {
    if (id === 'base') return '사장님 가게 · 임시 거처';
    if (id === 'uofn') return '🔒 앞으로 열릴 곳이에요';
    const st = spotState(id);
    return st === 'verified' ? '★ 현장 인증 완료' : st === 'done' ? '✓ 탐험 완료' : st === 'open' ? '갈 수 있어요' : loopLocked(id) ? '🔒 2회차에 열려요' : '🔒 이어진 곳을 먼저 탐험';
  }

  // 장소를 누르면 지도 위에 작은 말풍선, 두 번 누르면 바로 이동
  function goLabel(id) {
    const here = !!state.player && state.player.at === id;
    if (id === 'base') return here ? '💬 이야기' : '🚶 가기';
    if (id === 'uofn') return null;
    const st = spotState(id);
    return st === 'locked' ? null : here ? '👀 둘러보기' : '🚶 가기';
  }
  function renderSpotPanel() {
    const panel = $('#spot-panel'), t = questTarget();
    panel.innerHTML = `<p class="muted small">${worldOpen() ? '마을을 누르면 들어가요. ' : ''}깃발을 누르면 정보, <b>두 번 누르면 바로 이동</b>해요.</p>
      ${t ? `<div class="btn-row"><button class="pixel-btn small" id="btn-target">❗ 목표: ${placeName(t)}</button></div>` : ''}`;
    const bt = $('#btn-target'); if (bt) bt.onclick = () => WORLDMAP.show(t, { select: true });
    renderBubble();
  }
  function renderBubble() {
    const b = $('#bubble');
    if (!selected) { b.hidden = true; return; }
    const s = spotById[selected], id = selected, go = goLabel(id);
    const kn = known(id), cat = s.cat && kn ? CATEGORIES[s.cat] : null;
    const summary = id === 'base' ? '복진 사장님 가게. 당분간 여기가 내 거처. 사장님이 오늘 먹을 것과 갈 곳을 골라줘요.'
      : !kn ? '아직 알려지지 않은 곳이에요.' : (s.summary || '');
    const r = state.player && state.player.at && routeBetween(state.player.at, id);
    b.innerHTML = `<button class="bb-x" id="bb-x" aria-label="닫기">✕</button>
      <b>${shownName(id)}</b>${cat ? ` <span class="chip" style="background:${cat.color}">${cat.label}</span>` : ''}
      <span class="muted">${statusText(id)}${state.verified[id] ? ' · ★인증' : ''}</span>
      <p>${summary}</p>
      ${routeLine(id)}
      <div class="bb-row">
        ${go ? `<button class="pixel-btn small primary" id="bb-go">${go}</button>` : ''}
        ${r && !r.minigame && state.routes[r.id] ? '<button class="pixel-btn small" id="bb-hunt">🗡 사냥하며</button>' : ''}
        ${s.cat && kn && !state.verified[id] ? '<button class="pixel-btn small gps" id="bb-gps">📍 인증</button>' : ''}
      </div>`;
    b.hidden = false;
    $('#bb-x').onclick = () => { selected = null; WORLDMAP.select(null); renderBubble(); };
    const g = $('#bb-go'); if (g) g.onclick = () => travel(id);
    const h = $('#bb-hunt'); if (h) h.onclick = () => enterField(r, state.player.at, id, () => arrive(id));
    const p = $('#bb-gps'); if (p) p.onclick = () => verifyGPS(id);
    placeBubble();
  }
  // 말풍선을 장소 위(자리가 없으면 아래)에 붙임. 지도가 움직이면 따라감
  function placeBubble() {
    const b = $('#bubble');
    if (b.hidden) return;
    const pt = WORLDMAP.screenOf(selected);
    if (!pt) { b.style.visibility = 'hidden'; return; }
    const mv = $('#map-view'), W = mv.clientWidth, H = mv.clientHeight, bw = b.offsetWidth, bh = b.offsetHeight;
    const above = pt.y - 34 - bh > 4;
    const x = Math.max(4, Math.min(W - bw - 4, pt.x - bw / 2)), y = above ? pt.y - 34 - bh : Math.min(H - bh - 4, pt.y + 10);
    b.style.left = x + 'px'; b.style.top = y + 'px'; b.style.visibility = '';
    b.classList.toggle('below', !above);
    b.style.setProperty('--tail', Math.max(10, Math.min(bw - 10, pt.x - x)) + 'px');
  }

  // ---------- 이동과 도착 ----------
  function routeLine(id) {
    const at = state.player.at, path = at ? pathTo(at, id) : [];
    for (let i = 1; i < path.length; i++) {
      const r = routeBetween(path[i - 1], path[i]);
      if (!r || state.routes[r.id]) continue;
      if (r.minigame) return `<p class="route-line">⛰ 가는 길: <b>${r.name}</b> (미니게임 · 굴러오는 돌 피하기)</p>`;
      return `<p class="route-line">🗡 가는 길: <b>${r.name}</b> (${[...new Set(Object.values(r.mobs).map((m) => FIELD.MOBS[m].name))].join(' · ')}${r.boss ? ' · 보스 ' + FIELD.MOBS[r.boss].name : ''})</p>`;
    }
    return '';
  }
  function huntBtn(id) {
    const r = state.player.at && routeBetween(state.player.at, id);
    return r && !r.minigame && state.routes[r.id] ? `<button class="pixel-btn" id="btn-hunt">🗡 ${r.name} 사냥하며 가기</button>` : '';
  }
  // 필드에 들어가기: 다 지나가면 b에 도착한 것으로 하고 then()
  function enterField(route, a, b, then) {
    state.player.at = a;
    const cleared = () => {
      const first = !state.routes[route.id];
      state.routes[route.id] = state.routes[route.id] || today(); state.player.at = b;
      if (first) state.lastCleared = route.id;
      save(); renderAll(); WORLDMAP.show(b, { instant: true }); then(); flushNews();
    };
    if (route.minigame) {
      MINIGAME.start(route, {
        onClear: (n) => {
          addTangerine(n);
          if (!state.routes[route.id]) { state.shards += 1; news.push(`⛰ 정상 기념! 🗿 하르방 조각 +1, 🍊 +${n}`); }
          cleared();
        },
        onFail: () => { save(); renderAll(); toast('미끄러져 내려왔다… 다시 도전해 보자!', 2600); },
        onQuit: () => { save(); renderAll(); },
      });
      return;
    }
    FIELD.start(route, {
      lv: state.lv, exp: state.exp, cleared: !!state.routes[route.id], firstTime: !Object.keys(state.routes).length,
      look: state.equip, atkBonus: EQUIPS[state.equip.sword].atk || 0, hpBonus: EQUIPS[state.equip.hat].hp || 0, secretOpen: !!state.secrets[route.id],
      onExp: (lv, exp) => { state.lv = lv; state.exp = exp; save(); },
      onTangerine: (n) => { addTangerine(n); save(); },
      onKill: (type) => {
        state.kills[type] = (state.kills[type] || 0) + 1;
        const br = BOSS_REWARD[type]; if (br && gainEquip(br.equip)) news.push(`🎁 보스 보상 「${EQUIPS[br.equip].name}」! 가방에서 써 보세요.`);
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
      onClear: cleared,
      onFail: () => { save(); renderAll(); toast('정신을 차려 보니 출발했던 곳이다. 레벨을 올리고 장비를 챙겨서 다시 가 보자!', 3000); flushNews(3100); },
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
    if (walk || FIELD.active() || MINIGAME.active() || WORLDMAP.busy) return;
    if (id !== 'base' && !isReachable(id)) return;
    selected = null; WORLDMAP.select(null); $('#bubble').hidden = true;
    if (state.player.at === id) { arrive(id); return; }
    // 가는 길에 아직 돌파하지 않은 필드가 있으면, 그 필드부터 지나간다
    const path = pathTo(state.player.at, id);
    for (let i = 1; i < path.length; i++) {
      const r = routeBetween(path[i - 1], path[i]);
      if (r && !state.routes[r.id]) { const b = path[i]; enterField(r, path[i - 1], b, () => (b === id ? arrive(id) : travel(id))); return; }
    }
    const from = state.player.at, vf = WORLDMAP.villageOf(from);
    switchTab('map');
    if (vf && vf === WORLDMAP.villageOf(id)) {
      // 같은 마을 안: 지도 위를 걸어감
      WORLDMAP.show(from, { instant: true });
      walk = { from, id, start: performance.now(), dur: 1500 };
    } else {
      // 다른 마을·외딴 명소: 이미 뚫은 길이면 바로 이동
      state.player.at = id; save();
      toast(`🚶 ${placeName(id)}(으)로 이동!`, 1400);
      WORLDMAP.show(id).then(() => setTimeout(() => arrive(id), 350));
    }
  }

  function arrive(id) {
    renderAll();
    if (id === "base") { shopArrive(); return; }
    if (id === 'uofn') { arriveHome(); return; }
    if (!state.explored[id]) explore(id); else revisit(id);
  }

  function arriveHome() {
    const first = !state.homeFound, q = questOf();
    state.homeFound = true;
    const qa = questArrive('uofn');
    let lines;
    if (first && q && q.id === 'q-home') lines = qa; // 첫 도착 장면은 전직 퀘스트 보고에 들어 있음
    else {
      lines = [...(first ? HOME_ARRIVE : qa.length ? [] : HOME_REVISIT), ...qa];
      const cur = questOf();
      if (!qa.length && cur && cur.giver === 'gansa' && state.quest.stage === 'go' && worldOpen()) {
        lines.push({ who: 'gansa', face: 'smile', text: `지금 의뢰는 「${cur.title}」이에요. ${placeName(questTarget())}, 잘 부탁해요!` });
      }
    }
    save();
    playScene(lines, afterScene);
  }

  function markExplored(id) {
    const before = new Set(SPOTS.filter((s) => isReachable(s.id)).map((s) => s.id));
    state.explored[id] = today();
    return SPOTS.filter((s) => isReachable(s.id) && !before.has(s.id)).map((s) => s.name);
  }

  function explore(id) {
    const s = spotById[id];
    const opened = markExplored(id);
    addTangerine(10);
    const lines = s.feel.map((l, i) => (i === 0 ? { ...l, bg: 'spot:' + id } : l));
    if (id === 'manjang' && state.kills.snake) lines.unshift(...SNAKE_AFTER);
    lines.push({ who: 'sys', text: `📖 도감에 「${s.name}」 기록! +10🍊` });
    lines.push(...questArrive(id), ...dailyProgress(id, 'game'));
    if (opened.length) lines.push({ who: 'sys', text: `새로운 길이 열렸다: ${opened.join(', ')}` });
    save();
    playScene(lines, afterScene);
  }

  function revisit(id) {
    const s = spotById[id];
    const lines = [
      { who: 'nar', bg: 'spot:' + id, text: s.feel[s.feel.length - 1].text },
      { who: 'me', text: '다시 와도 좋다. 처음보다 조금 더 익숙해졌다.' },
      ...questArrive(id), ...dailyProgress(id, 'game'),
    ];
    save();
    playScene(lines, afterScene);
  }

  // 장소에 도착했을 때 퀘스트 진행: 목표를 다 돌았으면 달성, 보고할 곳이면 바로 보고
  function questArrive(id) {
    const q = questOf();
    if (!q) return [];
    const out = [];
    if (state.quest.stage === 'go' && spotsOf(q).includes(id) && spotsOf(q).every(isExplored)) {
      state.quest.stage = 'report';
      if (reportAt(q) !== id) out.push({ who: 'sys', text: `✅ 「${q.title}」 달성! ${reportHint(q)}` });
    } else if (state.quest.stage === 'go' && spotsOf(q).includes(id)) {
      const left = spotsOf(q).filter((s) => !isExplored(s)).map(placeName);
      out.push({ who: 'sys', text: `의뢰 진행: 남은 곳 ${left.join(', ')}` });
    }
    if (state.quest.stage === 'report' && reportAt(q) === id) out.push(...finishQuest());
    return out;
  }
  function finishQuest() {
    const q = questOf(), out = [...q.report];
    state.quest.index++; state.quest.stage = 'go';
    if (q.unlockWorld && !state.worldOpen) { state.worldOpen = true; pendingUnlock = true; }
    const next = questOf();
    if (next) out.push(...next.give, { who: 'sys', text: `메인 퀘스트 「${next.title}」를 받았다!` });
    else if (!state.chapterCleared) { state.chapterCleared = true; pendingChapter = true; }
    return out;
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
    const s = spotById[id], btn = $('#bb-gps') || document.createElement('button');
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
          ...questArrive(id), ...dailyProgress(id, 'gps'),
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

  // ---------- 사장님 (가게 = 임시 거처) ----------
  // 가게에 돌아왔을 때 사장님이 먼저 하는 말: 퀘스트 보고, 특산물, 오늘 코스 완주 자랑
  function shopNews() {
    const lines = questArrive('base');
    for (const sp of SPECIALTIES) {
      if (!state.items[sp.id] || state.delivered[sp.id]) continue;
      state.delivered[sp.id] = today(); state.shards += 1;
      lines.push({ who: 'sys', bg: 'shop', text: `${sp.name}을(를) 사장님께 보여 드렸다.` },
        { who: 'owner', face: 'smile', text: sp.owner },
        { who: 'sys', text: '사장님이 고맙다며 🗿 하르방 조각 1개를 주셨다!' });
    }
    const d = dailyToday();
    if (d && d.spots.length && Object.keys(d.done).length === d.spots.length && !d.bragged) {
      d.bragged = true;
      lines.push({ who: 'owner', face: 'surprise', bg: 'shop', text: '오늘 코스 다 돌았다고요?! 진짜 용사 맞네, 맞아!' });
    }
    return lines;
  }
  // 가게 도착: 할 말이 있으면 장면, 없으면 가게 화면만
  function shopArrive() {
    switchTab('home');
    const lines = shopNews();
    save();
    if (lines.length) playScene(lines, afterScene);
    else { renderAll(); toast('🏠 제주복진에 돌아왔다. 사장님을 눌러 보세요!', 1800); }
  }
  // 사장님 → 💬 이야기하기
  function talkToOwner() {
    const q = questOf(), lines = shopNews();
    if (!lines.length) {
      lines.push({ who: 'owner', face: 'smile', bg: 'shop', text: '왔수과? 들어왕 좀 쉬다 갑서.' });
      if (q) lines.push({ who: 'owner', face: 'basic', text: `지금 부탁한 건 「${q.title}」! ${placeName(questTarget())}, 기억하지예?` });
      else lines.push({ who: 'owner', face: 'basic', text: '요새 섬 동쪽에서 이상한 소문이 들려마씸. 준비 단단히 해 둡서.' });
    }
    save();
    playScene(lines, afterScene);
  }
  // 가게 화면의 사장님을 눌렀을 때
  function ownerClicked() {
    if (!state.player || state.player.at !== 'base') { travel('base'); return; }
    const m = $('#owner-menu');
    if (!m.hidden) { m.hidden = true; return; }
    const d = dailyToday();
    m.innerHTML = `<button class="pixel-btn small primary" id="om-reco">🍽 ${d ? '추천 다시 받기' : '오늘 뭐 먹고 어디 갈까?'}</button>
      <button class="pixel-btn small" id="om-talk">💬 이야기하기</button>`;
    m.hidden = false;
    $('#om-reco').onclick = (e) => { e.stopPropagation(); m.hidden = true; getDailyQuest(); };
    $('#om-talk').onclick = (e) => { e.stopPropagation(); m.hidden = true; talkToOwner(); };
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

  function buildDaily(rt, oreums = []) {
    const { hour, month, date } = rt.at;
    const seed = date.split('-').reduce((a, b) => a + +b, 0);
    const wet = rt.rain || rt.snow, windy = rt.wind >= 7, hazy = rt.pm10 > 80;
    const sunsetH = rt.sunset ? +rt.sunset.slice(0, 2) + (+rt.sunset.slice(3, 5) >= 30 ? 0.5 : 0) : (month >= 4 && month <= 9 ? 19.5 : 17.5);
    let start = hour < 6 ? 9 : Math.max(9, hour + 1);
    const evening = start >= 19;
    if (evening) start = 19;
    const count = evening ? 1 : Math.max(1, Math.min(3, Math.floor((sunsetH + 1 - start) / 1.8)));

    // 장소 고르기
    let pool = SPOTS.filter((s) => isReachable(s.id) && !state.verified[s.id]);
    if (pool.length < count) pool = SPOTS.filter((s) => isReachable(s.id));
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
    const lines = [{ who: "owner", face: "basic", bg: "shop", text: "자, 오늘 뭐 먹고 어디 갈지! 잠깐만, 하늘부터 좀 보고…" }];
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
    if (course.length) lines.push({ who: "owner", face: "smile", text: `오늘 코스는 ${course.map((s) => s.name).join(" → ")}!` });
    plan.filter((p) => p.kind === 'food').forEach((p) => {
      lines.push({ who: 'owner', face: p.label === '저녁' ? 'smile' : 'basic', text: `${p.label}은 ${p.food.name}! ${p.food.line}` });
    });
    if (sunsetSpot && rt.sunset) lines.push({ who: 'owner', face: 'basic', text: `해는 ${rt.sunset}에 져요. 마지막은 ${sunsetSpot.name}에서 노을 보고 와요.` });
    // 게임 밖 실제 오름도 하나 (게임 장소가 아직 적어서)
    const realOk = windy || hazy ? [] : oreums.filter((o) => !wet || o.rainOk);
    const real = !evening && realOk.length ? realOk[seed % realOk.length] : null;
    if (real) lines.push({ who: 'owner', face: 'smile', text: `게임 밖에서도 걷고 싶으민 ${real.name}도 좋수다. 대략 ${real.minutes}분이민 올라마씸.` });
    lines.push({ who: 'owner', face: 'smile', text: '진짜로 다녀오면 현장 인증 꼭 하고! 다녀와서 얘기도 해 주고!' });
    lines.push({ who: 'sys', text: '📏 오늘의 추천을 받았다! 가게 화면과 퀘스트 탭에서 볼 수 있어요.' });

    const places = plan.filter((p) => p.kind === 'spot').map((p) => ({ kind: 'game', id: p.id, name: spotById[p.id].name, time: p.time, why: firstSentence(spotById[p.id].summary) }));
    if (real) places.push({ kind: 'real', id: real.id, name: real.name, why: firstSentence(real.intro), needsCheck: real.needsCheck, minutes: real.minutes, difficulty: real.difficulty });
    const foods = plan.filter((p) => p.kind === 'food').map((p) => ({ slot: p.label, name: p.food.name, why: p.food.line, time: p.time }));
    return {
      date, source: 'rule', spots: course.map((s) => s.id), done: {}, lines, places, foods, note: '',
      summary: weatherSummary(rt), updated: updatedText(rt),
    };
  }
  const firstSentence = (t) => (t || '').split(/(?<=[.!?。])\s/)[0];
  const weatherSummary = (rt) => (rt.temp !== undefined
    ? `🌡 ${rt.temp}℃ · 💨 ${rt.wind}m/s${rt.rain ? ' · 🌧 비' : ''}${rt.snow ? ' · ❄ 눈' : ''}${rt.pm10 !== undefined ? ` · 😷 미세먼지 ${pmLabel(rt.pm10)}(${rt.pm10})` : ''}${rt.sunset ? ` · 🌇 일몰 ${rt.sunset}` : ''}`
    : '실시간 날씨를 받지 못했어요');
  const updatedText = (rt) => `${String(rt.at.hour).padStart(2, '0')}:${String(rt.at.minute).padStart(2, '0')} 기준 · Open-Meteo`;

  // AI에게 보낼 오늘의 데이터 (개인 정보는 보내지 않음: 게임 속 이름·레벨·진행만)
  function ownerInput(rt, oreums) {
    const { date, hour, minute, month } = rt.at;
    const wd = '일월화수목금토'[new Date(date + 'T12:00:00+09:00').getUTCDay()];
    const season = [12, 1, 2].includes(month) ? '겨울' : month <= 5 ? '봄' : month <= 8 ? '여름' : '가을';
    return {
      task: 'owner-daily',
      now: { date, weekday: wd, time: `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`, month, season },
      weather: rt.temp === undefined ? null : { temp: rt.temp, wind: rt.wind, rain: !!rt.rain, snow: !!rt.snow, cloudy: !!rt.cloudy, pm10: rt.pm10, sunset: rt.sunset },
      player: {
        name: state.playerName || '용사', lv: state.lv, chapter: document.querySelector('.topbar .chapter').textContent,
        explored: SPOTS.filter((s) => state.explored[s.id]).map((s) => s.name), verified: SPOTS.filter((s) => state.verified[s.id]).map((s) => s.name),
      },
      gameSpots: SPOTS.filter((s) => isReachable(s.id)).map((s) => ({ id: s.id, name: s.name, cat: s.cat, summary: s.summary, explored: !!state.explored[s.id] })),
      realOreums: oreums,
      foodExamples: FOODS.filter((f) => !f.months || f.months.includes(month)).map((f) => f.name),
    };
  }
  function aiDaily(data, rt) {
    const lines = [{ who: 'owner', face: 'basic', bg: 'shop', text: '자, 오늘 뭐 먹고 어디 갈지! 잠깐만, 하늘부터 좀 보고…' },
      ...data.lines.map((l) => ({ who: 'owner', face: l.face, text: l.text })),
      { who: 'sys', text: '🤖 사장님이 오늘의 추천을 골라줬다! 가게 화면과 퀘스트 탭에서 볼 수 있어요.' }];
    return {
      date: rt.at.date, source: 'ai', spots: data.places.filter((p) => p.kind === 'game').map((p) => p.id), done: {},
      lines, places: data.places, foods: data.foods, note: data.note, summary: weatherSummary(rt), updated: updatedText(rt),
    };
  }

  let asking = false;
  async function getDailyQuest() {
    if (asking) return;
    asking = true; renderAll();
    toast('사장님이 하늘 보고 장 본 거 확인하는 중…', 4000);
    let rt;
    try { rt = await getRealtime(); } catch { rt = { at: kst() }; }
    const list = await OWNER_AI.oreums();
    const ai = await OWNER_AI.ask(ownerInput(rt, list));
    const d = ai.ok ? aiDaily(ai.data, rt) : buildDaily(rt, list);
    if (!ai.ok) d.fallbackReason = ai.reason;
    state.daily = d; asking = false;
    save(); renderAll();
    playScene(d.lines, renderAll);
  }

  // 오늘의 추천 카드 (가게 화면·퀘스트 탭 같이 씀)
  function dailyHTML(d) {
    const src = d.source === 'ai' ? '<span class="src ai">🤖 AI가 골랐어요</span>' : `<span class="src">📏 규칙으로 골랐어요${d.fallbackReason ? ` · ${d.fallbackReason}` : ''}</span>`;
    const time = (t) => (t !== undefined ? `<span class="time">${fmtTime(t)}</span>` : '');
    return `<h2>오늘의 추천 · ${d.date}</h2>${src}
      <div class="weather-card">${d.summary}<br><span class="muted">${d.updated}</span></div>
      <h3 class="reco-h">🍴 먹을 것</h3>
      <ul class="plan reco">${d.foods.map((f) => `<li>${time(f.time)}<span class="what food">${f.slot} · ${f.name}<small>${f.why}</small></span></li>`).join('')}</ul>
      <h3 class="reco-h">📍 갈 곳</h3>
      <ul class="plan reco">${d.places.map((p) => p.kind === 'game'
        ? `<li class="${d.done[p.id] ? 'done' : ''}">${time(p.time)}<span class="what">${p.name} <i class="tag">게임</i><small>${p.why}</small></span><span class="mark">${d.done[p.id] === 'gps' ? '★' : d.done[p.id] ? '✓' : ''}</span></li>`
        : `<li><span class="what">${p.name} <i class="tag real">실제 오름</i><small>${p.why}${p.minutes ? ` · 대략 ${p.minutes}분 · ${p.difficulty}` : ''}${p.needsCheck ? ' · 가기 전에 확인해요' : ''}</small></span></li>`).join('')}</ul>
      ${d.note ? `<p class="muted">${d.note}</p>` : ''}
      <p class="muted">✓ 게임에서 탐험 · ★ 실제 방문 인증 · 실제 오름은 게임 밖 추천이에요</p>
      <div class="btn-row"><button class="pixel-btn js-daily-again">사장님 말 다시 듣기</button><button class="pixel-btn js-daily-new">새로 받기</button></div>`;
  }
  function bindDaily(root) {
    const d = dailyToday();
    root.querySelectorAll('.js-daily-again').forEach((b) => (b.onclick = () => d && playScene(d.lines)));
    root.querySelectorAll('.js-daily-new').forEach((b) => { b.disabled = asking; b.onclick = () => (state.player.at === 'base' ? getDailyQuest() : toast('가게에서 사장님께 받을 수 있어요. 🏠 가게로 가 보세요!')); });
  }

  // ---------- 화면 그리기 ----------
  function renderQuest() {
    const q = questOf();
    let html = '<h2>메인 퀘스트</h2>';
    if (q) {
      const report = state.quest.stage === 'report', ra = reportAt(q);
      html += `<h3>${q.title}</h3>
        <p class="muted">의뢰: ${OWNER}</p>
        ${report ? `<p>✅ 달성! <span class="quest-target">${placeName(ra)}</span>에서 사장님께 이야기하기</p>`
          : `<ul class="info">${spotsOf(q).map((id) => `<li>${isExplored(id) && id !== 'base' ? '✓' : '▢'} <span class="quest-target">${placeName(id)}</span> ${id === 'base' ? '가기' : '탐험하기'}</li>`).join('')}</ul>`}
        ${q.id === 'q-boss' && !report ? `<p class="note">⚠ 보스: ${FIELD.MOBS.snake.name} · 권장 Lv.6 · 지금 Lv.${state.lv}</p>` : ''}
        <p class="muted">1장 진행 ${state.quest.index}/${MAIN_QUESTS.length}</p>
        <div class="btn-row"><button class="pixel-btn" id="btn-goto">지도에서 보기</button></div>`;
    } else {
      html += '<h3>🎉 1장 「표류, 함덕」 클리어!</h3><p class="muted">1장 지역은 계속 자유롭게 탐험하고 사냥할 수 있어요. 도감을 채워 보세요! 2장 「???」은 준비 중이에요.</p>';
    }
    $('#quest-main').innerHTML = html;
    const g = $('#btn-goto');
    if (g) g.onclick = () => { const id = questTarget(); switchTab('map'); setTimeout(() => WORLDMAP.show(id, { select: true }), 60); };

    const d = dailyToday(), box = $('#quest-daily');
    box.innerHTML = d ? dailyHTML(d) : `<h2>오늘의 추천</h2>
      <p>가게에서 사장님을 누르면, 오늘 날씨·바람·미세먼지·일몰 시간을 보고 먹을 것과 갈 곳을 골라줘요. 게임 밖 실제 제주 명소도 알려줘요.</p>
      <div class="btn-row"><button class="pixel-btn primary" id="btn-daily">${asking ? '사장님이 고르는 중…' : '🏠 가게로 가서 받기'}</button></div>`;
    if (d) bindDaily(box);
    const bd = $('#btn-daily');
    if (bd) { bd.disabled = asking; bd.onclick = () => (state.player.at === 'base' ? (switchTab('home'), getDailyQuest()) : travel('base')); }
  }

  // ---------- 가게 화면 (임시 거처) ----------
  function renderHome() {
    const at = state.player && state.player.at, here = at === 'base', d = dailyToday(), q = questOf();
    const hint = $('#owner-hint');
    hint.textContent = !here ? '🏠' : asking ? '…' : questTarget() === 'base' ? '!' : !d ? '🍽' : '💬';
    hint.classList.toggle('bang', here && questTarget() === 'base');
    $('#shop-caption').textContent = here ? '📍 제주복진 · 임시 거처' : `📍 제주복진 · 지금은 ${shownName(at)}에 있어요`;
    $('#shop-owner').classList.toggle('away', !here);
    $('#home-panel').innerHTML = `
      <p class="muted small">${here ? (asking ? '사장님이 오늘의 추천을 고르는 중이에요…' : '사장님을 누르면 이야기하거나, 오늘 먹을 것과 갈 곳을 추천받아요.') : '사장님 추천을 받으려면 가게로 돌아와요.'}</p>
      ${here ? '' : '<div class="btn-row"><button class="pixel-btn primary" id="home-return">🚶 가게로 돌아가기</button></div>'}
      <div class="home-menu">
        <button data-go="map"><b>🗺</b>지도<small>탐사하러 가기</small></button>
        <button data-go="quest"><b>📜</b>퀘스트<small>${q ? (questTarget() === 'base' ? '보고하기!' : placeName(questTarget())) : '1장 클리어'}</small></button>
        <button data-go="dex"><b>📖</b>도감<small>${dexCounts().all}/${dexCounts().max}</small></button>
        <button data-go="bag"><b>🎒</b>가방<small>장비·가게·뽑기</small></button>
      </div>`;
    $('#home-daily').innerHTML = d ? dailyHTML(d) : `<h2>오늘의 추천</h2><p class="muted">${here ? '아직 안 받았어요. 사장님을 눌러 「오늘 뭐 먹고 어디 갈까?」를 골라 보세요!' : '가게에 가면 받을 수 있어요.'}</p>`;
    if (d) bindDaily($('#home-daily'));
    const r = $('#home-return'); if (r) r.onclick = () => travel('base');
    $('#home-panel').querySelectorAll('[data-go]').forEach((b) => (b.onclick = () => {
      const tab = b.dataset.go;
      switchTab(tab);
      if (tab === 'map') { const t = questTarget(); setTimeout(() => WORLDMAP.show(t && t !== 'base' ? t : state.player.at, { select: !!t && t !== 'base' }), 60); }
    }));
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
    $('#progress-text').textContent = `📖${n}/${SPOTS.length}${v ? ' ★' + v : ''}`;
    document.querySelector('.topbar .chapter').textContent = state.chapterCleared ? '1장 클리어 ★' : state.worldOpen ? '1장 · 섬 탐험' : '1장 · 표류, 함덕';
    $('#tangerine').textContent = `Lv.${state.lv} · 🍊 ${state.tangerine} · 🗿 ${state.shards}`;
    $('#progress-bar').style.width = (n / SPOTS.length * 100) + '%';
    document.querySelector('.tabbar [data-tab="dex"]').classList.toggle('dot', claimable());
    ART.setCape(EQUIPS[state.equip.cape].cape);
    WORLDMAP.refresh(); renderSpotPanel(); renderQuest(); renderDex(); renderBag(); renderHome();
  }

  function switchTab(name) {
    document.querySelectorAll('.tab').forEach((t) => t.classList.toggle('active', t.id === 'tab-' + name));
    document.querySelectorAll('.tabbar button').forEach((b) => b.classList.toggle('active', b.dataset.tab === name));
    if (name === "map") requestAnimationFrame(WORLDMAP.resize);
    $("#owner-menu").hidden = true;
  }
  // 가게 화면: 가게 그림 + 사장님 (누르면 메뉴)
  const shopBg = $("#shop-bg").getContext("2d");
  ART.drawOwner($("#shop-owner-cv").getContext("2d"), "smile");
  $("#shop-owner").addEventListener("click", (e) => { e.stopPropagation(); ownerClicked(); });
  $("#tab-home").addEventListener("click", () => { $("#owner-menu").hidden = true; });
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
  function loop(t) {
    if (!$("#vn").hidden) ART.drawScene(vnBg, vn.scene, t);
    else if ($("#tab-home").classList.contains("active") && $("#game-screen").classList.contains("active")) ART.drawScene(shopBg, { type: "shop" }, t);
    if (selected) placeBubble();
    if (walk && t - walk.start >= walk.dur) { const id = walk.id; walk = null; state.player.at = id; save(); arrive(id); }
    requestAnimationFrame(loop);
  }

  function enterGame() {
    $('#title-screen').classList.remove('active');
    $('#game-screen').classList.add('active');
    if (!state.player || !state.player.at) state.player = { at: 'base' };
    WORLDMAP.setLevel(state.chapterCleared ? 2 : 1);
    switchTab(state.player.at === "base" ? "home" : "map");
    requestAnimationFrame(() => { WORLDMAP.resize(); WORLDMAP.show(state.player.at, { instant: true }); });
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
    state = freshState(); state.questV2 = true;
    save();
    enterGame();
    const q = MAIN_QUESTS[0];
    playScene([...PROLOGUE, ...q.give, { who: 'sys', text: `메인 퀘스트 「${q.title}」를 받았다!` }], () => {
      state.started = true; save();
      switchTab("home"); renderAll();
    });
  }
  requestAnimationFrame(loop);
})();
