const $ = (id) => document.getElementById(id);
const TYPE_NAME = { radio: '객관식', checkbox: '체크박스', paragraph: '장문형', short: '단답형' };
const FORM_EDIT_RE = /^https:\/\/docs\.google\.com\/forms\/(u\/\d+\/)?d\/[^/]+\/edit/;

let survey = null;

function setStatus(text, kind = '') {
  $('status').textContent = text;
  $('status').className = `status ${kind}`;
}

function render(fileName) {
  const qs = survey.blocks.filter((b) => b.kind === 'question');
  $('drop').classList.add('loaded');
  $('dropTitle').textContent = fileName || '불러온 설문지';
  $('dropSub').textContent = '다른 파일을 쓰려면 다시 누르세요';
  $('preview').hidden = false;
  $('summary').textContent = `${survey.title || '(제목 없음)'} · 질문 ${qs.length}개`;
  const list = $('list');
  list.textContent = '';
  for (const b of survey.blocks) {
    const li = document.createElement('li');
    if (b.kind === 'section') {
      li.className = 'section';
      li.textContent = `§ ${b.title}`;
    } else {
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
  $('run').disabled = qs.length === 0;
  if (!qs.length) setStatus('질문을 찾지 못했어요. "**1. 질문**" 아래에 "- [ ] 보기" 형식인지 확인해 주세요.', 'err');
  else setStatus('입력할 내용을 확인한 뒤 버튼을 눌러 주세요.');
}

async function loadFile(file) {
  if (!file) return;
  const text = await file.text();
  survey = parseSurveyMarkdown(text);
  await chrome.storage.local.set({ lastSurvey: survey, lastFileName: file.name });
  render(file.name);
}

$('file').addEventListener('change', (e) => loadFile(e.target.files[0]));
const drop = $('drop');
drop.addEventListener('dragover', (e) => { e.preventDefault(); drop.classList.add('over'); });
drop.addEventListener('dragleave', () => drop.classList.remove('over'));
drop.addEventListener('drop', (e) => {
  e.preventDefault();
  drop.classList.remove('over');
  loadFile(e.dataTransfer.files[0]);
});

for (const id of ['optHeader', 'optSections']) {
  $(id).addEventListener('change', () => chrome.storage.local.set({ [id]: $(id).checked }));
}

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
  const saved = await chrome.storage.local.get(['lastSurvey', 'lastFileName', 'optHeader', 'optSections']);
  if (typeof saved.optHeader === 'boolean') $('optHeader').checked = saved.optHeader;
  if (typeof saved.optSections === 'boolean') $('optSections').checked = saved.optSections;
  if (saved.lastSurvey) { survey = saved.lastSurvey; render(saved.lastFileName); }
})();
