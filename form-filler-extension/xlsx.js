// 엑셀(.xlsx) 파일을 외부 라이브러리 없이 읽고 쓴다.
// .xlsx는 XML 파일 몇 개를 zip으로 묶은 것이다.
//   쓰기: 압축하지 않은(store) zip으로 만든다.
//   읽기: 크롬에 내장된 DecompressionStream('deflate-raw')으로 푼다.
(function (root) {
  // ---------- zip ----------
  const CRC_TABLE = (() => {
    const t = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      t[n] = c >>> 0;
    }
    return t;
  })();
  function crc32(bytes) {
    let c = 0xffffffff;
    for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  }

  function zipStore(files) {
    const enc = new TextEncoder();
    const parts = [];
    const central = [];
    let offset = 0;
    for (const f of files) {
      const name = enc.encode(f.name);
      const data = typeof f.data === 'string' ? enc.encode(f.data) : f.data;
      const crc = crc32(data);
      const lh = new DataView(new ArrayBuffer(30));
      lh.setUint32(0, 0x04034b50, true);
      lh.setUint16(4, 20, true);
      lh.setUint16(6, 0x0800, true); // 파일 이름 UTF-8
      lh.setUint16(12, 0x21, true); // 1980-01-01
      lh.setUint32(14, crc, true);
      lh.setUint32(18, data.length, true);
      lh.setUint32(22, data.length, true);
      lh.setUint16(26, name.length, true);
      parts.push(new Uint8Array(lh.buffer), name, data);

      const ch = new DataView(new ArrayBuffer(46));
      ch.setUint32(0, 0x02014b50, true);
      ch.setUint16(4, 20, true);
      ch.setUint16(6, 20, true);
      ch.setUint16(8, 0x0800, true);
      ch.setUint16(14, 0x21, true);
      ch.setUint32(16, crc, true);
      ch.setUint32(20, data.length, true);
      ch.setUint32(24, data.length, true);
      ch.setUint16(28, name.length, true);
      ch.setUint32(42, offset, true);
      central.push(new Uint8Array(ch.buffer), name);
      offset += 30 + name.length + data.length;
    }
    const cdSize = central.reduce((s, c) => s + c.length, 0);
    const end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true);
    end.setUint16(8, files.length, true);
    end.setUint16(10, files.length, true);
    end.setUint32(12, cdSize, true);
    end.setUint32(16, offset, true);
    return new Blob([...parts, ...central, new Uint8Array(end.buffer)], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
  }

  async function unzip(buffer) {
    const u8 = new Uint8Array(buffer);
    const dv = new DataView(buffer);
    let eocd = -1;
    for (let i = u8.length - 22; i >= Math.max(0, u8.length - 65557); i--) {
      if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
    }
    if (eocd < 0) throw new Error('엑셀(.xlsx) 파일이 아니에요. 엑셀에서 "Excel 통합 문서(.xlsx)"로 저장해 주세요.');
    const dec = new TextDecoder();
    const entries = {};
    let p = dv.getUint32(eocd + 16, true);
    const count = dv.getUint16(eocd + 10, true);
    for (let k = 0; k < count && dv.getUint32(p, true) === 0x02014b50; k++) {
      const method = dv.getUint16(p + 10, true);
      const csize = dv.getUint32(p + 20, true);
      const nlen = dv.getUint16(p + 28, true);
      const xlen = dv.getUint16(p + 30, true);
      const clen = dv.getUint16(p + 32, true);
      const lho = dv.getUint32(p + 42, true);
      const name = dec.decode(u8.subarray(p + 46, p + 46 + nlen));
      p += 46 + nlen + xlen + clen;
      const start = lho + 30 + dv.getUint16(lho + 26, true) + dv.getUint16(lho + 28, true);
      entries[name.replace(/^\//, '')] = { method, data: u8.subarray(start, start + csize) };
    }
    return async (name) => {
      const e = entries[name.replace(/^\//, '')];
      if (!e) return null;
      let bytes = e.data;
      if (e.method === 8) {
        const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
        bytes = new Uint8Array(await new Response(stream).arrayBuffer());
      } else if (e.method !== 0) {
        throw new Error('이 엑셀 파일의 압축 방식은 읽을 수 없어요.');
      }
      return dec.decode(bytes);
    };
  }

  // ---------- 읽기 ----------
  const xml = (text) => new DOMParser().parseFromString(text, 'application/xml');
  const tags = (node, name) => [...node.getElementsByTagNameNS('*', name)];
  const attr = (el, local) => {
    for (const a of el.attributes) if (a.localName === local) return a.value;
    return null;
  };
  // "t" 글자만 모으고 일본어 후리가나(rPh)는 뺀다
  const textOf = (el) => tags(el, 't').filter((t) => !t.closest || !t.parentNode || t.parentNode.localName !== 'rPh').map((t) => t.textContent).join('');
  const colIndex = (ref) => {
    let n = 0;
    for (const ch of ref.replace(/\d+$/, '')) n = n * 26 + (ch.charCodeAt(0) - 64);
    return n - 1;
  };

  // 반환: [{ name, rows: string[][] }]
  async function readXlsx(buffer) {
    const read = await unzip(buffer);
    const wbText = await read('xl/workbook.xml');
    if (!wbText) throw new Error('엑셀 통합 문서 구조를 찾지 못했어요.');
    const relsText = await read('xl/_rels/workbook.xml.rels');
    const targets = {};
    if (relsText) for (const r of tags(xml(relsText), 'Relationship')) targets[r.getAttribute('Id')] = r.getAttribute('Target');

    const sst = [];
    const sstText = await read('xl/sharedStrings.xml');
    if (sstText) for (const si of tags(xml(sstText), 'si')) sst.push(textOf(si));

    const sheets = [];
    for (const s of tags(xml(wbText), 'sheet')) {
      let target = targets[attr(s, 'id')] || '';
      target = target.startsWith('/') ? target.slice(1) : `xl/${target}`;
      const sheetText = await read(target);
      if (!sheetText) continue;
      const rows = [];
      for (const row of tags(xml(sheetText), 'row')) {
        const r = parseInt(row.getAttribute('r'), 10) - 1;
        const cells = [];
        let next = 0;
        for (const c of tags(row, 'c')) {
          const ref = c.getAttribute('r');
          const ci = ref ? colIndex(ref) : next;
          next = ci + 1;
          const type = c.getAttribute('t');
          const v = tags(c, 'v')[0]?.textContent ?? '';
          let value;
          if (type === 's') value = sst[parseInt(v, 10)] ?? '';
          else if (type === 'inlineStr') value = textOf(c);
          else if (type === 'b') value = v === '1' ? 'TRUE' : 'FALSE';
          else value = v;
          cells[ci] = value;
        }
        rows[Number.isNaN(r) ? rows.length : r] = Array.from(cells, (x) => x ?? '');
      }
      sheets.push({ name: s.getAttribute('name'), rows: Array.from(rows, (x) => x ?? []) });
    }
    return sheets;
  }

  // ---------- 쓰기 ----------
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
    // 엑셀이 받지 않는 제어 문자 제거
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');
  const colName = (i) => {
    let s = '';
    for (i += 1; i > 0; i = Math.floor((i - 1) / 26)) s = String.fromCharCode(65 + ((i - 1) % 26)) + s;
    return s;
  };

  // 서식 번호: 0 기본, 1 머리글, 2 이름표, 3 입력칸, 4 안내 문구, 5 가운데 입력칸, 6 제목
  const STYLES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<fonts count="5">
<font><sz val="11"/><name val="맑은 고딕"/><family val="2"/></font>
<font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="맑은 고딕"/><family val="2"/></font>
<font><b/><sz val="11"/><color rgb="FF8A3E0E"/><name val="맑은 고딕"/><family val="2"/></font>
<font><sz val="10"/><color rgb="FF6B6B6B"/><name val="맑은 고딕"/><family val="2"/></font>
<font><b/><sz val="14"/><color rgb="FFD9661A"/><name val="맑은 고딕"/><family val="2"/></font>
</fonts>
<fills count="4">
<fill><patternFill patternType="none"/></fill>
<fill><patternFill patternType="gray125"/></fill>
<fill><patternFill patternType="solid"><fgColor rgb="FFF08A24"/><bgColor indexed="64"/></patternFill></fill>
<fill><patternFill patternType="solid"><fgColor rgb="FFFFF1E2"/><bgColor indexed="64"/></patternFill></fill>
</fills>
<borders count="2">
<border><left/><right/><top/><bottom/><diagonal/></border>
<border><left style="thin"><color rgb="FFD9D9D9"/></left><right style="thin"><color rgb="FFD9D9D9"/></right><top style="thin"><color rgb="FFD9D9D9"/></top><bottom style="thin"><color rgb="FFD9D9D9"/></bottom><diagonal/></border>
</borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="7">
<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
<xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
<xf numFmtId="0" fontId="2" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>
<xf numFmtId="0" fontId="3" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf>
<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
<xf numFmtId="0" fontId="4" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment vertical="center"/></xf>
</cellXfs>
<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`;

  // sheet: { name, rows: [[cell]], cols: [너비], heights: {행번호(1부터): 높이}, freezeRows, merges: ['B1:P1'], validations: [{ sqref, list } | { sqref, whole: [최소, 최대] }] }
  // cell: 문자열 | 숫자 | { v, s } (s = 서식 번호)
  function sheetXml(sheet, selected) {
    const out = [];
    out.push('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>');
    out.push('<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">');
    out.push(`<sheetViews><sheetView workbookViewId="0"${selected ? ' tabSelected="1"' : ''}>`);
    if (sheet.freezeRows) out.push(`<pane ySplit="${sheet.freezeRows}" topLeftCell="A${sheet.freezeRows + 1}" activePane="bottomLeft" state="frozen"/>`);
    out.push('</sheetView></sheetViews><sheetFormatPr defaultRowHeight="18"/>');
    if (sheet.cols?.length) {
      out.push('<cols>');
      sheet.cols.forEach((w, i) => out.push(`<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`));
      out.push('</cols>');
    }
    out.push('<sheetData>');
    sheet.rows.forEach((row, ri) => {
      const r = ri + 1;
      const ht = sheet.heights?.[r];
      out.push(`<row r="${r}"${ht ? ` ht="${ht}" customHeight="1"` : ''}>`);
      (row || []).forEach((cell, ci) => {
        if (cell === undefined || cell === null) return;
        const { v, s } = typeof cell === 'object' ? cell : { v: cell, s: 0 };
        const ref = `${colName(ci)}${r}`;
        const st = s ? ` s="${s}"` : '';
        if (v === '' || v === undefined || v === null) out.push(`<c r="${ref}"${st}/>`);
        else if (typeof v === 'number') out.push(`<c r="${ref}"${st}><v>${v}</v></c>`);
        else out.push(`<c r="${ref}"${st} t="inlineStr"><is><t xml:space="preserve">${esc(v)}</t></is></c>`);
      });
      out.push('</row>');
    });
    out.push('</sheetData>');
    if (sheet.merges?.length) {
      out.push(`<mergeCells count="${sheet.merges.length}">`);
      sheet.merges.forEach((m) => out.push(`<mergeCell ref="${m}"/>`));
      out.push('</mergeCells>');
    }
    if (sheet.validations?.length) {
      out.push(`<dataValidations count="${sheet.validations.length}">`);
      for (const v of sheet.validations) {
        if (v.list) {
          out.push(`<dataValidation type="list" allowBlank="1" showInputMessage="1" showErrorMessage="1" errorTitle="고를 수 있는 값" error="${esc(`목록에서 골라 주세요: ${v.list.join(', ')}`)}" sqref="${v.sqref}"><formula1>"${esc(v.list.join(','))}"</formula1></dataValidation>`);
        } else if (v.whole) {
          out.push(`<dataValidation type="whole" operator="between" allowBlank="1" showErrorMessage="1" errorTitle="숫자만" error="${esc(`${v.whole[0]}~${v.whole[1]} 사이의 숫자를 적어 주세요.`)}" sqref="${v.sqref}"><formula1>${v.whole[0]}</formula1><formula2>${v.whole[1]}</formula2></dataValidation>`);
        }
      }
      out.push('</dataValidations>');
    }
    out.push('</worksheet>');
    return out.join('');
  }

  function writeXlsx(sheets) {
    const files = [];
    files.push({
      name: '[Content_Types].xml',
      data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="xml" ContentType="application/xml"/>
<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('\n')}
</Types>`,
    });
    files.push({
      name: '_rels/.rels',
      data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    });
    files.push({
      name: 'xl/workbook.xml',
      data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><bookViews><workbookView activeTab="0"/></bookViews><sheets>${sheets.map((s, i) => `<sheet name="${esc(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`,
    });
    files.push({
      name: 'xl/_rels/workbook.xml.rels',
      data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`,
    });
    files.push({ name: 'xl/styles.xml', data: STYLES });
    sheets.forEach((s, i) => files.push({ name: `xl/worksheets/sheet${i + 1}.xml`, data: sheetXml(s, i === 0) }));
    return zipStore(files);
  }

  root.XLSX_LITE = { readXlsx, writeXlsx, colName };
})(typeof self !== 'undefined' ? self : this);
