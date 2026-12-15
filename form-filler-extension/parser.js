// 설문지 마크다운(docs/설문지.md 형식)을 구글폼 입력용 데이터로 바꾼다.
//
// 읽는 규칙
//   # 제목                      → 폼 제목
//   제목 다음 문단               → 폼 설명
//   ## 소제목                   → 섹션
//   **1. 질문**  또는 1. 질문    → 질문
//   - [ ] 보기  또는 - 보기      → 보기 (보기가 있으면 객관식)
//   - [ ] 기타: ____            → '기타' 보기
//   질문에 "(최대 N개)"          → 체크박스 + 최대 N개 제한
//   질문에 "비워 두" / "(선택)"   → 필수 아님 (그 외는 필수)
//   보기가 없는 질문             → 장문형 (질문에 "단답"이 있으면 단답형)
(function (root) {
  const MAX_RE = /\(\s*최대\s*(\d+)\s*개\s*\)|\(\s*(?:up to|max(?:imum)?)\s*(\d+)\s*\)/i;
  const MULTI_RE = /복수\s*선택|모두\s*골라|all that apply/i;
  const OPTIONAL_RE = /비워\s*두|\(\s*선택\s*\)|\(\s*optional\s*\)/i;
  const OTHER_RE = /^(기타|other)\s*([:：(（]|$)/i;

  const clean = (s) => s.replace(/\*\*|__|`/g, '').replace(/\s+/g, ' ').trim();

  function finalize(q) {
    const m = q.title.match(MAX_RE);
    if (q.options.length || q.other) {
      q.type = m || MULTI_RE.test(q.title) ? 'checkbox' : 'radio';
      q.max = m ? parseInt(m[1] || m[2], 10) : null;
    } else {
      q.type = /단답|짧게|short answer/i.test(q.title) ? 'short' : 'paragraph';
      q.max = null;
    }
    q.required = !OPTIONAL_RE.test(q.title);
    q.description = q.descLines.join('\n');
    delete q.descLines;
    return q;
  }

  function parseSurveyMarkdown(md) {
    const survey = { title: '', description: '', blocks: [] };
    const desc = [];
    let started = false; // 첫 구분선, 섹션, 질문이 나오면 true
    let q = null;

    const flush = () => {
      if (q) survey.blocks.push(finalize(q));
      q = null;
    };

    for (const raw of md.replace(/\r\n?/g, '\n').split('\n')) {
      const line = raw.trim();
      if (!line) continue;
      let m;

      // 밑줄만 있는 줄: 주관식 답 칸
      if (/^_{3,}$/.test(line)) {
        if (q) q.longAnswer = true;
        else { flush(); started = true; }
        continue;
      }
      if (/^(-{3,}|\*{3,})$/.test(line)) { flush(); started = true; continue; }

      if (!survey.title && (m = line.match(/^#\s+(.+)/))) { survey.title = clean(m[1]); continue; }

      if ((m = line.match(/^#{2,6}\s+(.+)/))) {
        flush(); started = true;
        survey.blocks.push({ kind: 'section', title: clean(m[1]) });
        continue;
      }

      if (!/^[-*+]\s/.test(line) && (m = line.match(/^(?:\*\*|__)?\s*(?:Q\s*)?(\d+)\s*[.)]\s*(.+?)\s*(?:\*\*|__)?$/i))) {
        flush(); started = true;
        q = { kind: 'question', title: clean(`${m[1]}. ${m[2]}`), options: [], other: false, descLines: [] };
        continue;
      }

      if ((m = line.match(/^[-*+]\s+(?:\[[ xX]?\]\s*)?(.+)$/))) {
        if (!q) continue;
        const text = clean(m[1]).replace(/[_＿]{2,}\s*$/, '').trim();
        if (OTHER_RE.test(text)) q.other = true;
        else if (text) q.options.push(text);
        continue;
      }

      // 그 밖의 문장
      if (q && !q.options.length) q.descLines.push(clean(line)); // 질문 아래 안내 문구
      else if (!started) desc.push(clean(line));                // 폼 설명
      // 마지막 인사말 등은 무시
    }
    flush();
    survey.description = desc.join('\n');
    return survey;
  }

  root.parseSurveyMarkdown = parseSurveyMarkdown;
  if (typeof module !== 'undefined') module.exports = { parseSurveyMarkdown };
})(typeof self !== 'undefined' ? self : this);
