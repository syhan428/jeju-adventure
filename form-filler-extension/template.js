// 엑셀 설문 양식: 만들기(빈 양식/예시/불러온 설문) + 읽어서 설문 데이터로 바꾸기
//
// '설문지' 시트 모양
//   1행  폼 제목 | (제목)
//   2행  폼 설명 | (설명)
//   3행  안내 문구
//   4행  섹션 | 질문 | 유형 | 필수 | 최대 선택 | 기타 보기 | 보기1 … 보기10
//   5행~ 한 줄에 질문 하나
(function (root) {
  const OPTION_COUNT = 10;
  const HEADERS = ['섹션', '질문', '유형', '필수', '최대 선택', '기타 보기', ...Array.from({ length: OPTION_COUNT }, (_, i) => `보기${i + 1}`)];
  const TYPES = ['객관식', '체크박스', '드롭다운', '단답형', '장문형'];
  const TYPE_NAME = { radio: '객관식', checkbox: '체크박스', dropdown: '드롭다운', short: '단답형', paragraph: '장문형' };
  const HEADER_ROW = 4;      // 머리글 행 (1부터)
  const LAST_ROW = 200;      // 드롭다운 목록을 걸어 둘 마지막 행
  const BLANK_ROWS = 30;     // 빈 양식에 테두리를 그려 둘 행 수
  const LAST_COL = XLSX_LITE.colName(HEADERS.length - 1);

  // ---------- 양식 만들기 ----------
  function questionRows(survey) {
    const rows = [];
    let section = '';
    for (const b of survey?.blocks || []) {
      if (b.kind === 'section') { section = b.title; continue; }
      const opts = b.options.slice(0, OPTION_COUNT);
      rows.push([
        section,
        b.title.replace(/^\s*\d+\s*[.)]\s*/, ''), // 번호는 입력할 때 자동으로 붙인다
        TYPE_NAME[b.type] || '',
        b.required ? 'O' : 'X',
        b.max || '',
        b.other ? 'O' : '',
        ...opts,
      ]);
    }
    return rows;
  }

  function surveySheet(survey) {
    const data = questionRows(survey);
    const count = Math.max(data.length + 10, BLANK_ROWS);
    const cell = (v, ci) => ({ v: v ?? '', s: ci >= 2 && ci <= 5 ? 5 : 3 });
    const rows = [
      [{ v: '폼 제목', s: 2 }, { v: survey?.title || '', s: 3 }],
      [{ v: '폼 설명', s: 2 }, { v: survey?.description || '', s: 3 }],
      [{ v: '▼ 5행부터 한 줄에 질문 하나씩 적으세요. 유형·필수·기타 보기 칸은 누르면 목록에서 고를 수 있어요. 자세한 방법은 아래쪽 "작성 방법" 시트를 보세요.', s: 4 }],
      HEADERS.map((h) => ({ v: h, s: 1 })),
    ];
    for (let i = 0; i < count; i++) {
      const src = data[i] || [];
      rows.push(HEADERS.map((_, ci) => cell(src[ci], ci)));
    }
    // 병합한 칸의 테두리가 끊기지 않게 빈 칸에도 서식을 넣는다
    for (const r of [0, 1]) for (let ci = 2; ci < HEADERS.length; ci++) rows[r][ci] = { v: '', s: 3 };
    const first = HEADER_ROW + 1;
    return {
      name: '설문지',
      rows,
      cols: [14, 46, 11, 7, 10, 10, ...Array(OPTION_COUNT).fill(18)],
      heights: { 1: 26, 2: 48, 3: 34, 4: 24 },
      freezeRows: HEADER_ROW,
      merges: [`B1:${LAST_COL}1`, `B2:${LAST_COL}2`, `A3:${LAST_COL}3`],
      validations: [
        { sqref: `C${first}:C${LAST_ROW}`, list: TYPES },
        { sqref: `D${first}:D${LAST_ROW}`, list: ['O', 'X'] },
        { sqref: `F${first}:F${LAST_ROW}`, list: ['O', 'X'] },
        { sqref: `E${first}:E${LAST_ROW}`, whole: [1, OPTION_COUNT] },
      ],
    };
  }

  function guideSheet() {
    const L = (a, b) => [{ v: a, s: 2 }, { v: b, s: 3 }];
    return {
      name: '작성 방법',
      cols: [16, 90],
      rows: [
        [{ v: '🍊 엑셀 설문 양식 작성 방법', s: 6 }],
        [],
        L('폼 제목', '"설문지" 시트 1행 B칸. 구글폼 맨 위 제목이 됩니다.'),
        L('폼 설명', '2행 B칸. 제목 아래 안내 문구입니다. 칸 안에서 줄을 바꾸려면 Alt+Enter.'),
        L('섹션', '페이지를 나누고 싶을 때만 적습니다. 값이 바뀌는 줄부터 새 페이지가 됩니다. 비워 두면 앞 질문과 같은 페이지입니다. (맨 처음 섹션 이름은 첫 페이지라 따로 만들지 않습니다)'),
        L('질문', '질문 내용. 번호는 적지 않아도 확장프로그램이 1. 2. 3. 을 자동으로 붙입니다.'),
        L('유형', '객관식(하나만 고름) / 체크박스(여러 개 고름) / 드롭다운 / 단답형(짧은 글) / 장문형(긴 글). 비워 두면 보기가 있으면 객관식, 없으면 장문형.'),
        L('필수', 'O = 꼭 답해야 함, X = 답하지 않아도 됨. 비워 두면 O.'),
        L('최대 선택', '체크박스에서 최대 몇 개까지 고르게 할지 숫자로. 예) 2 → "최대 2개까지 고를 수 있어요." 비워 두면 제한 없음.'),
        L('기타 보기', 'O 로 하면 응답자가 직접 적는 "기타:" 보기가 붙습니다. (객관식·체크박스만)'),
        L('보기1~보기10', '고를 수 있는 보기를 왼쪽부터 차례로 적습니다. 단답형·장문형은 비워 둡니다.'),
        [],
        L('저장', '다 적었으면 "Excel 통합 문서(.xlsx)"로 저장한 뒤 확장프로그램에 올립니다.'),
        L('주의', '시트 이름("설문지")과 4행 머리글 글자는 바꾸지 마세요. 줄 순서가 곧 질문 순서입니다.'),
      ],
    };
  }

  function makeTemplate(survey) {
    return XLSX_LITE.writeXlsx([surveySheet(survey), guideSheet()]);
  }

  // ---------- 엑셀 → 설문 데이터 ----------
  const norm = (v) => String(v ?? '').replace(/\r\n?/g, '\n').trim();
  const key = (v) => norm(v).replace(/\s+/g, '');
  const YES = ['O', 'Ｏ', 'ㅇ', '○', 'Y', 'YES', '예', '네', 'TRUE', '1', '있음', 'V', '√'];
  const NO = ['X', 'Ｘ', 'ㄴ', '×', 'N', 'NO', '아니오', '아니요', 'FALSE', '0', '없음', '선택'];
  const isYes = (v) => YES.includes(key(v).toUpperCase());
  const isNo = (v) => NO.includes(key(v).toUpperCase());

  function typeOf(v) {
    const k = key(v);
    if (!k) return null;
    if (/^(객관식|객관식질문|라디오|단일선택|하나선택)$/.test(k)) return 'radio';
    if (/^(체크박스|복수선택|다중선택|여러개선택)$/.test(k)) return 'checkbox';
    if (/^(드롭다운|목록|선택목록)$/.test(k)) return 'dropdown';
    if (/^(단답|단답형|짧은글|주관식단답)$/.test(k)) return 'short';
    if (/^(장문|장문형|긴글|서술형|주관식)$/.test(k)) return 'paragraph';
    return 'unknown';
  }

  // 반환: { survey, warnings: [] }
  function surveyFromSheets(sheets, { autoNumber = true } = {}) {
    const sheet = sheets.find((s) => key(s.name) === '설문지')
      || sheets.find((s) => s.rows.some((r) => r.some((c) => key(c) === '질문')))
      || sheets[0];
    if (!sheet) throw new Error('엑셀 파일에 시트가 없어요.');
    const rows = sheet.rows;
    const warnings = [];
    const survey = { title: '', description: '', blocks: [] };

    const headerIdx = rows.findIndex((r) => r.some((c) => key(c) === '질문'));
    if (headerIdx < 0) throw new Error('"질문" 머리글이 있는 줄을 찾지 못했어요. 확장프로그램에서 받은 양식을 써 주세요.');

    for (const r of rows.slice(0, headerIdx)) {
      const label = key(r[0]);
      if (label === '폼제목' || label === '제목') survey.title = norm(r[1]);
      if (label === '폼설명' || label === '설명') survey.description = norm(r[1]);
    }

    const head = rows[headerIdx].map(key);
    const col = (...names) => head.findIndex((h) => names.includes(h));
    const C = {
      section: col('섹션', '페이지'),
      question: col('질문'),
      type: col('유형', '질문유형'),
      required: col('필수', '필수여부'),
      max: col('최대선택', '최대선택수', '최대선택개수', '최대'),
      other: col('기타보기', '기타'),
    };
    const optionCols = head.map((h, i) => (/^보기\d*$/.test(h) || /^옵션\d+$/.test(h) ? i : -1)).filter((i) => i >= 0);

    let section = null;
    let n = 0;
    rows.slice(headerIdx + 1).forEach((r, i) => {
      const line = headerIdx + 2 + i; // 엑셀 행 번호
      const get = (c) => (c >= 0 ? norm(r[c]) : '');
      const text = get(C.question);
      const options = optionCols.map(get).filter(Boolean);
      if (!text) {
        if (options.length) warnings.push(`${line}행: 질문 칸이 비어 있어서 건너뛰었어요.`);
        return;
      }
      const sec = get(C.section);
      if (sec && sec !== section) {
        survey.blocks.push({ kind: 'section', title: sec });
        section = sec;
      }

      let type = typeOf(get(C.type));
      if (type === 'unknown') {
        warnings.push(`${line}행: 유형 "${get(C.type)}"을(를) 몰라서 보기 유무로 정했어요.`);
        type = null;
      }
      let max = parseInt(get(C.max), 10);
      max = Number.isFinite(max) && max > 0 ? max : null;
      let other = isYes(get(C.other));
      if (!type) type = options.length || other ? (max ? 'checkbox' : 'radio') : 'paragraph';

      if (type === 'short' || type === 'paragraph') {
        if (options.length) warnings.push(`${line}행: ${TYPE_NAME[type]}이라 보기는 넣지 않았어요.`);
        options.length = 0;
        other = false;
      }
      if (type === 'dropdown' && other) { warnings.push(`${line}행: 드롭다운에는 '기타' 보기를 넣을 수 없어요.`); other = false; }
      if (type !== 'checkbox') max = null;
      if ((type === 'radio' || type === 'checkbox' || type === 'dropdown') && !options.length && !other) {
        warnings.push(`${line}행: ${TYPE_NAME[type]}인데 보기가 없어요.`);
      }

      n += 1;
      const title = autoNumber && !/^\d+\s*[.)]/.test(text) ? `${n}. ${text}` : text;
      survey.blocks.push({
        kind: 'question', title, type, options, other, max,
        required: !isNo(get(C.required)),
        description: '',
      });
    });

    if (!survey.blocks.some((b) => b.kind === 'question')) warnings.push('질문이 하나도 없어요. 5행부터 질문을 적어 주세요.');
    return { survey, warnings };
  }

  root.SurveyTemplate = { makeTemplate, surveyFromSheets, HEADERS, TYPES };
})(typeof self !== 'undefined' ? self : this);
