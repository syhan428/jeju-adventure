// 구글폼 편집 화면에서 실행된다. 팝업이 보낸 설문 데이터를 받아
// 사람이 하듯 버튼을 누르고 글자를 넣어 질문을 만든다.
(() => {
  if (window.__mdFormFiller) return;

  // 한국어/영어 화면 이름 (aria-label)
  const L = {
    addQuestion: ['질문 추가', 'Add question'],
    addSection: ['섹션 추가', 'Add section'],
    typeList: ['질문 유형', 'Question type'],
    optionValue: ['옵션 값', 'Option value'],
    addOption: ['옵션 추가', 'Add option'],
    otherInput: ['기타 옵션 입력', 'Other option input'],
    addOther: ["'기타' 추가", 'Add "Other"', "Add 'Other'"],
    required: ['필수', 'Required'],
    more: ['옵션 더보기', 'More options'],
    validationMenu: ['응답 확인', 'Response validation'],
    validationType: ['응답 확인 작업', 'Response validation action'],
    selectAtMost: ['최대 선택 개수', 'Select at most'],
    number: ['숫자', 'Number'],
    errorText: ['맞춤 오류 텍스트', 'Custom error text'],
    questionsTab: ['질문', 'Questions'],
    docTitle: ['문서 제목', 'Document title'],
  };
  const TYPE_VALUE = { short: '0', paragraph: '1', radio: '2', dropdown: '3', checkbox: '4' };
  const HAS_OPTIONS = ['radio', 'checkbox', 'dropdown'];

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const visible = (el) => !!el && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';

  async function waitFor(fn, what, timeout = 6000) {
    const t0 = Date.now();
    while (Date.now() - t0 < timeout) {
      if (stopped) throw new Error('사용자가 멈췄어요.');
      const v = fn();
      if (v) return v;
      await sleep(120);
    }
    throw new Error(`${what}을(를) 찾지 못했어요.`);
  }

  function all(root, key, sel = '*') {
    const out = [];
    for (const label of L[key]) out.push(...root.querySelectorAll(`${sel}[aria-label=${JSON.stringify(label)}]`));
    return out;
  }
  const one = (root, key, sel) => all(root, key, sel).find(visible) || null;

  function press(el) {
    el.scrollIntoView({ block: 'center' });
    const r = el.getBoundingClientRect();
    const o = { bubbles: true, cancelable: true, view: window, button: 0, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 };
    el.dispatchEvent(new PointerEvent('pointerover', o));
    el.dispatchEvent(new MouseEvent('mouseover', o));
    el.dispatchEvent(new MouseEvent('mouseenter', o));
    el.dispatchEvent(new PointerEvent('pointerdown', o));
    el.dispatchEvent(new MouseEvent('mousedown', o));
    el.dispatchEvent(new PointerEvent('pointerup', o));
    el.dispatchEvent(new MouseEvent('mouseup', o));
    el.dispatchEvent(new MouseEvent('click', o));
  }

  // 목록(listbox)에서 항목을 고른다. 펼쳐지는 애니메이션 중에 누르면 무시되므로
  // 충분히 기다리고, 그래도 안 바뀌면 다시 연다
  async function choose(getLb, findOption, isChosen, what) {
    for (let i = 0; i < 3; i++) {
      const lb = await waitFor(getLb, what);
      if (lb.getAttribute('aria-expanded') !== 'true') press(lb);
      await waitFor(() => lb.getAttribute('aria-expanded') === 'true', '열린 목록', 3000).catch(() => {});
      await sleep(800 + i * 400);
      const opt = findOption(lb);
      if (opt) await pick(opt);
      const ok = await waitFor(isChosen, what, 1500).catch(() => false);
      if (ok) { await sleep(300); return; }
    }
    throw new Error(`${what}을(를) 고르지 못했어요.`);
  }

  // 메뉴·목록 항목은 마우스를 올린 뒤 잠깐 있어야 눌린다
  async function pick(el) {
    const r = el.getBoundingClientRect();
    const o = { bubbles: true, cancelable: true, view: window, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 };
    el.dispatchEvent(new PointerEvent('pointerover', o));
    el.dispatchEvent(new MouseEvent('mouseover', o));
    el.dispatchEvent(new MouseEvent('mouseenter', o));
    await sleep(250);
    press(el);
  }

  function typeInto(el, text) {
    el.scrollIntoView({ block: 'center' });
    el.focus();
    document.execCommand('selectAll', false, null);
    const ok = text ? document.execCommand('insertText', false, text) : document.execCommand('delete', false, null);
    if (!ok) {
      if ('value' in el) el.value = text;
      else el.textContent = text;
      el.dispatchEvent(new InputEvent('input', { bubbles: true, data: text, inputType: 'insertText' }));
    }
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }

  // 질문/섹션 카드 = 안에 다른 카드가 없는 [data-item-id]
  const items = () => [...document.querySelectorAll('[data-item-id]')].filter((e) => !e.querySelector('[data-item-id]'));
  const titleOf = (card) => card.querySelector('[contenteditable="true"]');
  const optionInputs = (card) => all(card, 'optionValue', 'input').filter(visible);

  // ---------- 진행 상황 패널 ----------
  // 구글 문서는 Trusted Types를 강제해서 innerHTML을 쓸 수 없다 → DOM으로 직접 만든다
  let stopped = false;
  let panel, msgEl, barEl, btnEl;
  function el(tag, css, text) {
    const e = document.createElement(tag);
    e.style.cssText = css;
    if (text) e.textContent = text;
    return e;
  }
  function showPanel() {
    panel?.remove();
    panel = el('div', 'position:fixed;right:16px;bottom:16px;z-index:2147483647;width:300px;background:#fff;border:2px solid #f08a24;border-radius:12px;box-shadow:0 6px 24px rgba(0,0,0,.2);font:13px/1.5 system-ui,sans-serif;color:#222;padding:12px');
    msgEl = el('div', 'margin:6px 0', '준비 중…');
    const track = el('div', 'height:6px;background:#fde7cf;border-radius:3px');
    barEl = el('div', 'height:6px;width:0;background:#f08a24;border-radius:3px;transition:width .2s');
    track.append(barEl);
    const foot = el('div', 'margin-top:8px;text-align:right');
    btnEl = el('button', 'border:1px solid #ccc;background:#fff;border-radius:6px;padding:3px 10px;cursor:pointer', '멈추기');
    btnEl.onclick = () => { stopped = true; };
    foot.append(btnEl);
    panel.append(el('b', 'color:#d9661a', '🍊 설문지 자동 입력'), msgEl, track, foot);
    document.body.append(panel);
  }
  function report(msg, done, total, final) {
    if (panel) {
      msgEl.textContent = msg;
      if (total) barEl.style.width = `${Math.round((done / total) * 100)}%`;
      if (final) {
        btnEl.textContent = '닫기';
        btnEl.onclick = () => panel.remove();
      }
    }
    try { chrome.runtime.sendMessage({ type: 'MDFF_PROGRESS', msg, done, total, final: !!final }); } catch (e) { /* 팝업이 닫혀 있으면 무시 */ }
  }

  // ---------- 화면 조작 ----------
  async function goToQuestionsTab() {
    if (one(document, 'addQuestion', '[role=button]')?.getAttribute('aria-disabled') !== 'true' && !/#(settings|responses)/.test(location.hash)) return;
    const tab = [...document.querySelectorAll('[role=tab]')].find((t) => visible(t) && L.questionsTab.includes(t.innerText.trim()));
    if (tab) { press(tab); await sleep(800); }
  }

  // 폼 제목·설명 칸. 칸을 누르면 구글이 칸을 다시 그릴 때가 있어서, 넣은 뒤 확인하고 안 들어갔으면 다시 넣는다
  const headerEditors = () => {
    const leaf = items();
    return [...document.querySelectorAll('[contenteditable="true"]')].filter((e) => visible(e) && !leaf.some((c) => c.contains(e)));
  };
  async function typeChecked(getEl, text, what) {
    const first = text.split('\n')[0].trim();
    for (let i = 0; i < 3; i++) {
      const el = await waitFor(getEl, what);
      typeInto(el, text);
      await sleep(450);
      const now = getEl();
      if (now && now.innerText.trim().startsWith(first)) return;
    }
    throw new Error(`${what}에 글자를 넣지 못했어요.`);
  }
  async function setHeader(survey) {
    if (survey.title) await typeChecked(() => headerEditors()[0], survey.title, '폼 제목 칸');
    if (survey.description) await typeChecked(() => headerEditors()[1], survey.description, '폼 설명 칸');
    // 드라이브 파일 이름이 아직 기본값이면 폼 제목으로 바꾼다
    const doc = one(document, 'docTitle', 'input');
    if (survey.title && doc && UNTITLED_FORM.includes(doc.value.trim())) {
      typeInto(doc, survey.title);
      doc.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true }));
      await commit(doc);
    }
  }
  const UNTITLED_FORM = ['제목 없는 설문지', 'Untitled form'];

  // 새 폼의 빈 기본 질문("제목 없는 질문" + 옵션 1개)은 첫 문항 자리로 다시 쓴다
  const UNTITLED = ['', '제목 없는 질문', 'Untitled Question', 'Untitled question'];
  function blankCard() {
    const list = items();
    if (list.length !== 1) return null;
    const c = list[0];
    const t = titleOf(c);
    const opts = optionInputs(c);
    return t && UNTITLED.includes(t.innerText.trim()) && opts.length <= 1 ? c : null;
  }

  // 카드는 data-item-id 값으로 찾는다. 섹션은 제목 칸이 카드 바깥(섹션 묶음의 머리)에 있다
  const allIds = () => new Set([...document.querySelectorAll('[data-item-id]')].map((e) => e.getAttribute('data-item-id')));
  const editorsOf = (id) => [...document.querySelectorAll('[contenteditable="true"]')]
    .filter((e) => visible(e) && e.closest('[data-item-id]')?.getAttribute('data-item-id') === id);
  const cardById = (id) => items().find((c) => c.getAttribute('data-item-id') === id);

  // 새 질문/섹션을 맨 끝에 추가하고 그 id를 돌려준다
  let lastId = null; // 바로 전에 만든 카드. 새 카드는 '선택된 카드' 바로 뒤에 붙으므로 이걸 먼저 고른다
  async function addItem(kind) {
    const list = items().filter(visible);
    const anchor = (lastId && (editorsOf(lastId)[0] || (cardById(lastId) && titleOf(cardById(lastId)))))
      || (list.length && (titleOf(list[list.length - 1]) || list[list.length - 1]));
    if (anchor) { press(anchor); await sleep(250); }
    const before = allIds();
    const btn = await waitFor(() => one(document, kind === 'section' ? 'addSection' : 'addQuestion', '[role=button]'), `'${kind === 'section' ? '섹션 추가' : '질문 추가'}' 버튼`);
    press(btn);
    // 막 생긴 카드는 잠깐 빈 껍데기였다가 채워지므로, 제목 칸이 생길 때까지 기다린다
    const hasTitle = (id) => (kind === 'section' ? editorsOf(id).length > 0 : !!(cardById(id) && titleOf(cardById(id))));
    const id = await waitFor(() => [...allIds()].find((i) => !before.has(i) && hasTitle(i)), '새 카드');
    await sleep(400);
    lastId = id;
    return id;
  }

  async function setType(card, type) {
    const want = TYPE_VALUE[type];
    const lb = one(card, 'typeList', '[role=listbox]') || card.querySelector('[role=listbox]');
    if (!lb) throw new Error('질문 유형 목록을 찾지 못했어요.');
    const selected = () => lb.querySelector('[role=option][aria-selected="true"]')?.getAttribute('data-value');
    if (selected() === want) return;
    await choose(() => lb, (l) => l.querySelector(`[role=option][data-value="${want}"]`), () => selected() === want, '질문 유형');
  }

  // 입력칸에서 빠져나가 구글이 값을 저장하게 한다
  async function commit(input) {
    if (!input) return;
    input.dispatchEvent(new Event('change', { bubbles: true }));
    input.dispatchEvent(new FocusEvent('blur'));
    input.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
    input.blur();
    await sleep(500);
  }

  // 입력칸에 넣고 값이 맞는지 확인, 아니면 다시 넣는다
  async function typeValue(getInput, text, what) {
    for (let i = 0; i < 3; i++) {
      typeInto(await waitFor(getInput, what), text);
      await sleep(200);
      if (getInput()?.value === text) return;
    }
    throw new Error(`${what}에 "${text}"를 넣지 못했어요.`);
  }

  async function addOption(card, index, text) {
    const count = optionInputs(card).length;
    if (index < count) { await typeValue(() => optionInputs(card)[index], text, `${index + 1}번째 보기 칸`); return; }
    // 마지막 보기에서 Enter → 새 보기 (안 되면 '옵션 추가' 칸 클릭)
    const lastInput = optionInputs(card)[count - 1];
    lastInput.focus();
    for (const t of ['keydown', 'keypress', 'keyup']) {
      lastInput.dispatchEvent(new KeyboardEvent(t, { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true, cancelable: true }));
    }
    let grew = await waitFor(() => optionInputs(card).length > count, '새 보기', 1200).catch(() => false);
    if (!grew) {
      const add = one(card, 'addOption', 'input');
      if (add) { press(add); add.focus(); }
      await waitFor(() => optionInputs(card).length > count, '새 보기 칸');
    }
    await sleep(150);
    await typeValue(() => optionInputs(card)[count], text, `${count + 1}번째 보기 칸`);
  }

  async function setValidationMax(card, max) {
    const mores = all(card, 'more', '[role=button]').filter(visible);
    const more = mores[mores.length - 1];
    if (!more) throw new Error('카드의 ⋮ 메뉴를 찾지 못했어요.');
    if (!one(card, 'validationType', '[role=listbox]')) {
      press(more);
      const item = await waitFor(() => [...document.querySelectorAll('[role=menuitem],[role=menuitemcheckbox],[role=menuitemradio]')]
        .find((e) => visible(e) && L.validationMenu.includes(e.innerText.trim())), "'응답 확인' 메뉴");
      await sleep(300); // 메뉴가 다 열릴 때까지
      await pick(item);
    }
    // 응답 확인 줄은 나타난 직후 한 번 다시 그려지므로, 매번 새로 찾는다
    const getVlb = () => one(card, 'validationType', '[role=listbox]');
    await waitFor(getVlb, '응답 확인 목록');
    await sleep(800);
    const isAtMost = () => L.selectAtMost.includes(getVlb()?.querySelector('[role=option][aria-selected="true"]')?.innerText.trim());
    if (!isAtMost()) {
      await choose(getVlb, (l) => [...l.querySelectorAll('[role=option]')].find((o) => L.selectAtMost.includes(o.innerText.trim())), isAtMost, "'최대 선택 개수'");
    }
    await typeValue(() => one(card, 'number', 'input'), String(max), '숫자 칸');
    await typeValue(() => one(card, 'errorText', 'input'), `최대 ${max}개까지 고를 수 있어요.`, '오류 문구 칸');
  }

  async function fillQuestion(card, q) {
    press(card); await sleep(200);
    await typeChecked(() => titleOf(card), q.title, '질문 제목 칸');
    await sleep(600); // 구글이 제목을 보고 유형을 바꾸는 시간을 기다린 뒤 유형을 정한다
    await setType(card, q.type);

    if (HAS_OPTIONS.includes(q.type)) {
      for (let i = 0; i < q.options.length; i++) await addOption(card, i, q.options[i]);
      await commit(optionInputs(card)[q.options.length - 1]);
      if (q.other && q.type !== 'dropdown' && !one(card, 'otherInput', 'input')) {
        const btn = await waitFor(() => one(card, 'addOther', '[role=button]'), "'기타' 추가 버튼");
        press(btn);
        await waitFor(() => one(card, 'otherInput', 'input'), '기타 보기', 3000);
        await sleep(500);
      }
      // 마지막 보기가 '기타' 추가 때 원래 글자(옵션 N)로 돌아가는 일이 있어 전부 다시 확인한다
      for (let i = 0; i < q.options.length; i++) {
        if (optionInputs(card)[i]?.value !== q.options[i]) {
          await typeValue(() => optionInputs(card)[i], q.options[i], `${i + 1}번째 보기 칸`);
          await commit(optionInputs(card)[i]);
        }
      }
    }

    const req = await waitFor(() => one(card, 'required', '[role=checkbox]'), '필수 스위치');
    if ((req.getAttribute('aria-checked') === 'true') !== q.required) { press(req); await sleep(250); }

    if (q.type === 'checkbox' && q.max) await setValidationMax(card, q.max);
  }

  async function fillSection(id, s) {
    await typeChecked(() => editorsOf(id)[0], s.title, '섹션 제목 칸');
  }

  async function run(survey, options) {
    stopped = false;
    lastId = null;
    showPanel();
    let blocks = survey.blocks;
    if (!options.sections) blocks = blocks.filter((b) => b.kind !== 'section');
    // 맨 앞 섹션은 이미 있는 첫 섹션 자리라서 건너뛴다
    if (blocks[0]?.kind === 'section') blocks = blocks.slice(1);
    const total = blocks.length + (options.header ? 1 : 0);
    let done = 0;
    try {
      await goToQuestionsTab();
      if (options.header) { report('폼 제목과 설명 입력 중', done, total); await setHeader(survey); done++; }
      let reuse = blankCard();
      for (const b of blocks) {
        if (stopped) throw new Error('사용자가 멈췄어요.');
        const label = b.kind === 'section' ? `섹션 "${b.title}"` : b.title.slice(0, 30);
        report(`${done + 1}/${total} ${label}`, done, total);
        if (b.kind === 'question' && reuse) {
          await fillQuestion(reuse, b);
          lastId = reuse.getAttribute('data-item-id');
          reuse = null;
        } else {
          const id = await addItem(b.kind);
          if (b.kind === 'section') await fillSection(id, b);
          else await fillQuestion(await waitFor(() => cardById(id), '새 질문 카드'), b);
        }
        done++;
      }
      report(`완료! ${blocks.filter((b) => b.kind === 'question').length}개 문항을 입력했어요. 한번 훑어보고 미리보기로 확인해 주세요.`, total, total, true);
    } catch (err) {
      report(`멈춤: ${err.message} (${done}/${total}까지 입력됨)`, done, total, true);
      console.error('[설문지 자동 입력]', err);
    }
  }

  window.__mdFormFiller = { run };
  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (msg?.type === 'MDFF_RUN') {
      run(msg.survey, msg.options || {});
      sendResponse({ started: true });
    }
  });
})();
