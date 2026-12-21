// 🐾 쿼카 AI — 이 사이트 전용 AI 도우미 (2026-12-17 사용자 요청: "노션 AI 처럼 하단 아이콘을 누르면 사이트 전용 AI 가 열려 질의응답·자료 가져오기", 1단계 = 뉴스 지도)
// - 화면 오른쪽 아래 쿼카 아이콘(새로 그린 그림 — 남의 캐릭터 아님) → 대화 창. 질문은 서버 함수 site-ai 가 Claude 에 넘기고,
//   Claude 가 우리 DB(뉴스·시세·종목·ETF·공시·AI 예측)를 찾아 근거 링크와 함께 답함. 자료는 부른 사람 권한으로 읽음(회원에겐 운영자 전용 자료 안 보임).
// - 대화 기록은 이 브라우저에만(localStorage quokkaChat). 서버는 내용을 저장하지 않음(횟수·비용만).
// - 회원은 다른 AI 기능과 합쳐 하루 5번, 운영자는 이 도우미만 하루 30번. index.html 수정 없음(list-sort.js 가 불러옴).
// - 3단계(같은 날): 카드·기사마다 "🐾 쿼카에게 묻기" 단추(qk-ask.js 를 여기서 불러옴) — askAbout(질문, 카드 글).
// - 답 저장(2026-12-18): 답마다 ⭐ 저장 → DB 표 qk_saved(자기 것만), 머리 [⭐ 저장한 답] 목록(펼치기·지우기). 표가 없으면 안내만.
// - 엑셀(2026-12-18): "엑셀로 줘" → 답 아래 [📥 엑셀 받기]. 표는 서버가 DB 그대로 채워 주고(files) 파일은 xlsx-lite.js 가 이 브라우저에서 만듦. 표는 기억에만(대화 기록엔 조건만) → 새로 연 뒤엔 mode=excel 로 다시 받음.
// - 길 안내(2026-12-18): "전세가율은 어디서 봐?" → 답 속 [이름](go:열쇠) 가 단추가 되고, 누르면 그 화면을 열어 줌(guide-core.js 목록 · guide.js 여는 법).
// - 2단계(같은 날): 부동산 페이지에도(re-impact.js 가 맨 마지막에 불러옴) — 부동산 도구(지역 시세·단지·소식·권역 예측·순위), 지금 보는 단지를 알려 줌.
// - 이어받기(2026-12-21 사용자 "답변을 기다리는 동안 다른 곳을 가도 계속 돌아가게"): 질문마다 번호(job)를 붙여 보냄 → 서버가 끝까지 답을 만들어 맡아 둠 → 페이지를 옮기거나 휴대폰에서 다른 앱에 다녀와도 그 번호로 이어받음.
//   그래서 대화도 두 페이지가 하나로(예전엔 페이지마다 따로 — quokkaChatRe 는 처음 열 때 합침). 창을 닫아 두었으면 아이콘에 "답이 나왔어요".
(() => {
  if (typeof db === "undefined" || typeof SUPABASE_URL === "undefined") return;
  const RE = /real-estate/.test(location.pathname);              // 부동산 페이지
  const KEY = "quokkaChat", OLD = "quokkaChatRe", PEND = "quokkaPending", UNREAD = "quokkaUnread", MAXKEEP = 80;   // 대화는 두 페이지가 함께
  let curPlace = null;
  if (RE && typeof openPlace === "function") {                    // 지금 보는 단지·건물 기억(가장 바깥에서 감쌈)
    const base = openPlace;
    openPlace = function (p) { curPlace = p; return base.apply(this, arguments); };
  }
  const NS = "http://www.w3.org/2000/svg";
  const $q = s => document.querySelector(s);
  const mk = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

  // ── 쿼카 그림 (SVG, 새로 그림) ──
  function quokka(size) {
    const s = document.createElementNS(NS, "svg");
    s.setAttribute("viewBox", "0 0 64 64"); s.setAttribute("width", size); s.setAttribute("height", size); s.setAttribute("aria-hidden", "true");
    const ink = "#3a2a1e", fur = "#c49a72", furD = "#a97f58", inner = "#e7c3a0";
    const add = (tag, a) => { const e = document.createElementNS(NS, tag); for (const k in a) e.setAttribute(k, a[k]); s.append(e); return e; };
    add("ellipse", { cx: 23, cy: 59.5, rx: 6.5, ry: 2.8, fill: ink });                                   // 발
    add("ellipse", { cx: 41, cy: 59.5, rx: 6.5, ry: 2.8, fill: ink });
    add("circle", { cx: 17, cy: 15, r: 7.5, fill: furD, stroke: ink, "stroke-width": 2.4 });            // 귀
    add("circle", { cx: 47, cy: 15, r: 7.5, fill: furD, stroke: ink, "stroke-width": 2.4 });
    add("circle", { cx: 17.5, cy: 15.5, r: 3.6, fill: inner });
    add("circle", { cx: 46.5, cy: 15.5, r: 3.6, fill: inner });
    add("path", { d: "M32 9c13 0 20 9 20 20 0 6-1 9-.5 13 .8 8-6 15-19.5 15S11.7 50 12.5 42c.5-4-.5-7-.5-13C12 18 19 9 32 9z", fill: fur, stroke: ink, "stroke-width": 2.4, "stroke-linejoin": "round" });   // 몸
    add("ellipse", { cx: 32, cy: 45, rx: 11, ry: 9, fill: inner, opacity: 0.55 });                       // 배
    add("circle", { cx: 24.5, cy: 28, r: 2.7, fill: ink });                                              // 눈
    add("circle", { cx: 39.5, cy: 28, r: 2.7, fill: ink });
    add("circle", { cx: 25.3, cy: 27.1, r: 0.8, fill: "#fff" });
    add("circle", { cx: 40.3, cy: 27.1, r: 0.8, fill: "#fff" });
    add("ellipse", { cx: 20.5, cy: 34, rx: 2.6, ry: 1.6, fill: "#f2a3a3", opacity: 0.7 });               // 볼
    add("ellipse", { cx: 43.5, cy: 34, rx: 2.6, ry: 1.6, fill: "#f2a3a3", opacity: 0.7 });
    add("path", { d: "M29 31.5c0-1.4 1.3-2 3-2s3 .6 3 2-1.6 2.6-3 2.6-3-1.2-3-2.6z", fill: ink });   // 코
    add("path", { d: "M32 34v2.3M27.5 35.8c1.6 2.4 7.4 2.4 9 0", fill: "none", stroke: ink, "stroke-width": 1.8, "stroke-linecap": "round" });   // 입
    add("path", { d: "M30.3 37.4c.3 1.8 3.1 1.8 3.4 0z", fill: "#ef7f92" });                             // 혀
    add("path", { d: "M26 44.5c-.6 3.5.4 6 2.2 6.6M38 44.5c.6 3.5-.4 6-2.2 6.6M29 46.5v4.4M35 46.5v4.4", fill: "none", stroke: ink, "stroke-width": 1.9, "stroke-linecap": "round" });   // 모은 손
    return s;
  }

  // ── 모양 ──
  const css = mk("style");
  css.textContent = `
.qk-btn { position: fixed; right: 18px; bottom: 18px; z-index: 900; width: 66px; height: 66px; border-radius: 50%; border: 2px solid #3a2a1e;
  background: radial-gradient(circle at 35% 30%, #fff8ee, #f3dfc4); box-shadow: 0 6px 18px rgba(0,0,0,.35); cursor: pointer; display: grid; place-items: center; padding: 0;
  transition: transform .18s ease; }
.qk-btn:hover { transform: translateY(-3px) rotate(-4deg); } .qk-btn:active { transform: scale(.95); }
.qk-btn:focus-visible { outline: 3px solid var(--accent, #6366f1); outline-offset: 3px; }
.qk-btn .qk-tip { position: absolute; right: 74px; bottom: 18px; white-space: nowrap; background: #3a2a1e; color: #fff8ee; font-size: 12.5px; font-weight: 700;
  padding: 5px 10px; border-radius: 10px; opacity: 0; pointer-events: none; transition: opacity .15s; }
.qk-btn:hover .qk-tip { opacity: 1; }
.qk-btn.busy .qk-tip, .qk-btn.ready .qk-tip { opacity: 1; } .qk-btn.ready .qk-tip { pointer-events: auto; background: #a97f58; color: #fff; border-color: #a97f58; font-weight: 700; }
.qk-btn[aria-expanded="true"] .qk-tip { display: none; }
.qk-btn.busy svg { animation: qk-bob .9s ease-in-out infinite; }
@keyframes qk-bob { 0%,100% { transform: translateY(0) } 50% { transform: translateY(-4px) } }
@media (prefers-reduced-motion: reduce) { .qk-btn, .qk-btn.busy svg { transition: none; animation: none; } }
.qk-pane { position: fixed; right: 18px; bottom: 96px; z-index: 901; width: min(420px, calc(100vw - 24px)); height: min(620px, calc(100vh - 120px));
  display: flex; flex-direction: column; background: var(--panel, #111827); color: var(--text, #e5e7eb); border: 1px solid var(--line, #374151);
  border-radius: 16px; box-shadow: 0 16px 40px rgba(0,0,0,.45); overflow: hidden; font-size: 14.5px; }
.qk-pane[hidden], .qk-btn[hidden] { display: none !important; }
.qk-head { display: flex; align-items: center; gap: 8px; padding: 10px 12px; border-bottom: 1px solid var(--line, #374151);
  background: linear-gradient(90deg, rgba(196,154,114,.28), rgba(196,154,114,.06)); }
.qk-head b { font-size: 15.5px; } .qk-head small { color: var(--muted, #9ca3af); font-size: 12px; display: block; }
.qk-head .qk-t { flex: 1 1 auto; min-width: 0; } .qk-head .qk-t small { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.qk-head button { white-space: nowrap; flex: 0 0 auto; background: transparent; border: 1px solid var(--line, #374151); color: inherit; border-radius: 8px; padding: 4px 8px; cursor: pointer; font-size: 12.5px; }
.qk-log { flex: 1 1 auto; overflow-y: auto; padding: 12px; display: flex; flex-direction: column; gap: 10px; }
.qk-msg { max-width: 92%; padding: 9px 12px; border-radius: 14px; line-height: 1.6; word-break: keep-all; overflow-wrap: anywhere; }
.qk-msg.me { align-self: flex-end; background: color-mix(in srgb, var(--accent, #6366f1) 26%, transparent); border-bottom-right-radius: 4px; white-space: pre-wrap; }
.qk-msg.ai { align-self: flex-start; background: var(--panel-2, #1f2937); border: 1px solid var(--line, #374151); border-bottom-left-radius: 4px; }
.qk-msg.ai p { margin: 0 0 6px; } .qk-msg.ai p:last-child { margin-bottom: 0; }
.qk-msg.ai ul { margin: 2px 0 6px; padding-left: 18px; } .qk-msg.ai li { margin: 2px 0; }
.qk-msg.ai a { color: var(--accent, #818cf8); text-decoration: underline; }
.qk-msg.err { align-self: flex-start; background: rgba(239,68,68,.14); border: 1px solid rgba(239,68,68,.5); }
.qk-meta { font-size: 11.5px; color: var(--muted, #9ca3af); margin-top: 6px; }
.qk-who { display: flex; align-items: flex-start; gap: 6px; } .qk-who > svg { flex: 0 0 auto; margin-top: 2px; }
.qk-wait { color: var(--muted, #9ca3af); font-size: 13.5px; }
.qk-intro { color: var(--muted, #9ca3af); font-size: 13.5px; line-height: 1.6; }
.qk-intro b { color: var(--text, #e5e7eb); }
.qk-chips { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 8px; }
.qk-chips button { border: 1px solid var(--line, #374151); background: var(--panel-2, #1f2937); color: inherit; border-radius: 999px; padding: 5px 11px; cursor: pointer; font-size: 13px; }
.qk-chips button:hover { border-color: #c49a72; }
.qk-foot { border-top: 1px solid var(--line, #374151); padding: 8px 10px 6px; }
.qk-row { display: flex; gap: 6px; align-items: flex-end; }
.qk-row textarea { flex: 1 1 auto; resize: none; min-height: 40px; max-height: 120px; background: var(--bg, #0b1020); color: inherit; border: 1px solid var(--line, #374151);
  border-radius: 10px; padding: 9px 10px; font: inherit; font-size: 14.5px; }
.qk-row button { flex: 0 0 auto; height: 40px; padding: 0 14px; border-radius: 10px; border: 0; background: #a97f58; color: #fff; font-weight: 800; cursor: pointer; }
.qk-row button:disabled { opacity: .5; cursor: default; }
.qk-star { all: unset; cursor: pointer; margin-left: 8px; padding: 1px 8px; border-radius: 999px; border: 1px solid var(--line, #374151); font-size: 11.5px; color: var(--text, #e5e7eb); }
.qk-xl { all: unset; box-sizing: border-box; cursor: pointer; display: flex; align-items: center; gap: 9px; width: 100%; margin-top: 8px; padding: 9px 12px; border-radius: 10px; border: 1px solid #16a34a; background: color-mix(in srgb, #16a34a 14%, transparent); font-size: 13px; line-height: 1.35; }
.qk-xl b { display: block; overflow-wrap: anywhere; } .qk-xl small { color: var(--muted, #9ca3af); font-size: 11.5px; } .qk-xl > span:first-child { font-size: 20px; }
.qk-xl:hover { background: color-mix(in srgb, #16a34a 24%, transparent); } .qk-xl:focus-visible { outline: 3px solid var(--accent, #6366f1); outline-offset: 2px; } .qk-xl[aria-busy="true"] { opacity: .6; cursor: progress; }
.qk-go { display: inline-flex; align-items: center; gap: 6px; margin: 3px 4px 3px 0; padding: 7px 13px; border-radius: 999px; border: 1px solid #c49a72; background: color-mix(in srgb, #c49a72 22%, transparent); color: inherit; font: inherit; font-size: 13.5px; font-weight: 700; cursor: pointer; text-align: left; }
.qk-go:hover { background: color-mix(in srgb, #c49a72 40%, transparent); } .qk-go:focus-visible { outline: 3px solid var(--accent, #6366f1); outline-offset: 2px; }
.qk-star:hover, .qk-star:focus-visible { border-color: #c49a72; } .qk-star.on { border-color: #f5b800; color: #f5b800; cursor: default; }
.qk-head button.on { border-color: #f5b800; color: #f5b800; }
.qk-sv { border: 1px solid var(--line, #374151); border-radius: 12px; background: var(--panel-2, #1f2937); }
.qk-sv > summary { cursor: pointer; padding: 9px 12px; list-style: none; line-height: 1.45; } .qk-sv > summary::-webkit-details-marker { display: none; }
.qk-sv > summary b { display: block; font-size: 14px; } .qk-sv > summary small { color: var(--muted, #9ca3af); font-size: 11.5px; }
.qk-sv[open] > summary { border-bottom: 1px solid var(--line, #374151); }
.qk-sv .qk-svb { padding: 9px 12px; line-height: 1.6; } .qk-sv .qk-svb p { margin: 0 0 6px; } .qk-sv .qk-svb ul { margin: 2px 0 6px; padding-left: 18px; } .qk-sv .qk-svb a { color: var(--accent, #818cf8); }
.qk-sv .qk-del { all: unset; cursor: pointer; font-size: 12px; color: #ef4444; border: 1px solid rgba(239,68,68,.5); border-radius: 8px; padding: 2px 9px; margin-top: 6px; }
.qk-note { font-size: 11px; color: var(--muted, #9ca3af); margin-top: 5px; }
@media (max-width: 600px) {
  .qk-btn { width: 56px; height: 56px; right: 12px; bottom: 12px; }
  .qk-btn:not(.busy, .ready) .qk-tip { display: none; }
  .qk-pane { right: 0; left: 0; bottom: 0; width: 100vw; height: 82vh; border-radius: 16px 16px 0 0; }
}`;
  document.head.append(css);

  // ── 기록 ──
  const readList = k => { try { const v = JSON.parse(localStorage.getItem(k) || "[]"); return Array.isArray(v) ? v.filter(m => m && m.text) : []; } catch { return []; } };
  let log = readList(KEY);
  { const old = readList(OLD); if (old.length) { log = RE ? [...log, ...old] : [...old, ...log]; try { localStorage.setItem(KEY, JSON.stringify(log.slice(-MAXKEEP))); } catch { /* 저장 못 함 */ } } try { localStorage.removeItem(OLD); } catch { /* 없음 */ } }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(log.slice(-MAXKEEP))); } catch { /* 저장 못 함 */ } };

  // ── 답 글 그리기(안전하게: **굵게**, [글](https 주소), [글](go:화면 열쇠), "- " 목록만) ──
  function inline(parent, text) {
    const re = /\*\*([^*]+)\*\*|\[([^\]]+)\]\((https?:\/\/[^\s)]+|go:[a-z0-9-]+)\)/g;
    let i = 0, m;
    while ((m = re.exec(text))) {
      if (m.index > i) parent.append(text.slice(i, m.index));
      if (m[1] != null) parent.append(mk("strong", null, m[1]));
      else if (m[3].startsWith("go:")) parent.append(goBtn(m[2], m[3].slice(3)));
      else { const a = mk("a", null, m[2]); a.href = m[3]; a.target = "_blank"; a.rel = "noopener noreferrer"; parent.append(a); }
      i = re.lastIndex;
    }
    if (i < text.length) parent.append(text.slice(i));
  }
  // 길 안내 단추: 누르면 그 화면으로(guide.js)
  function goBtn(name, id) {
    const b = mk("button", "qk-go"); b.type = "button";
    b.append(mk("span", null, "🧭"), mk("span", null, name)); b.title = "누르면 이 화면으로 가요";
    b.onclick = () => globalThis.QKGUIDE?.go(id);
    return b;
  }
  function rich(text) {
    const box = mk("div");
    let ul = null;
    for (const raw of String(text).split("\n")) {
      const line = raw.trimEnd();
      const li = /^\s*[-•*]\s+(.*)$/.exec(line);
      if (li) { if (!ul) { ul = mk("ul"); box.append(ul); } const e = mk("li"); inline(e, li[1]); ul.append(e); continue; }
      ul = null;
      if (!line.trim()) continue;
      const p = mk("p"); inline(p, line.replace(/^#+\s*/, "")); box.append(p);
    }
    return box;
  }

  const TOOLNAME = { search_news: "뉴스 검색", get_prices: "시세", find_stock: "종목·ETF", dart_filings: "공시", ai_forecasts: "AI 예측",
    re_area_stats: "지역 시세", re_find_complex: "단지 정보", re_news: "부동산 소식", re_outlook: "권역 예측·금리", re_rank_regions: "시·구 순위",
    re_budget_search: "예산으로 찾기", past_market_move: "과거 비슷한 움직임", past_news_spike: "과거 뉴스 몰린 날", make_excel: "엑셀 만들기" };
  // ── 엑셀 받기 ──
  const sheetsOf = new WeakMap();                                  // 대화 줄의 파일 → 표(기억에만)
  let xlLib = null;
  const loadXl = () => (xlLib ??= new Promise((ok, no) => {
    if (globalThis.XLSXL) return ok();
    const s = document.createElement("script"); s.src = "xlsx-lite.js"; s.onload = ok; s.onerror = () => { xlLib = null; no(new Error("엑셀 만드는 파일을 못 불러왔어요")); }; document.head.append(s);
  }));
  // 연결이 끊긴 오류(페이지 이동·인터넷 끊김)에는 net 표시 → 질문이면 번호로 이어받음
  const netErr = m => Object.assign(new Error(m), { net: true });
  async function callAi(mode, body) {
    const token = (await db.auth.getSession()).data.session?.access_token;
    if (!token) throw new Error("로그인이 필요해요. 다시 로그인한 뒤 해 봐 주세요.");
    const text = JSON.stringify(body), keepalive = new Blob([text]).size < 60000;                 // 누르자마자 페이지를 옮겨도 질문은 서버에 닿게(브라우저 한도 64KB)
    let r, j;
    try { r = await fetch(`${SUPABASE_URL}/functions/v1/site-ai?mode=${mode}`, { method: "POST", keepalive,
      headers: { "Content-Type": "application/json", apikey: SUPABASE_KEY, Authorization: `Bearer ${token}` }, body: text }); }
    catch { throw netErr("인터넷 연결이 끊겼어요. 다시 해 봐 주세요."); }
    try { j = await r.json(); } catch { if (r.ok) throw netErr("답을 받다가 연결이 끊겼어요."); j = { error: `서버 응답을 읽지 못했어요 (${r.status})` }; }
    if (!r.ok || j.error) throw new Error(j.error || `서버 오류 (${r.status})`);
    return j;
  }
  function excelBtn(f) {
    const b = mk("button", "qk-xl"), t = mk("span"), sub = mk("small");
    b.type = "button"; b.append(mk("span", null, "📥"), t); t.append(mk("b", null, `엑셀 받기 — ${f.title}`), sub);
    const info = sub.textContent = `${Number(f.rows).toLocaleString()}줄${f.cut ? " (최대 줄 수 안에서)" : ""}${f.tabs > 1 ? ` · 시트 ${f.tabs}개` : ""} · .xlsx`;
    b.onclick = async () => {
      if (b.getAttribute("aria-busy") === "true") return;
      b.setAttribute("aria-busy", "true"); sub.textContent = "파일 만드는 중…";
      try {
        await loadXl();
        let file = sheetsOf.get(f);
        if (!file) { file = (await callAi("excel", { spec: f.spec })).file; sheetsOf.set(f, file); }
        await XLSXL.download(file);
        sub.textContent = `✓ 내려받았어요 · ${file.filename}`;
      } catch (e) { sub.textContent = `😢 ${e.message || e} · 다시 눌러 보세요 (${info})`; }
      b.removeAttribute("aria-busy");
    };
    return b;
  }
  function bubble(m, i) {
    if (m.role === "user") return mk("div", "qk-msg me", m.text);
    if (m.role === "error") return mk("div", "qk-msg err", m.text);
    const wrap = mk("div", "qk-who"), b = mk("div", "qk-msg ai");
    b.append(rich(m.text));
    for (const f of m.files || []) b.append(excelBtn(f));
    if (m.tools?.length || m.cost != null) {
      const names = [...new Set((m.tools || []).map(t => TOOLNAME[t] || t))];
      b.append(mk("div", "qk-meta", [names.length ? `찾아본 자료: ${names.join(" · ")}` : "", m.at ? m.at : ""].filter(Boolean).join(" · ")));
    }
    // ⭐ 저장(바로 앞 질문과 함께)
    const q = i > 0 && log[i - 1]?.role === "user" ? log[i - 1].text : "";
    if (q) {
      const st = mk("button", `qk-star${m.saved ? " on" : ""}`, m.saved ? "★ 저장됨" : "☆ 저장");
      st.type = "button"; st.title = m.saved ? "저장한 답 목록에서 볼 수 있어요" : "이 답을 저장해 두고 휴대폰·PC 어디서나 다시 봐요";
      st.onclick = async () => {
        if (m.saved) return;
        st.textContent = "저장 중…";
        const { data, error } = await db.from("qk_saved").insert({ page: RE ? "re" : "news", question: q.slice(0, 2000), answer: String(m.text).slice(0, 20000), tools: m.tools || [], asked_at: m.ts || null }).select("id").single();
        if (error) { st.textContent = /qk_saved|relation|schema cache/i.test(error.message) ? "저장 칸 준비 전(SQL 필요)" : `저장 못 함: ${error.message.slice(0, 40)}`; return; }
        for (const x of log) if (x === m || (m.ts && x.ts === m.ts)) x.saved = data.id;               // 그사이 대화를 다시 읽었을 수도
        m.saved = data.id; save(); st.className = "qk-star on"; st.textContent = "★ 저장됨";
      };
      (b.querySelector(".qk-meta") || b.appendChild(mk("div", "qk-meta"))).append(st);
    }
    wrap.append(quokka(26), b);
    return wrap;
  }

  // ── 창 ──
  const TIP = "쿼카에게 물어보기";
  const btn = mk("button", "qk-btn");
  btn.type = "button"; btn.setAttribute("aria-label", "쿼카 AI 열기 — 이 사이트 자료로 답해요"); btn.setAttribute("aria-expanded", "false");
  btn.append(quokka(50), mk("span", "qk-tip", TIP));
  const pane = mk("section", "qk-pane"); pane.hidden = true; pane.setAttribute("aria-label", "쿼카 AI 대화");
  const head = mk("div", "qk-head"), title = mk("div", "qk-t"), quota = mk("small");
  title.append(mk("b", null, "쿼카 AI"), quota);
  quota.textContent = RE ? "이 사이트 부동산·뉴스 자료로 답해요" : "이 사이트 자료(뉴스·시세·종목·공시·AI 예측)로 답해요";
  const bNew = mk("button", null, "새 대화"), bClose = mk("button", null, "✕"), bSaved = mk("button", null, "⭐ 저장한 답");
  bNew.type = bClose.type = bSaved.type = "button"; bClose.setAttribute("aria-label", "닫기"); bSaved.title = "저장해 둔 답 보기(휴대폰·PC 같이)";
  head.append(quokka(34), title, bSaved, bNew, bClose);
  const box = mk("div", "qk-log"); box.setAttribute("aria-live", "polite");
  const foot = mk("div", "qk-foot"), row = mk("div", "qk-row"), ta = mk("textarea"), send = mk("button", null, "보내기");
  ta.rows = 1; ta.placeholder = "무엇이든 물어보세요"; ta.title = "Enter 보내기 · Shift+Enter 줄바꿈"; ta.maxLength = 2000; send.type = "button";
  row.append(ta, send);
  foot.append(row, mk("div", "qk-note", "답은 참고용이에요 · 투자 권유가 아니에요 · 대화는 이 브라우저에만, ☆ 저장한 답은 내 계정에 남아요 · 기다리는 동안 다른 화면에 가도 돼요"));
  pane.append(head, box, foot);
  document.body.append(pane, btn);

  const EXAMPLES = RE ? ["분당구 아파트 요즘 시세 흐름은?", "서울에서 1년간 가장 많이 오른 구는?", "전세가율 높아서 조심할 지역 알려 줘", "부동산 권역 예측이랑 금리 요약해 줘", "전세가율은 어디서 봐?", "분당구 10억 이하 아파트, 이름·매매가·역만 엑셀로"]
    : ["오늘 코스피 움직임과 이유 정리해 줘", "반도체 관련 최근 소식 알려 줘", "삼성전자 최근 공시랑 주가 흐름은?", "AI 예측 이번 주 성적 어때?", "중요 공시는 어디서 봐?", "이번 주 반도체 뉴스 제목·링크만 엑셀로"];
  const detailOpen = () => RE && curPlace && document.getElementById("pane-detail") && !document.getElementById("pane-detail").hidden;
  const placeNow = () => {
    if (!detailOpen()) return "";
    const d = document.getElementById("detail"), h = d?.querySelector("h2")?.innerText?.trim() || curPlace.name || "", sub = d?.querySelector(".sub")?.innerText?.trim() || "";
    return `${h} — ${sub}`.slice(0, 280);
  };
  const popupNow = () => {
    const p = $q(".maplibregl-popup-content");
    if (!p) return "";
    const a = p.querySelector("a[href^='http']");
    return `${p.innerText.replace(/\s+/g, " ").trim().slice(0, 450)}${a ? ` (${a.href})` : ""}`;
  };
  let view = "chat";
  async function drawSaved() {
    box.replaceChildren(mk("div", "qk-intro", "불러오는 중…"));
    const { data, error } = await db.from("qk_saved").select("id,created_at,page,question,answer,tools").order("created_at", { ascending: false }).limit(300);
    if (view !== "saved") return;
    box.replaceChildren();
    const top = mk("div", "qk-intro");
    if (error) { top.textContent = /qk_saved|relation|schema cache/i.test(error.message) ? "저장 칸이 아직 준비되지 않았어요(운영자가 SQL 을 실행해야 해요)." : `불러오지 못했어요: ${error.message}`; box.append(top); return; }
    top.textContent = data.length ? `저장한 답 ${data.length}개 · 누르면 펼쳐져요 · 휴대폰·PC 같이 보여요` : "아직 저장한 답이 없어요. 답 아래 ☆ 저장을 누르면 여기 모여요.";
    box.append(top);
    for (const r of data) {
      const d = mk("details", "qk-sv"), s = mk("summary"), body = mk("div", "qk-svb");
      const dt = new Date(r.created_at);
      s.append(mk("b", null, r.question.length > 80 ? `${r.question.slice(0, 80)}…` : r.question),
        mk("small", null, `${dt.getMonth() + 1}/${dt.getDate()} ${dt.getHours()}:${String(dt.getMinutes()).padStart(2, "0")} · ${r.page === "re" ? "부동산" : "뉴스 지도"}`));
      body.append(rich(r.answer));
      const names = [...new Set((r.tools || []).map(x => TOOLNAME[x] || x))];
      if (names.length) body.append(mk("div", "qk-meta", `찾아본 자료: ${names.join(" · ")}`));
      const del = mk("button", "qk-del", "🗑 지우기"); del.type = "button";
      del.onclick = async () => {
        if (!confirm("이 저장한 답을 지울까요? 되돌릴 수 없어요.")) return;
        const { error: e2 } = await db.from("qk_saved").delete().eq("id", r.id);
        if (e2) { del.textContent = `못 지움: ${e2.message.slice(0, 30)}`; return; }
        for (const m of log) if (m.saved === r.id) m.saved = null;
        save(); d.remove();
      };
      body.append(del);
      d.append(s, body); box.append(d);
    }
  }
  const setView = v => { view = v; bSaved.classList.toggle("on", v === "saved"); bSaved.textContent = v === "saved" ? "💬 대화로" : "⭐ 저장한 답"; if (v === "saved") drawSaved(); else draw(); };
  bSaved.onclick = () => setView(view === "saved" ? "chat" : "saved");
  function draw() {
    if (view === "saved") return;
    box.replaceChildren();
    if (!log.length) {
      const intro = mk("div", "qk-intro");
      const hi = mk("p");
      hi.append("안녕하세요! 저는 이 사이트 전용 AI ", mk("b", null, "쿼카"), RE ? "예요. 서울·경기 아파트·빌라·오피스텔 실거래·전세·월세, 단지 정보, 부동산 소식, 권역 AI 예측과 금리를 직접 찾아보고 답해요. 뉴스·시세 질문도 돼요."
        : "예요. 뉴스·시세·종목·ETF·공시·AI 예측 자료를 직접 찾아보고 근거 링크와 함께 답해요. 부동산 페이지에서는 집값·전세도 물어볼 수 있어요.");
      hi.style.margin = "0";
      intro.append(hi);
      const chips = mk("div", "qk-chips");
      const ex = detailOpen() ? ["지금 보는 단지 분석해 줘", ...EXAMPLES.slice(0, 4)] : !RE && popupNow() ? ["지금 열어 둔 기사 쉽게 설명해 줘", ...EXAMPLES.slice(0, 4)] : EXAMPLES;
      for (const q of ex) { const c = mk("button", null, q); c.type = "button"; c.onclick = () => ask(q); chips.append(c); }
      intro.append(chips);
      box.append(intro);
    } else log.forEach((m, i) => box.append(bubble(m, i)));
    if (pend) { const w = mk("div", "qk-who"); w.append(quokka(26), waitBox); box.append(w); paintWait(); }
    box.scrollTop = box.scrollHeight;
  }
  const open = on => {
    pane.hidden = !on; btn.setAttribute("aria-expanded", String(on));
    if (on) { setUnread(false); draw(); setTimeout(() => ta.focus(), 30); }
  };
  btn.onclick = () => open(pane.hidden);
  bClose.onclick = () => { open(false); btn.focus(); };
  bNew.onclick = () => { if (pend) return; log = []; save(); setView("chat"); ta.focus(); };
  pane.addEventListener("keydown", e => { if (e.key === "Escape") { open(false); btn.focus(); } });
  ta.addEventListener("keydown", e => { if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); ask(ta.value); } });
  ta.addEventListener("input", () => { ta.style.height = "auto"; ta.style.height = `${Math.min(120, ta.scrollHeight)}px`; });
  send.onclick = () => ask(ta.value);

  // ── 묻기 ──
  // 기다리는 질문 = { job, at }. 브라우저에 적어 두어 다른 페이지·다른 탭도 같은 질문을 이어받음. direct = 이 화면이 답을 바로 받는 중(끊기면 번호로 물어봄)
  let pend = null, direct = false, tick = 0, timer = 0;
  const waitBox = mk("div", "qk-msg ai qk-wait");
  const tip = btn.querySelector(".qk-tip");
  const canStore = (() => { try { localStorage.setItem("quokkaTest", "1"); localStorage.removeItem("quokkaTest"); return true; } catch { return false; } })();
  const freshLog = () => { if (!canStore) return; const cur = readList(KEY); if (JSON.stringify(cur) !== JSON.stringify(log.slice(-MAXKEEP))) log = cur; };   // 다른 탭이 고쳤을 때만 바꿈(받아 둔 엑셀 표를 잃지 않게)
  const readPend = () => { try { const p = JSON.parse(localStorage.getItem(PEND) || "null"); return p?.job ? p : null; } catch { return null; } };
  const paintTip = () => { tip.textContent = pend ? "답 찾는 중… 다른 화면에 가도 돼요" : btn.classList.contains("ready") ? "답이 나왔어요! 눌러서 보기" : TIP; };
  const paintWait = () => { if (pend) waitBox.textContent = `🐾 자료 찾는 중… ${Math.max(0, Math.round((Date.now() - pend.at) / 1000))}초`; };
  function setUnread(on) { try { if (on) localStorage.setItem(UNREAD, "1"); else localStorage.removeItem(UNREAD); } catch { /* 기억 없음 */ } btn.classList.toggle("ready", on); paintTip(); }
  function setPend(p, keep) {                                      // keep = 이미 적혀 있던 것을 읽기만
    pend = p;
    if (!keep) try { if (p) localStorage.setItem(PEND, JSON.stringify(p)); else localStorage.removeItem(PEND); } catch { /* 기억 없음 */ }
    send.disabled = !!p; btn.classList.toggle("busy", !!p); paintTip();
    clearInterval(tick); if (p) tick = setInterval(paintWait, 1000); else clearTimeout(timer);
  }
  const answerOf = j => {
    const d = new Date(), files = (j.files || []).map(f => { const keep = { title: f.title, filename: f.filename, spec: f.spec, rows: f.rows, cut: f.cut, tabs: f.tabs }; if (f.sheets) sheetsOf.set(keep, f); return keep; });   // 이어받은 답엔 표가 없음 → 누를 때 다시 받음
    if (j.limit) quota.textContent = `오늘 ${j.used}/${j.limit}번 썼어요 · 이 사이트 자료로 답해요`;
    return { role: "ai", text: j.answer, ts: d.toISOString(), tools: (j.tools || []).map(t => t.name), ...(files.length ? { files } : {}), at: `${d.getHours()}:${String(d.getMinutes()).padStart(2, "0")}`, cost: j.cost_usd };
  };
  // 답(또는 오류)을 대화에 한 번만 적음 — 다른 탭이 먼저 받았으면 그쪽이 적은 것을 다시 읽기만
  function settle(job, msg) {
    const mine = pend?.job === job && (!canStore || readPend()?.job === job);
    freshLog();
    if (mine) {
      log.push(msg); save(); setPend(null);
      if (pane.hidden) setUnread(true);
      callAi("done", { job }).catch(() => {});                      // 서버에 맡겨 둔 답 지우기(못 지우면 하루 뒤 저절로)
      dispatchEvent(new Event("qk:cost"));                          // 💰 AI 비용 숫자 새로
    } else setPend(readPend(), true);
    if (!pane.hidden) draw();
  }
  async function poll() {
    clearTimeout(timer);
    if (!pend || direct) return;
    const { job, at } = pend, age = Date.now() - at;
    let next = age < 60e3 ? 2500 : 4000;
    if (document.visibilityState === "visible" && !btn.hidden) {
      try {
        const j = await callAi("result", { job });
        if (pend?.job !== job) return;
        if (j.status === "done") return settle(job, j.result?.answer ? answerOf(j.result) : { role: "error", text: `😢 ${j.result?.error || "답을 읽지 못했어요. 다시 물어봐 주세요."}` });
        if (j.status === "lost") return settle(job, { role: "error", text: "😢 답을 만들다가 서버에서 끊겼어요. 다시 물어봐 주세요." });
        if (j.status === "none" && age > 20e3) return settle(job, { role: "error", text: "😢 질문이 서버에 닿지 않았거나 답을 맡아 두는 시간(하루)이 지났어요. 다시 물어봐 주세요." });
      } catch { next = 5000; }                                      // 인터넷이 돌아오면 다시
    }
    if (pend?.job === job) { clearTimeout(timer); timer = setTimeout(poll, next); }
  }
  function resume() {                                              // 페이지를 새로 열었거나 다른 탭·앱에 다녀왔을 때
    const p = readPend();
    if (canStore && p?.job !== pend?.job) { freshLog(); setPend(p, true); if (!pane.hidden) draw(); }
    if (pend) poll();
  }
  async function ask(q, card) {
    q = String(q || "").trim();
    if (!q || pend) return;
    if (view !== "chat") setView("chat");
    ta.value = ""; ta.style.height = "auto";
    const history = log.filter(m => m.role === "user" || m.role === "ai").slice(-10).map(m => ({ role: m.role === "ai" ? "assistant" : "user", text: String(m.text).slice(0, 4000) }));
    const job = crypto.randomUUID();
    log.push({ role: "user", text: q }); save(); setUnread(false); setPend({ job, at: Date.now() }); draw();
    const reTab = () => (detailOpen() ? "단지 상세" : document.querySelector(".side-tabs button[aria-selected=\"true\"]")?.textContent?.trim() || "");
    const pop = card || popupNow();                                // 카드 단추로 물으면 그 카드 글
    const context = RE ? { page: "re", tab: reTab(), popup: pop, place: placeNow(), lang: "ko", guide: true }
      : { tab: document.getElementById("side")?.dataset.tab || "", popup: pop, lang: typeof LANG === "string" ? LANG : "ko", guide: true };
    direct = true;
    try { const j = await callAi("ask", { question: q, history, context, job }); direct = false; settle(job, answerOf(j)); }
    catch (e) { direct = false; if (e.net) poll(); else settle(job, { role: "error", text: `😢 ${e.message || e}` }); }
  }
  addEventListener("storage", e => { if (e.key === PEND || e.key === KEY) { freshLog(); if (e.key === PEND) { setPend(readPend(), true); if (pend && !direct) timer = setTimeout(poll, 2500); } if (!pane.hidden) draw(); } if (e.key === UNREAD) { btn.classList.toggle("ready", !!e.newValue); paintTip(); } });
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") resume(); });
  addEventListener("pageshow", e => { if (e.persisted) { direct = false; resume(); } });

  // 로그인 화면·자동 로그아웃 때는 숨김(#app 이 보일 때만)
  const app = document.getElementById("app");
  let shown = false;
  const sync = () => { const show = !app || (!app.hidden && getComputedStyle(app).display !== "none"); btn.hidden = !show; if (!show) pane.hidden = true; else if (!shown) resume(); shown = show; };
  if (app) new MutationObserver(sync).observe(app, { attributes: true, attributeFilter: ["hidden", "style", "class"] });
  try { if (localStorage.getItem(UNREAD)) setUnread(true); } catch { /* 기억 없음 */ }
  sync();
  const askAbout = (q, card) => { open(true); if (pend) return; ask(q, String(card || "").slice(0, 590)); };
  globalThis.QUOKKA = { open: () => open(true), close: () => open(false), saved: () => { open(true); setView("saved"); }, ask, askAbout };
  { const s = document.createElement("script"); s.src = "qk-ask.js"; document.head.append(s); }   // 3단계 카드 단추
  for (const f of ["guide-core.js", "guide.js"]) { const s = document.createElement("script"); s.src = f; s.async = false; document.head.append(s); }   // 길 안내(순서대로)
})();
