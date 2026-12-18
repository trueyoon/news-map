// 엑셀(.xlsx) 파일 만들기 — 외부 부품 없이 브라우저 안에서 (2026-12-18, 쿼카 "엑셀로 줘")
// XLSXL.make({ sheets:[{ name, cols:[{h, t, w}], rows:[[…]] }] }) → Promise<Blob> · XLSXL.download(file) → 내려받기
// 칸 종류 t: s 글 · n 정수(1,234) · f 소수 · y 연도 · d 날짜(YYYY-MM-DD) · dt 시각(YYYY-MM-DD HH:MM) · u 링크
// 글은 모두 "글"로 넣음(=로 시작해도 계산식이 되지 않음). Node 로도 시험할 수 있음(화면 물건은 download 에서만 씀).
(() => {
  const enc = new TextEncoder();
  const CTRL = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g;
  // 짝 없는 반쪽 글자(깨진 이모지)는 엑셀이 파일을 못 열게 함 → 뺌
  const whole = s => Array.from(s).filter(ch => { const c = ch.codePointAt(0); return c < 0xd800 || c > 0xdfff; }).join("");
  const esc = v => whole(String(v).slice(0, 32000)).replace(CTRL, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  // 링크 주소 다듬기(한글·깨진 % 가 있으면 엑셀이 파일을 고치겠다고 물음). 안 되면 null → 글로만
  const safeUrl = u => { try { return new URL(encodeURI(u.replace(/%(?![0-9a-fA-F]{2})/g, "%25")).replace(/%25([0-9a-fA-F]{2})/g, "%$1")).href; } catch { return null; } };
  const col = i => { let s = ""; for (i++; i; i = Math.floor((i - 1) / 26)) s = String.fromCharCode(65 + (i - 1) % 26) + s; return s; };
  // 엑셀 날짜 번호(1899-12-30 부터 날 수)
  const serial = v => {
    const m = /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2}))?/.exec(String(v));
    return m ? Date.UTC(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0)) / 864e5 + 25569 : null;
  };
  // 모양 번호: 0 글 · 1 머리 · 2 정수 · 3 소수 · 4 날짜 · 5 시각 · 6 링크 · 7 연도 · 8 줄바꿈 글
  const STYLES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="2"><numFmt numFmtId="164" formatCode="yyyy\\-mm\\-dd"/><numFmt numFmtId="165" formatCode="yyyy\\-mm\\-dd\\ hh:mm"/></numFmts><fonts count="3"><font><sz val="11"/><name val="맑은 고딕"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="맑은 고딕"/></font><font><u/><sz val="11"/><color rgb="FF2563EB"/><name val="맑은 고딕"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF7A5230"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="9"><xf/><xf fontId="1" fillId="2" applyFont="1" applyFill="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf><xf numFmtId="3" applyNumberFormat="1"/><xf numFmtId="4" applyNumberFormat="1"/><xf numFmtId="164" applyNumberFormat="1"/><xf numFmtId="165" applyNumberFormat="1"/><xf fontId="2" applyFont="1"/><xf numFmtId="1" applyNumberFormat="1"/><xf applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf></cellXfs></styleSheet>`;
  const ST = { n: 2, f: 3, d: 4, dt: 5, u: 6, y: 7 }, WID = { d: 12, dt: 17, n: 12, f: 13, y: 10, u: 14, s: 12 };

  function sheetXml(sh, first) {
    const links = [], out = [], wrap = !first, text = (ref, v, s) => `<c r="${ref}" t="inlineStr"${s ? ` s="${s}"` : ""}><is><t xml:space="preserve">${esc(v)}</t></is></c>`;
    out.push(`<row r="1" ht="32" customHeight="1">${sh.cols.map((c, i) => text(`${col(i)}1`, c.h, 1)).join("")}</row>`);
    sh.rows.forEach((r, ri) => {
      const n = ri + 2;
      let x = `<row r="${n}">`;
      for (let i = 0; i < sh.cols.length; i++) {
        const v = r[i], t = sh.cols[i].t, ref = `${col(i)}${n}`;
        if (v == null || v === "") continue;
        if (t === "n" || t === "f" || t === "y") x += Number.isFinite(Number(v)) ? `<c r="${ref}" s="${ST[t]}"><v>${Number(v)}</v></c>` : text(ref, v);
        else if (t === "d" || t === "dt") { const s = serial(v); x += s == null ? text(ref, v) : `<c r="${ref}" s="${ST[t]}"><v>${s}</v></c>`; }
        else if (t === "u") { const u = /^https?:\/\//.test(v) && String(v).length < 2000 ? safeUrl(String(v)) : null; if (u) { links.push([ref, u]); x += text(ref, "열기", 6); } else x += text(ref, v); }
        else x += text(ref, v, wrap ? 8 : 0);
      }
      out.push(x + "</row>");
    });
    const last = `${col(sh.cols.length - 1)}${sh.rows.length + 1}`;
    const xml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><dimension ref="A1:${last}"/><sheetViews><sheetView workbookViewId="0"${first ? ' tabSelected="1"' : ""}><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${sh.cols.map((c, i) => `<col min="${i + 1}" max="${i + 1}" width="${c.w || Math.max(WID[c.t] || 12, Math.min(24, c.h.length * 1.6 + 2))}" customWidth="1"/>`).join("")}</cols><sheetData>${out.join("")}</sheetData>${first ? `<autoFilter ref="A1:${last}"/>` : ""}${links.length ? `<hyperlinks>${links.map(([ref], i) => `<hyperlink ref="${ref}" r:id="rId${i + 1}"/>`).join("")}</hyperlinks>` : ""}</worksheet>`;
    const rels = links.length ? `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${links.map(([, u], i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink" Target="${esc(u)}" TargetMode="External"/>`).join("")}</Relationships>` : null;
    return { xml, rels };
  }

  // ── 묶기(zip) ──
  let TAB;
  function crc(b) {
    if (!TAB) { TAB = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; TAB[n] = c >>> 0; } }
    let c = 0xffffffff;
    for (let i = 0; i < b.length; i++) c = TAB[(c ^ b[i]) & 255] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  }
  async function squeeze(b) {
    try { return new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new CompressionStream("deflate-raw"))).arrayBuffer()); } catch { return null; }   // 옛 브라우저면 안 줄이고 그대로
  }
  async function zip(files) {
    const parts = [], dir = [];
    let at = 0;
    for (const [name, text] of files) {
      const nm = enc.encode(name), raw = enc.encode(text), z = await squeeze(raw), body = z && z.length < raw.length ? z : raw, how = body === raw ? 0 : 8, sum = crc(raw);
      const h = new DataView(new ArrayBuffer(30)), d = new DataView(new ArrayBuffer(46));
      h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x800, true); h.setUint16(8, how, true); h.setUint16(12, 33, true);
      h.setUint32(14, sum, true); h.setUint32(18, body.length, true); h.setUint32(22, raw.length, true); h.setUint16(26, nm.length, true);
      d.setUint32(0, 0x02014b50, true); d.setUint16(4, 20, true); d.setUint16(6, 20, true); d.setUint16(8, 0x800, true); d.setUint16(10, how, true); d.setUint16(14, 33, true);
      d.setUint32(16, sum, true); d.setUint32(20, body.length, true); d.setUint32(24, raw.length, true); d.setUint16(28, nm.length, true); d.setUint32(42, at, true);
      parts.push(new Uint8Array(h.buffer), nm, body); dir.push(new Uint8Array(d.buffer), nm);
      at += 30 + nm.length + body.length;
    }
    const size = dir.reduce((s, b) => s + b.length, 0), e = new DataView(new ArrayBuffer(22));
    e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, size, true); e.setUint32(16, at, true);
    return new Blob([...parts, ...dir, new Uint8Array(e.buffer)], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
  }

  async function make(file) {
    const X = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>', sh = file.sheets.map((s, i) => sheetXml(s, i === 0)), O = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
    const files = [
      ["[Content_Types].xml", `${X}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sh.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("")}</Types>`],
      ["_rels/.rels", `${X}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${O}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
      ["xl/workbook.xml", `${X}<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="${O}"><sheets>${file.sheets.map((s, i) => `<sheet name="${esc(s.name.replace(/[\\/?*[\]:]/g, " ").slice(0, 31))}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("")}</sheets><definedNames><definedName name="_xlnm._FilterDatabase" localSheetId="0" hidden="1">'${esc(file.sheets[0].name)}'!$A$1:$${col(file.sheets[0].cols.length - 1)}$${file.sheets[0].rows.length + 1}</definedName></definedNames></workbook>`],
      ["xl/_rels/workbook.xml.rels", `${X}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sh.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${O}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join("")}<Relationship Id="rId${sh.length + 1}" Type="${O}/styles" Target="styles.xml"/></Relationships>`],
      ["xl/styles.xml", STYLES],
    ];
    sh.forEach((s, i) => { files.push([`xl/worksheets/sheet${i + 1}.xml`, s.xml]); if (s.rels) files.push([`xl/worksheets/_rels/sheet${i + 1}.xml.rels`, s.rels]); });
    return zip(files);
  }
  async function download(file) {
    const a = document.createElement("a"), url = URL.createObjectURL(await make(file));
    a.href = url; a.download = file.filename || "자료.xlsx";
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60e3);
  }
  globalThis.XLSXL = { make, download };
})();
