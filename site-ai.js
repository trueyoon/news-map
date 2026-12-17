// 🐾 쿼카 AI — 이 사이트 전용 AI 도우미 (2026-12-17 사용자 요청: "노션 AI 처럼 하단 아이콘을 누르면 사이트 전용 AI 가 열려 질의응답·자료 가져오기", 1단계 = 뉴스 지도)
// - 화면 오른쪽 아래 쿼카 아이콘(새로 그린 그림 — 남의 캐릭터 아님) → 대화 창. 질문은 서버 함수 site-ai 가 Claude 에 넘기고,
//   Claude 가 우리 DB(뉴스·시세·종목·ETF·공시·AI 예측)를 찾아 근거 링크와 함께 답함. 자료는 부른 사람 권한으로 읽음(회원에겐 운영자 전용 자료 안 보임).
// - 대화 기록은 이 브라우저에만(localStorage quokkaChat). 서버는 내용을 저장하지 않음(횟수·비용만).
// - 회원은 다른 AI 기능과 합쳐 하루 5번, 운영자는 이 도우미만 하루 30번. index.html 수정 없음(list-sort.js 가 불러옴).
// - 3단계(같은 날): 카드·기사마다 "🐾 쿼카에게 묻기" 단추(qk-ask.js 를 여기서 불러옴) — askAbout(질문, 카드 글).
// - 2단계(같은 날): 부동산 페이지에도(re-impact.js 가 맨 마지막에 불러옴) — 부동산 도구(지역 시세·단지·소식·권역 예측·순위), 지금 보는 단지를 알려 줌.
(() => {
  if (typeof db === "undefined" || typeof SUPABASE_URL === "undefined") return;
  const RE = /real-estate/.test(location.pathname);              // 부동산 페이지
  const KEY = RE ? "quokkaChatRe" : "quokkaChat", MAXKEEP = 40;   // 대화는 페이지마다 따로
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
.qk-head .qk-t { flex: 1 1 auto; min-width: 0; }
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
.qk-note { font-size: 11px; color: var(--muted, #9ca3af); margin-top: 5px; }
@media (max-width: 600px) {
  .qk-btn { width: 56px; height: 56px; right: 12px; bottom: 12px; }
  .qk-btn .qk-tip { display: none; }
  .qk-pane { right: 0; left: 0; bottom: 0; width: 100vw; height: 82vh; border-radius: 16px 16px 0 0; }
}`;
  document.head.append(css);

  // ── 기록 ──
  let log = [];
  try { log = JSON.parse(localStorage.getItem(KEY) || "[]").filter(m => m && m.text); } catch { log = []; }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(log.slice(-MAXKEEP))); } catch { /* 저장 못 함 */ } };

  // ── 답 글 그리기(안전하게: **굵게**, [글](https 주소), "- " 목록만) ──
  function inline(parent, text) {
    const re = /\*\*([^*]+)\*\*|\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g;
    let i = 0, m;
    while ((m = re.exec(text))) {
      if (m.index > i) parent.append(text.slice(i, m.index));
      if (m[1] != null) parent.append(mk("strong", null, m[1]));
      else { const a = mk("a", null, m[2]); a.href = m[3]; a.target = "_blank"; a.rel = "noopener noreferrer"; parent.append(a); }
      i = re.lastIndex;
    }
    if (i < text.length) parent.append(text.slice(i));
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
    re_area_stats: "지역 시세", re_find_complex: "단지 정보", re_news: "부동산 소식", re_outlook: "권역 예측·금리", re_rank_regions: "시·구 순위" };
  function bubble(m) {
    if (m.role === "user") return mk("div", "qk-msg me", m.text);
    if (m.role === "error") return mk("div", "qk-msg err", m.text);
    const wrap = mk("div", "qk-who"), b = mk("div", "qk-msg ai");
    b.append(rich(m.text));
    if (m.tools?.length || m.cost != null) {
      const names = [...new Set((m.tools || []).map(t => TOOLNAME[t] || t))];
      b.append(mk("div", "qk-meta", [names.length ? `찾아본 자료: ${names.join(" · ")}` : "", m.at ? m.at : ""].filter(Boolean).join(" · ")));
    }
    wrap.append(quokka(26), b);
    return wrap;
  }

  // ── 창 ──
  const btn = mk("button", "qk-btn");
  btn.type = "button"; btn.setAttribute("aria-label", "쿼카 AI 열기 — 이 사이트 자료로 답해요"); btn.setAttribute("aria-expanded", "false");
  btn.append(quokka(50), mk("span", "qk-tip", "쿼카에게 물어보기"));
  const pane = mk("section", "qk-pane"); pane.hidden = true; pane.setAttribute("aria-label", "쿼카 AI 대화");
  const head = mk("div", "qk-head"), title = mk("div", "qk-t"), quota = mk("small");
  title.append(mk("b", null, "쿼카 AI"), quota);
  quota.textContent = RE ? "이 사이트 부동산·뉴스 자료로 답해요" : "이 사이트 자료(뉴스·시세·종목·공시·AI 예측)로 답해요";
  const bNew = mk("button", null, "새 대화"), bClose = mk("button", null, "✕");
  bNew.type = bClose.type = "button"; bClose.setAttribute("aria-label", "닫기");
  head.append(quokka(34), title, bNew, bClose);
  const box = mk("div", "qk-log"); box.setAttribute("aria-live", "polite");
  const foot = mk("div", "qk-foot"), row = mk("div", "qk-row"), ta = mk("textarea"), send = mk("button", null, "보내기");
  ta.rows = 1; ta.placeholder = "무엇이든 물어보세요"; ta.title = "Enter 보내기 · Shift+Enter 줄바꿈"; ta.maxLength = 2000; send.type = "button";
  row.append(ta, send);
  foot.append(row, mk("div", "qk-note", "답은 참고용이에요 · 투자 권유가 아니에요 · 대화는 이 브라우저에만 남아요"));
  pane.append(head, box, foot);
  document.body.append(pane, btn);

  const EXAMPLES = RE ? ["분당구 아파트 요즘 시세 흐름은?", "서울에서 1년간 가장 많이 오른 구는?", "전세가율 높아서 조심할 지역 알려 줘", "부동산 권역 예측이랑 금리 요약해 줘", "성남 재건축 소식 정리해 줘"]
    : ["오늘 코스피 움직임과 이유 정리해 줘", "반도체 관련 최근 소식 알려 줘", "삼성전자 최근 공시랑 주가 흐름은?", "AI 예측 이번 주 성적 어때?", "요즘 환율이 왜 이래?"];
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
  function draw() {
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
    } else for (const m of log) box.append(bubble(m));
    box.scrollTop = box.scrollHeight;
  }
  const open = on => {
    pane.hidden = !on; btn.setAttribute("aria-expanded", String(on));
    if (on) { draw(); setTimeout(() => ta.focus(), 30); }
  };
  btn.onclick = () => open(pane.hidden);
  bClose.onclick = () => { open(false); btn.focus(); };
  bNew.onclick = () => { if (busy) return; log = []; save(); draw(); ta.focus(); };
  pane.addEventListener("keydown", e => { if (e.key === "Escape") { open(false); btn.focus(); } });
  ta.addEventListener("keydown", e => { if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); ask(ta.value); } });
  ta.addEventListener("input", () => { ta.style.height = "auto"; ta.style.height = `${Math.min(120, ta.scrollHeight)}px`; });
  send.onclick = () => ask(ta.value);

  // ── 묻기 ──
  let busy = false;
  async function ask(q, card) {
    q = String(q || "").trim();
    if (!q || busy) return;
    busy = true; send.disabled = true; btn.classList.add("busy");
    ta.value = ""; ta.style.height = "auto";
    const history = log.filter(m => m.role === "user" || m.role === "ai").slice(-10).map(m => ({ role: m.role === "ai" ? "assistant" : "user", text: m.text }));
    log.push({ role: "user", text: q }); save(); draw();
    const wait = mk("div", "qk-who"), wb = mk("div", "qk-msg ai qk-wait", "🐾 자료 찾는 중…");
    wait.append(quokka(26), wb); box.append(wait); box.scrollTop = box.scrollHeight;
    const t0 = Date.now(), tick = setInterval(() => { wb.textContent = `🐾 자료 찾는 중… ${Math.round((Date.now() - t0) / 1000)}초`; }, 1000);
    try {
      const token = (await db.auth.getSession()).data.session?.access_token;
      if (!token) throw new Error("로그인이 필요해요. 다시 로그인한 뒤 물어봐 주세요.");
      const reTab = () => (detailOpen() ? "단지 상세" : document.querySelector(".side-tabs button[aria-selected=\"true\"]")?.textContent?.trim() || "");
      const pop = card || popupNow();   // 카드 단추로 물으면 그 카드 글
      const context = RE ? { page: "re", tab: reTab(), popup: card || popupNow(), place: placeNow(), lang: "ko" }
        : { tab: document.getElementById("side")?.dataset.tab || "", popup: pop, lang: typeof LANG === "string" ? LANG : "ko" };
      const r = await fetch(`${SUPABASE_URL}/functions/v1/site-ai?mode=ask`, { method: "POST",
        headers: { "Content-Type": "application/json", apikey: SUPABASE_KEY, Authorization: `Bearer ${token}` },
        body: JSON.stringify({ question: q, history, context }) });
      const j = await r.json().catch(() => ({ error: `서버 응답을 읽지 못했어요 (${r.status})` }));
      if (!r.ok || j.error) throw new Error(j.error || `서버 오류 (${r.status})`);
      const d = new Date();
      log.push({ role: "ai", text: j.answer, tools: (j.tools || []).map(t => t.name), at: `${d.getHours()}:${String(d.getMinutes()).padStart(2, "0")}`, cost: j.cost_usd });
      if (j.limit) quota.textContent = `오늘 ${j.used}/${j.limit}번 썼어요 · 이 사이트 자료로 답해요`;
    } catch (e) {
      log.push({ role: "error", text: `😢 ${e.message || e}` });
    } finally {
      clearInterval(tick); busy = false; send.disabled = false; btn.classList.remove("busy");
      save(); if (!pane.hidden) draw();
    }
  }

  // 로그인 화면·자동 로그아웃 때는 숨김(#app 이 보일 때만)
  const app = document.getElementById("app");
  const sync = () => { const show = !app || (!app.hidden && getComputedStyle(app).display !== "none"); btn.hidden = !show; if (!show) pane.hidden = true; };
  if (app) new MutationObserver(sync).observe(app, { attributes: true, attributeFilter: ["hidden", "style", "class"] });
  sync();
  const askAbout = (q, card) => { open(true); if (busy) return; ask(q, String(card || "").slice(0, 590)); };
  globalThis.QUOKKA = { open: () => open(true), ask, askAbout };
  { const s = document.createElement("script"); s.src = "qk-ask.js"; document.head.append(s); }   // 3단계 카드 단추
})();
