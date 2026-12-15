const $ = (id) => document.getElementById(id);
const TYPE_NAME = { radio: '객관식', checkbox: '체크박스', dropdown: '드롭다운', paragraph: '장문형', short: '단답형' };
const FORM_EDIT_RE = /^https:\/\/docs\.google\.com\/forms\/(u\/\d+\/)?d\/[^/]+\/edit/;

let source = null; // { kind: 'xlsx', sheets } | { kind: 'md', text }, 옵션을 바꾸면 다시 읽는다
let fileName = '';
let survey = null;

$('version').textContent = `v${chrome.runtime.getManifest().version}`;

function setStatus(text, kind = '') {
  $('status').textContent = text;
  $('status').className = `status ${kind}`;
}

// ---------- 양식 내려받기 ----------
function download(blob, name) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
$('dlBlank').addEventListener('click', () => download(SurveyTemplate.makeTemplate(null), '설문지-양식.xlsx'));
$('dlExample').addEventListener('click', () => download(SurveyTemplate.makeTemplate(parseSurveyMarkdown(EXAMPLE_SURVEY_MD)), '설문지-예시-제주여행.xlsx'));
$('dlLoaded').addEventListener('click', () => survey && download(SurveyTemplate.makeTemplate(survey), `${(survey.title || '설문지').replace(/[\\/:*?"<>|]/g, '')}.xlsx`));

// ---------- 올린 파일 읽기 ----------
function build() {
  if (!source) return;
  let warnings = [];
  try {
    if (source.kind === 'xlsx') ({ survey, warnings } = SurveyTemplate.surveyFromSheets(source.sheets, { autoNumber: $('optNumber').checked }));
    else survey = parseSurveyMarkdown(source.text);
  } catch (err) {
    survey = null;
    warnings = [err.message];
  }
  render(warnings);
}

function render(warnings) {
  const ul = $('warnings');
  ul.textContent = '';
  for (const w of warnings) {
    const li = document.createElement('li');
    li.textContent = w;
    ul.append(li);
  }
  ul.hidden = !warnings.length;

  $('drop').classList.toggle('loaded', !!survey);
  $('dropTitle').textContent = fileName || '엑셀 파일(.xlsx) 고르기';
  $('dropSub').textContent = '다른 파일을 쓰려면 다시 누르세요';
  $('dlLoaded').hidden = !survey || source?.kind !== 'md';

  const qs = survey ? survey.blocks.filter((b) => b.kind === 'question') : [];
  $('preview').hidden = !survey;
  $('run').disabled = qs.length === 0;
  if (!survey) { setStatus('파일을 읽지 못했어요. 위 안내를 확인해 주세요.', 'err'); return; }

  $('summary').textContent = `${survey.title || '(제목 없음)'} · 질문 ${qs.length}개`;
  const list = $('list');
  list.textContent = '';
  for (const b of survey.blocks) {
    const li = document.createElement('li');
    if (b.kind === 'section') {
      li.className = 'section';
      li.textContent = `§ ${b.title}`;
    } else {
      li.className = 'q';
      const type = document.createElement('span');
      type.className = 'badge';
      type.textContent = TYPE_NAME[b.type] + (b.max ? ` 최대 ${b.max}` : '');
      li.append(type);
      if (b.required) {
        const req = document.createElement('span');
        req.className = 'badge req';
        req.textContent = '필수';
        li.append(req);
      }
      li.append(b.title);
      if (b.options.length || b.other) {
        const sub = document.createElement('div');
        sub.className = 'muted';
        sub.textContent = [...b.options, ...(b.other ? ['기타'] : [])].join(' / ');
        li.append(sub);
      }
    }
    list.append(li);
  }
  setStatus(qs.length ? '내용을 확인한 뒤 버튼을 눌러 주세요.' : '입력할 질문이 없어요.', qs.length ? '' : 'err');
}

async function loadFile(file) {
  if (!file) return;
  fileName = file.name;
  const buf = await file.arrayBuffer();
  const head = new Uint8Array(buf.slice(0, 2));
  try {
    if (head[0] === 0x50 && head[1] === 0x4b) { // "PK" = zip = xlsx
      source = { kind: 'xlsx', sheets: await XLSX_LITE.readXlsx(buf) };
    } else if (/\.xls$/i.test(file.name)) {
      throw new Error('예전 엑셀 형식(.xls)은 읽을 수 없어요. 엑셀에서 "다른 이름으로 저장 → Excel 통합 문서(.xlsx)"로 저장해 주세요.');
    } else {
      source = { kind: 'md', text: new TextDecoder().decode(buf) };
    }
  } catch (err) {
    source = null;
    survey = null;
    render([err.message]);
    return;
  }
  await chrome.storage.local.set({ source, fileName });
  build();
}

$('file').addEventListener('change', (e) => { loadFile(e.target.files[0]); e.target.value = ''; });
const drop = $('drop');
drop.addEventListener('dragover', (e) => { e.preventDefault(); drop.classList.add('over'); });
drop.addEventListener('dragleave', () => drop.classList.remove('over'));
drop.addEventListener('drop', (e) => {
  e.preventDefault();
  drop.classList.remove('over');
  loadFile(e.dataTransfer.files[0]);
});

for (const id of ['optNumber', 'optHeader', 'optSections']) {
  $(id).addEventListener('change', () => {
    chrome.storage.local.set({ [id]: $(id).checked });
    if (id === 'optNumber') build();
  });
}

// ---------- 입력 시작 ----------
$('run').addEventListener('click', async () => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab || !FORM_EDIT_RE.test(tab.url || '')) {
    setStatus('지금 탭이 구글폼 편집 화면이 아니에요. 폼을 연 뒤 다시 눌러 주세요.', 'err');
    return;
  }
  $('run').disabled = true;
  setStatus('입력을 시작해요…');
  try {
    await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['content.js'] });
    await chrome.tabs.sendMessage(tab.id, {
      type: 'MDFF_RUN',
      survey,
      options: { header: $('optHeader').checked, sections: $('optSections').checked },
    });
    setStatus('입력 중이에요. 폼 오른쪽 아래 창에서 진행 상황을 볼 수 있고, 이 창은 닫아도 돼요.', 'ok');
  } catch (err) {
    setStatus(`시작하지 못했어요: ${err.message}`, 'err');
    $('run').disabled = false;
  }
});

chrome.runtime.onMessage.addListener((msg) => {
  if (msg?.type !== 'MDFF_PROGRESS') return;
  setStatus(msg.msg, msg.final ? (msg.msg.startsWith('완료') ? 'ok' : 'err') : '');
  if (msg.final) $('run').disabled = false;
});

(async () => {
  const saved = await chrome.storage.local.get(['source', 'fileName', 'optNumber', 'optHeader', 'optSections']);
  for (const id of ['optNumber', 'optHeader', 'optSections']) if (typeof saved[id] === 'boolean') $(id).checked = saved[id];
  if (saved.source) { source = saved.source; fileName = saved.fileName || ''; build(); }
})();
