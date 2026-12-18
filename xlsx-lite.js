// 엑셀(.xlsx) 파일 만들기 — 외부 부품 없이 브라우저 안에서 (2026-12-18, 쿼카 "엑셀로 줘")
// XLSXL.make({ sheets:[{ name, cols:[{h, t, w}], rows:[[…]] }] }) → Promise<Blob> · XLSXL.download(file) → 내려받기
// 칸 종류 t: s 글 · n 정수(1,234) · f 소수 · y 연도 · d 날짜(YYYY-MM-DD) · dt 시각(YYYY-MM-DD HH:MM) · u 링크
// 시트에 tone(data·note·info — 머리글 색), charts:[{x 날짜 칸, y 숫자 칸}](진짜 엑셀 그래프)도 줄 수 있음. 양식은 사용자가 고친 파일(2026-12-18)을 따름.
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
  // ── 양식 (2026-12-18 사용자가 고친 엑셀 그대로) ──
  // 모두 가운데 정렬 + 얇은 테두리 + 눈금선 없음. 머리글 색: 자료 하늘(D9E1F2)·정리한 표 주황(ED7D31, 흰 글씨)·안내 연두(C6E0B4).
  // 전일 대비 같은 등락 칸 = 굵게, 오름 빨강·내림 파랑 / 거래량 = 굵게 / 첫 칸이 "분석"·"전망"인 줄 = 굵은 빨강
  const FONTS = { base: "", bold: "<b/>", red: '<b/><color rgb="FFFF0000"/>', blue: '<b/><color rgb="FF4472C4"/>', white: '<b/><color rgb="FFFFFFFF"/>', link: '<u/><color rgb="FF2563EB"/>' };
  const FILLS = { none: null, data: "FFD9E1F2", note: "FFED7D31", info: "FFC6E0B4" };
  const NUM = { g: 0, n: 3, f: 4, y: 1, d: 164, dt: 165 };
  const FK = Object.keys(FONTS), LK = Object.keys(FILLS);
  function book() {                                                  // 쓰인 모양만 모아 번호를 줌
    const keys = ["base|none|g|0|0"], at = new Map([[keys[0], 0]]);
    return {
      of(font, fill, num, wrap) { const k = `${font}|${fill}|${num}|${wrap ? 1 : 0}|1`; if (!at.has(k)) { at.set(k, keys.length); keys.push(k); } return at.get(k); },
      xml() {
        const side = n => `<${n} style="thin"><color rgb="FF000000"/></${n}>`;
        return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="2"><numFmt numFmtId="164" formatCode="yyyy\\-mm\\-dd"/><numFmt numFmtId="165" formatCode="yyyy\\-mm\\-dd\\ hh:mm"/></numFmts><fonts count="${FK.length}">${FK.map(k => { const m = /^((?:<[bu]\/>)*)(.*)$/.exec(FONTS[k]); return `<font>${m[1]}<sz val="11"/>${m[2]}<name val="맑은 고딕"/></font>`; }).join("")}</fonts><fills count="${LK.length + 1}"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>${LK.slice(1).map(k => `<fill><patternFill patternType="solid"><fgColor rgb="${FILLS[k]}"/></patternFill></fill>`).join("")}</fills><borders count="2"><border/><border>${["left", "right", "top", "bottom"].map(side).join("")}</border></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="${keys.length}">${keys.map(k => { const [f, l, n, w, b] = k.split("|"); return b === "0" ? "<xf/>" : `<xf numFmtId="${NUM[n]}" fontId="${FK.indexOf(f)}" fillId="${l === "none" ? 0 : LK.indexOf(l) + 1}" borderId="1" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"${w === "1" ? ' wrapText="1"' : ""}/></xf>`; }).join("")}</cellXfs></styleSheet>`;
      },
    };
  }
  const WID = { d: 13, dt: 17, n: 14, f: 14, y: 10, u: 14, s: 12 };
  const SIGN = /대비|변화|등락|뒤 주가/, STRONG = /거래량/, HOT = new Set(["분석", "전망"]);
  const span = v => Array.from(String(v)).reduce((n, ch) => n + (ch.codePointAt(0) > 0x2e7f ? 1.95 : 1.05), 0);
  const widthOf = c => c.w || Math.max(WID[c.t] || 12, Math.min(24, span(c.h) + 4));
  // 글이 몇 줄로 접히는지(줄 높이)
  const linesOf = (v, w) => String(v).split("\n").reduce((n, s) => n + Math.max(1, Math.ceil(span(s) / Math.max(6, w - 1.5))), 0);

  function sheetXml(sh, first, bk) {
    const links = [], out = [], tone = FILLS[sh.tone] ? sh.tone : "data", W = sh.cols.map(widthOf);
    const text = (ref, v, s) => `<c r="${ref}" t="inlineStr" s="${s}"><is><t xml:space="preserve">${esc(v)}</t></is></c>`;
    const head = bk.of(tone === "note" ? "white" : "bold", tone, "g", true);
    out.push(`<row r="1" ht="32" customHeight="1">${sh.cols.map((c, i) => text(`${col(i)}1`, c.h, head)).join("")}</row>`);
    sh.rows.forEach((r, ri) => {
      const n = ri + 2, hot = tone === "note" && HOT.has(r[0]), cells = [];
      let tall = 1;
      for (let i = 0; i < sh.cols.length; i++) {
        const c = sh.cols[i], v = r[i], t = c.t, ref = `${col(i)}${n}`, font = hot ? "red" : STRONG.test(c.h) ? "bold" : "base";
        if (v == null || v === "") { cells.push(`<c r="${ref}" s="${bk.of(font, "none", "g", false)}"/>`); continue; }
        if ((t === "n" || t === "f" || t === "y") && Number.isFinite(Number(v))) {
          const x = Number(v), f = !hot && t !== "y" && SIGN.test(c.h) && x ? (x > 0 ? "red" : "blue") : font;
          cells.push(`<c r="${ref}" s="${bk.of(f, "none", c.mix && Number.isInteger(x) ? "n" : t, false)}"><v>${x}</v></c>`);
          continue;
        }
        const day = t === "d" || t === "dt" ? serial(v) : null;
        if (day != null) { cells.push(`<c r="${ref}" s="${bk.of(font, "none", t, false)}"><v>${day}</v></c>`); continue; }
        if (t === "u") { const u = /^https?:\/\//.test(v) && String(v).length < 2000 ? safeUrl(String(v)) : null; if (u) { links.push([ref, u]); cells.push(text(ref, "열기", bk.of("link", "none", "g", false))); continue; } }
        if (tone === "note") { const m = /https?:\/\/[^\s)]+/.exec(String(v)), u = m && m[0].length < 2000 ? safeUrl(m[0]) : null; if (u) links.push([ref, u]); }   // 글 속 주소도 누르면 열리게
        tall = Math.max(tall, linesOf(v, W[i]));
        cells.push(text(ref, v, bk.of(font, "none", "g", true)));
      }
      out.push(`<row r="${n}" ht="${Math.min(400, Math.round((tall * 16.5 + 0.4) * 10) / 10)}" customHeight="1">${cells.join("")}</row>`);
    });
    const last = `${col(sh.cols.length - 1)}${sh.rows.length + 1}`, charts = (sh.charts || []).filter(c => sh.cols[c.x] && sh.cols[c.y]);
    const xml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><dimension ref="A1:${last}"/><sheetViews><sheetView showGridLines="0" workbookViewId="0"${first ? ' tabSelected="1"' : ""}><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${W.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join("")}</cols><sheetData>${out.join("")}</sheetData>${first ? `<autoFilter ref="A1:${last}"/>` : ""}${links.length ? `<hyperlinks>${links.map(([ref], i) => `<hyperlink ref="${ref}" r:id="rId${i + 1}"/>`).join("")}</hyperlinks>` : ""}${charts.length ? '<drawing r:id="rIdD"/>' : ""}</worksheet>`;
    return { xml, links, charts, W };
  }

  // ── 그래프(진짜 엑셀 차트 — 표 값을 바꾸면 같이 바뀜) ──
  const C = "http://schemas.openxmlformats.org/drawingml/2006/chart", A = "http://schemas.openxmlformats.org/drawingml/2006/main", R = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
  const fmt = v => (Math.abs(v) >= 1000 ? Math.round(v).toLocaleString("en-US") : String(Math.round(v * 100) / 100));
  const day = (v, year) => { const m = /^\d{2}(\d{2})-(\d{2})-(\d{2})/.exec(String(v)); return m ? `${year ? `${m[1]}/` : ""}${+m[2]}/${+m[3]}` : ""; };
  function chartXml(sh, { x, y }) {
    const pts = sh.rows.map((r, i) => ({ i, d: serial(r[x]), raw: r[x], v: r[y] == null || r[y] === "" ? NaN : Number(r[y]) })), ok = pts.filter(p => p.d != null && Number.isFinite(p.v));
    if (ok.length < 3) return null;
    const lo = ok.reduce((a, b) => (b.v < a.v ? b : a)), hi = ok.reduce((a, b) => (b.v > a.v ? b : a)), now = ok.reduce((a, b) => (b.d > a.d ? b : a)), gap = hi.v - lo.v;
    const pad = gap * 0.18 || Math.abs(hi.v) * 0.02 || 1, unit = 10 ** Math.floor(Math.log10(pad)), min = Math.floor((lo.v - pad) / unit) * unit, max = Math.ceil((hi.v + pad) / unit) * unit;   // 0 부터가 아니라 움직인 폭에 맞춰 — 변동이 잘 보이게
    // 가로축 = 날짜(분산형). 꺾은선+날짜축은 엑셀이 점을 날짜순으로 다시 세워 최고·최저 표시가 엉뚱한 점에 붙음(표가 최신순이라) — 2026-12-18
    const first = Math.floor(Math.min(...ok.map(p => p.d))), days = Math.ceil(now.d) - first || 1, step = days > 200 ? 31 * Math.ceil(days / 31 / 12) : Math.max(1, Math.ceil(days / 10)), x0 = first, x1 = Math.ceil(now.d) + Math.max(1, Math.round(days * 0.06));
    const many = new Set(ok.map(p => p.d)).size < ok.length;                  // 같은 날 여러 건(실거래)이면 선 없이 점만
    const q = `'${sh.name.replace(/'/g, "''")}'`, n = sh.rows.length + 1, ref = i => `${esc(q)}!$${col(i)}$2:$${col(i)}$${n}`, name = sh.cols[y].h;
    const T = (s, sz, b, c) => `<a:r><a:rPr lang="ko-KR" sz="${sz}" b="${b}"><a:solidFill><a:srgbClr val="${c}"/></a:solidFill></a:rPr><a:t>${esc(s)}</a:t></a:r>`;
    const sub = `최저 ${fmt(lo.v)} (${day(lo.raw, days > 200)}) ~ 최고 ${fmt(hi.v)} (${day(hi.raw, days > 200)}) · 변동폭 ${fmt(gap)}${lo.v > 0 ? ` (${Math.round(gap / lo.v * 1000) / 10}%)` : ""}`;
    const mark = new Map([[hi.i, ["t", "FF0000"]], [lo.i, ["b", "4472C4"]]]);
    if (!mark.has(now.i)) mark.set(now.i, ["r", "404040"]);
    const label = [...mark].sort((a, b) => a[0] - b[0]).map(([i, [pos, c]]) => `<c:dLbl><c:idx val="${i}"/><c:numFmt formatCode="#,##0.##" sourceLinked="0"/><c:spPr><a:noFill/><a:ln><a:noFill/></a:ln></c:spPr><c:txPr><a:bodyPr/><a:lstStyle/><a:p><a:pPr><a:defRPr sz="1000" b="1"><a:solidFill><a:srgbClr val="${c}"/></a:solidFill></a:defRPr></a:pPr><a:endParaRPr lang="ko-KR"/></a:p></c:txPr><c:dLblPos val="${pos}"/><c:showLegendKey val="0"/><c:showVal val="1"/><c:showCatName val="0"/><c:showSerName val="0"/><c:showPercent val="0"/><c:showBubbleSize val="0"/></c:dLbl>`).join("").replace(/#,##0\.##/g, Math.abs(hi.v) >= 1000 ? "#,##0" : "#,##0.00");
    const cache = (f, k) => `<c:numRef><c:f>${ref(f)}</c:f><c:numCache><c:formatCode>${k === "d" ? "yyyy\\-mm\\-dd" : "General"}</c:formatCode><c:ptCount val="${pts.length}"/>${pts.map(p => (Number.isFinite(p[k]) && p[k] != null ? `<c:pt idx="${p.i}"><c:v>${p[k]}</c:v></c:pt>` : "")).join("")}</c:numCache></c:numRef>`;
    const small = '<c:txPr><a:bodyPr/><a:lstStyle/><a:p><a:pPr><a:defRPr sz="900"><a:solidFill><a:srgbClr val="595959"/></a:solidFill></a:defRPr></a:pPr><a:endParaRPr lang="ko-KR"/></a:p></c:txPr>';
    const dot = many || ok.length <= 70 ? `<c:marker><c:symbol val="circle"/><c:size val="5"/><c:spPr><a:solidFill><a:srgbClr val="4472C4"/></a:solidFill><a:ln><a:noFill/></a:ln></c:spPr></c:marker>` : '<c:marker><c:symbol val="none"/></c:marker>';
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><c:chartSpace xmlns:c="${C}" xmlns:a="${A}" xmlns:r="${R}"><c:roundedCorners val="0"/><c:chart><c:title><c:tx><c:rich><a:bodyPr/><a:lstStyle/><a:p>${T(name, 1300, 1, "262626")}</a:p><a:p>${T(sub, 1000, 0, "595959")}</a:p></c:rich></c:tx><c:overlay val="0"/></c:title><c:autoTitleDeleted val="0"/><c:plotArea><c:layout/><c:scatterChart><c:scatterStyle val="lineMarker"/><c:varyColors val="0"/><c:ser><c:idx val="0"/><c:order val="0"/><c:tx><c:strRef><c:f>${esc(q)}!$${col(y)}$1</c:f><c:strCache><c:ptCount val="1"/><c:pt idx="0"><c:v>${esc(name)}</c:v></c:pt></c:strCache></c:strRef></c:tx><c:spPr><a:ln w="28575" cap="rnd">${many ? "<a:noFill/>" : '<a:solidFill><a:srgbClr val="4472C4"/></a:solidFill><a:round/>'}</a:ln></c:spPr>${dot}<c:dLbls>${label}<c:showLegendKey val="0"/><c:showVal val="0"/><c:showCatName val="0"/><c:showSerName val="0"/><c:showPercent val="0"/><c:showBubbleSize val="0"/></c:dLbls><c:xVal>${cache(x, "d")}</c:xVal><c:yVal>${cache(y, "v")}</c:yVal><c:smooth val="0"/></c:ser><c:axId val="111"/><c:axId val="222"/></c:scatterChart><c:valAx><c:axId val="111"/><c:scaling><c:orientation val="minMax"/><c:max val="${x1}"/><c:min val="${x0}"/></c:scaling><c:delete val="0"/><c:axPos val="b"/><c:numFmt formatCode="${days > 200 ? "yy&quot;/&quot;m" : "m&quot;/&quot;d"}" sourceLinked="0"/><c:majorTickMark val="out"/><c:minorTickMark val="none"/><c:tickLblPos val="low"/><c:spPr><a:ln w="9525"><a:solidFill><a:srgbClr val="BFBFBF"/></a:solidFill></a:ln></c:spPr>${small}<c:crossAx val="222"/><c:crosses val="min"/><c:crossBetween val="midCat"/><c:majorUnit val="${step}"/></c:valAx><c:valAx><c:axId val="222"/><c:scaling><c:orientation val="minMax"/><c:max val="${max}"/><c:min val="${min}"/></c:scaling><c:delete val="0"/><c:axPos val="l"/><c:majorGridlines><c:spPr><a:ln w="6350"><a:solidFill><a:srgbClr val="E7E6E6"/></a:solidFill></a:ln></c:spPr></c:majorGridlines><c:numFmt formatCode="${Math.abs(hi.v) >= 1000 ? "#,##0" : "#,##0.00"}" sourceLinked="0"/><c:majorTickMark val="none"/><c:minorTickMark val="none"/><c:tickLblPos val="nextTo"/><c:spPr><a:ln><a:noFill/></a:ln></c:spPr>${small}<c:crossAx val="111"/><c:crosses val="min"/><c:crossBetween val="midCat"/></c:valAx></c:plotArea><c:plotVisOnly val="0"/><c:dispBlanksAs val="span"/></c:chart><c:spPr><a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill><a:ln w="9525"><a:solidFill><a:srgbClr val="000000"/></a:solidFill></a:ln></c:spPr></c:chartSpace>`;
  }
  // 자리: 짧은 표(60줄까지)는 표 바로 아래, 긴 표는 오른쪽 위(맨 아래까지 안 내려가도 보이게)
  function drawingXml(sh, W, n) {
    const below = sh.rows.length <= 60, wide = W.reduce((a, b) => a + b, 0) * 8 + W.length * 5, cx = Math.round(Math.max(560, Math.min(900, below ? wide : 720))), cy = 340;
    const D = "http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing";
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><xdr:wsDr xmlns:xdr="${D}" xmlns:a="${A}">${Array.from({ length: n }, (_, i) => `<xdr:oneCellAnchor><xdr:from><xdr:col>${below ? 0 : sh.cols.length + 1}</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>${(below ? sh.rows.length + 2 : 1) + i * 17}</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:from><xdr:ext cx="${cx * 9525}" cy="${cy * 9525}"/><xdr:graphicFrame macro=""><xdr:nvGraphicFramePr><xdr:cNvPr id="${i + 2}" name="그래프 ${i + 1}"/><xdr:cNvGraphicFramePr/></xdr:nvGraphicFramePr><xdr:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/></xdr:xfrm><a:graphic><a:graphicData uri="${C}"><c:chart xmlns:c="${C}" xmlns:r="${R}" r:id="rId${i + 1}"/></a:graphicData></a:graphic></xdr:graphicFrame><xdr:clientData/></xdr:oneCellAnchor>`).join("")}</xdr:wsDr>`;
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
    const X = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>', P = "http://schemas.openxmlformats.org/package/2006", bk = book();
    // 시트 이름을 먼저 다듬어야 그래프가 가리키는 이름과 같음
    const sheets = file.sheets.map(s => ({ ...s, name: s.name.replace(/[\\/?*[\]:]/g, " ").slice(0, 31) })), parts = [], types = [], rel = list => `${X}<Relationships xmlns="${P}/relationships">${list.join("")}</Relationships>`;
    let charts = 0, drawings = 0;
    sheets.forEach((s, i) => {
      const o = sheetXml(s, i === 0, bk), made = o.charts.map(c => chartXml(s, c)).filter(Boolean), list = o.links.map(([, u], k) => `<Relationship Id="rId${k + 1}" Type="${R}/hyperlink" Target="${esc(u)}" TargetMode="External"/>`);
      parts.push([`xl/worksheets/sheet${i + 1}.xml`, made.length ? o.xml : o.xml.replace('<drawing r:id="rIdD"/>', "")]);
      if (made.length) {
        const d = ++drawings, ids = made.map(x => { parts.push([`xl/charts/chart${++charts}.xml`, x]); types.push([`/xl/charts/chart${charts}.xml`, "drawingml.chart"]); return charts; });
        parts.push([`xl/drawings/drawing${d}.xml`, drawingXml(s, o.W, made.length)], [`xl/drawings/_rels/drawing${d}.xml.rels`, rel(ids.map((c, k) => `<Relationship Id="rId${k + 1}" Type="${R}/chart" Target="../charts/chart${c}.xml"/>`))]);
        types.push([`/xl/drawings/drawing${d}.xml`, "drawing"]);
        list.push(`<Relationship Id="rIdD" Type="${R}/drawing" Target="../drawings/drawing${d}.xml"/>`);
      }
      if (list.length) parts.push([`xl/worksheets/_rels/sheet${i + 1}.xml.rels`, rel(list)]);
    });
    const ct = (part, type) => `<Override PartName="${part}" ContentType="application/vnd.openxmlformats-officedocument.${type}+xml"/>`, a = sheets[0];
    return zip([
      ["[Content_Types].xml", `${X}<Types xmlns="${P}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>${ct("/xl/workbook.xml", "spreadsheetml.sheet.main")}${ct("/xl/styles.xml", "spreadsheetml.styles")}${sheets.map((_, i) => ct(`/xl/worksheets/sheet${i + 1}.xml`, "spreadsheetml.worksheet")).join("")}${types.map(([p, t]) => ct(p, t)).join("")}</Types>`],
      ["_rels/.rels", rel([`<Relationship Id="rId1" Type="${R}/officeDocument" Target="xl/workbook.xml"/>`])],
      ["xl/workbook.xml", `${X}<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="${R}"><sheets>${sheets.map((s, i) => `<sheet name="${esc(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("")}</sheets><definedNames><definedName name="_xlnm._FilterDatabase" localSheetId="0" hidden="1">'${esc(a.name.replace(/'/g, "''"))}'!$A$1:$${col(a.cols.length - 1)}$${a.rows.length + 1}</definedName></definedNames></workbook>`],
      ["xl/_rels/workbook.xml.rels", rel([...sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${R}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`), `<Relationship Id="rId${sheets.length + 1}" Type="${R}/styles" Target="styles.xml"/>`])],
      ["xl/styles.xml", bk.xml()], ...parts,
    ]);
  }
  async function download(file) {
    const a = document.createElement("a"), url = URL.createObjectURL(await make(file));
    a.href = url; a.download = file.filename || "자료.xlsx";
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60e3);
  }
  globalThis.XLSXL = { make, download };
})();
