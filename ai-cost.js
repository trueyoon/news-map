// 💰 AI 비용 계기판 — 운영자에게만(2026-12-18 사용자 "AI 비용 계기판, 나만 보이게 회원 탭 옆에").
// admin-link.js 가 운영자일 때만 불러옴(회원에게는 파일 자체를 안 받음). index.html 수정 없음.
// 부동산 페이지 위쪽에도(2026-12-21 사용자 "부동산 사이트 상단에도") — 두 페이지 모두 같은 숫자(어디서 물었든 다 합침). 쿼카 답이 오면 바로 새로 셈(qk:cost).
// 사이트가 남긴 비용 기록을 브라우저에서 모아 보여 줌 — 새 표·SQL 없음, Claude 안 부름.
//   ai_notes(아침 AI 예측) · ai_reviews(틀린 예측 돌아보기) · re_ai_notes(부동산 권역 예측) · re_good_notes(호재뉴스 글)
//   · re_ai_usage(누를 때마다 부르는 것: 쿼카·상품담기·비교 해석·집 분석·집 비교 — cart_runs·re_item_ai 는 같은 호출이라 안 셈)
// 월 한도는 Anthropic 화면에서 정한 값을 사용자가 여기 한 번 적음(브라우저 기억 aiCostLimit). 80% 주황, 100% 빨강.
(function () {
  "use strict";
  if (globalThis.AICOST) return;
  const H = 3600e3;
  const SRC = [
    { key: "brief", name: "🔮 아침 AI 예측·한마디", table: "ai_notes" },
    { key: "newsig", name: "🧪 뉴스 신호 시험", table: "ai_notes", slot: "news" },   // 2026-12-22 — 같은 표의 slot news 만
    { key: "review", name: "🧠 틀린 예측 돌아보기", table: "ai_reviews" },
    { key: "reFc", name: "🏠 부동산 권역 예측", table: "re_ai_notes" },
    { key: "good", name: "📣 호재뉴스 AI 글", table: "re_good_notes" },
  ];
  const KIND = { chat: "🐾 쿼카", cart: "🛒 내 상품 AI", cmp: "⚖️ 옛 비교 탭 해석", item: "🏠 집 AI 분석", compare: "🏠 집 비교 AI", my: "💼 옛 내 자산" };
  const kstDay = (t = Date.now()) => new Date(t + 9 * H).toISOString().slice(0, 10);
  const monthOf = d => d.slice(0, 7);
  const prevMonth = m => { const [y, mm] = m.split("-").map(Number); return mm === 1 ? `${y - 1}-12` : `${y}-${String(mm - 1).padStart(2, "0")}`; };
  const daysIn = m => { const [y, mm] = m.split("-").map(Number); return new Date(Date.UTC(y, mm, 0)).getUTCDate(); };
  const usd = v => `$${(v || 0).toFixed(v >= 100 ? 0 : 2)}`;
  const won = (v, fx) => (fx ? `약 ${Math.round(v * fx).toLocaleString("ko-KR")}원` : "");
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const getLimit = () => Number(localStorage.getItem("aiCostLimit")) || 0;

  let data = null, loadedAt = 0, loading = null, btn = null, pane = null;

  async function readAll(path) {                         // 1,000줄씩 나눠 읽기
    const out = [];
    for (let from = 0; from < 20000; from += 1000) {
      const { data: rows, error } = await db.from(path.t).select(path.s).gte("day", path.since).range(from, from + 999);
      if (error) throw error;
      out.push(...rows);
      if (rows.length < 1000) break;
    }
    return out;
  }
  async function load(force) {
    if (!force && data && Date.now() - loadedAt < 10 * 60e3) return data;
    if (loading) return loading;
    loading = (async () => {
      const cur = monthOf(kstDay()), since = `${prevMonth(cur)}-01`;
      const parts = await Promise.all([
        ...SRC.map(s => readAll({ t: s.table, s: s.table === "ai_notes" ? "day,slot,cost_usd" : "day,cost_usd", since }).then(rows => rows.filter(r => s.table !== "ai_notes" || (r.cost_usd != null && (s.slot ? r.slot === s.slot : r.slot !== "news"))).map(r => ({ day: r.day, usd: Number(r.cost_usd) || 0, key: s.key }))).catch(() => [])),
        readAll({ t: "re_ai_usage", s: "day,kind,cost_usd,user_id", since }).then(rows => rows.map(r => ({ day: r.day, usd: Number(r.cost_usd) || 0, key: `k:${r.kind}`, user: r.user_id || "owner" }))).catch(() => []),
      ]);
      let fx = 0;
      try { const { data: p } = await db.from("latest_prices").select("value").eq("symbol", "USDKRW").maybeSingle(); fx = Number(p?.value) || 0; } catch { /* 원화 표시는 빼고 */ }
      let names = {}, me = "";
      try {
        const { data: { session } } = await db.auth.getSession();
        me = session?.user?.id || "";
        const r = await fetch(`${SUPABASE_URL}/functions/v1/members?mode=list`, { method: "POST", headers: { "Content-Type": "application/json", apikey: SUPABASE_KEY, Authorization: `Bearer ${session.access_token}` }, body: "{}" });
        const j = await r.json();
        for (const m of j.members || []) names[m.user_id] = m.name || m.email;
      } catch { /* 이름 없이 */ }
      data = { rows: parts.flat().map(r => (r.user && r.user === me ? { ...r, user: "owner" } : r)), fx, names, cur };   // 운영자 본인 id 도 "운영자(나)"
      loadedAt = Date.now();
      return data;
    })().finally(() => { loading = null; });
    return loading;
  }

  function summarize(d) {
    const cur = d.cur, prev = prevMonth(cur), today = kstDay();
    const inM = m => d.rows.filter(r => monthOf(r.day) === m);
    const C = inM(cur), P = inM(prev);
    const sum = a => a.reduce((s, r) => s + r.usd, 0);
    const total = sum(C), prevTotal = sum(P);
    const byKey = {};
    for (const r of C) { const b = (byKey[r.key] ??= { usd: 0, n: 0 }); b.usd += r.usd; b.n++; }
    const byDay = {};
    for (const r of C) byDay[r.day] = (byDay[r.day] || 0) + r.usd;
    // 앞으로: 최근 7일(오늘 빼고) 하루 평균 × 남은 날(오늘 포함)
    const dayNo = Number(today.slice(8, 10)), nDays = daysIn(cur);
    const allDay = {};
    for (const r of d.rows) allDay[r.day] = (allDay[r.day] || 0) + r.usd;
    // 자동 작업(아침 예측·돌아보기·부동산 예측·호재 글)은 매일 비슷 → 최근 7일 평균, 누를 때 쓰는 AI(쿼카 등)는 들쭉날쭉 → 최근 7일 평균을 따로
    const isAuto = r => !r.key.startsWith("k:");
    let a7 = 0, m7 = 0;
    for (let i = 1; i <= 7; i++) { const k = kstDay(Date.now() - i * 24 * H); for (const r of d.rows) if (r.day === k) { if (isAuto(r)) a7 += r.usd; else m7 += r.usd; } }
    const autoPerDay = a7 / 7, manualPerDay = m7 / 7, perDay = autoPerDay + manualPerDay;
    const todaySoFar = byDay[today] || 0;
    const projected = total - todaySoFar + perDay * (nDays - dayNo + 1);
    const byUser = {};
    for (const r of C) if (r.user) { const b = (byUser[r.user] ??= { usd: 0, n: 0 }); b.usd += r.usd; b.n++; }
    return { cur, prev, total, prevTotal, byKey, byDay, perDay, autoPerDay, manualPerDay, projected, today, todaySoFar, nDays, dayNo, byUser };
  }

  const css = el("style");
  css.textContent = `
#aiCostBtn { all: unset; cursor: pointer; white-space: nowrap; font: inherit; color: var(--text); padding: 2px 6px; border-radius: 6px; border: 1px solid transparent; }
#aiCostBtn:hover, #aiCostBtn:focus-visible { border-color: var(--line); }
#aiCostBtn b { margin-left: 3px; font-weight: 700; color: var(--accent); }
#aiCostBtn.warn b { color: #f59e0b; } #aiCostBtn.over b { color: #ef4444; }
#aiCostBtn.warn, #aiCostBtn.over { border-color: currentColor; }
#aiCostBtn.warn { color: #f59e0b; } #aiCostBtn.over { color: #ef4444; }
#aiCost { position: fixed; z-index: 905; top: 56px; right: 14px; width: min(460px, calc(100vw - 20px)); max-height: calc(100vh - 80px); overflow: auto;
  background: var(--panel); color: var(--text); border: 1px solid var(--line); border-radius: 12px; box-shadow: 0 14px 40px rgba(0,0,0,.45); padding: 14px 16px 16px; font-size: 13.5px; line-height: 1.55; }
#aiCost h3 { margin: 0; font-size: 16px; } #aiCost h4 { margin: 14px 0 6px; font-size: 13.5px; color: var(--muted); font-weight: 700; }
#aiCost .ac-top { display: flex; align-items: center; gap: 8px; } #aiCost .ac-top .sp { flex: 1; }
#aiCost .ac-x { all: unset; cursor: pointer; padding: 2px 8px; border-radius: 6px; border: 1px solid var(--line); }
#aiCost .ac-big { display: flex; align-items: baseline; gap: 10px; margin-top: 10px; } #aiCost .ac-big b { font-size: 30px; line-height: 1.1; }
#aiCost .ac-sub { color: var(--muted); font-size: 12.5px; }
#aiCost .ac-bar { position: relative; height: 12px; border-radius: 99px; background: var(--panel-2, #172033); border: 1px solid var(--line); margin: 10px 0 4px; overflow: hidden; }
#aiCost .ac-bar i { position: absolute; inset: 0 auto 0 0; background: #22c55e; border-radius: 99px; }
#aiCost .ac-bar i.proj { background: repeating-linear-gradient(45deg, rgba(148,163,184,.35) 0 4px, transparent 4px 8px); }
#aiCost .ac-bar.warn i:not(.proj) { background: #f59e0b; } #aiCost .ac-bar.over i:not(.proj) { background: #ef4444; }
#aiCost .ac-alert { margin-top: 8px; padding: 8px 10px; border-radius: 8px; font-weight: 600; }
#aiCost .ac-alert.warn { background: rgba(245,158,11,.14); border: 1px solid rgba(245,158,11,.5); color: #f59e0b; }
#aiCost .ac-alert.over { background: rgba(239,68,68,.14); border: 1px solid rgba(239,68,68,.5); color: #ef4444; }
#aiCost .ac-lim { display: flex; align-items: center; gap: 6px; margin-top: 8px; flex-wrap: wrap; }
#aiCost .ac-lim input { width: 80px; padding: 3px 6px; border-radius: 6px; border: 1px solid var(--line); background: var(--bg); color: var(--text); font: inherit; }
#aiCost .ac-lim button, #aiCost .ac-btn { all: unset; cursor: pointer; padding: 3px 10px; border-radius: 6px; border: 1px solid var(--line); background: var(--panel-2, #172033); }
#aiCost table { width: 100%; border-collapse: collapse; } #aiCost td { padding: 4px 2px; border-bottom: 1px solid var(--line); }
#aiCost td.n { text-align: right; white-space: nowrap; font-variant-numeric: tabular-nums; } #aiCost td.p { width: 34%; }
#aiCost td.p span { display: block; height: 7px; border-radius: 99px; background: var(--accent); min-width: 2px; }
#aiCost .ac-days { display: flex; align-items: flex-end; gap: 2px; height: 70px; padding-top: 4px; border-bottom: 1px solid var(--line); }
#aiCost .ac-days i { flex: 1; background: var(--accent); border-radius: 2px 2px 0 0; min-height: 1px; opacity: .85; }
#aiCost .ac-days i.today { background: #22c55e; } #aiCost .ac-days i.future { background: transparent; border: 1px dashed var(--line); border-bottom: 0; height: 100% !important; opacity: .4; }
#aiCost .ac-dl { display: flex; justify-content: space-between; color: var(--muted); font-size: 11px; }
#aiCost .ac-note { color: var(--muted); font-size: 12px; margin-top: 12px; } #aiCost a { color: var(--accent); }
`;
  if (/real-estate/.test(location.pathname)) css.textContent += `#aiCostBtn { background: var(--bg); border-color: var(--line); border-radius: 8px; padding: 6px 10px; font-size: 14px; } #aiCostBtn:hover { border-color: var(--accent); } @media (max-width: 700px) { #aiCostBtn { padding: 4px 9px; font-size: 13px; } }`;   // 부동산 페이지의 다른 단추와 같은 모양
  document.head.append(css);

  function level(total, projected) {
    const lim = getLimit();
    if (!lim) return "";
    return total >= lim ? "over" : total >= lim * 0.8 || projected >= lim ? "warn" : "";
  }
  function paintBtn(s) {
    if (!btn) return;
    const lim = getLimit(), lv = level(s.total, s.projected);
    btn.className = lv;
    btn.querySelector("b").textContent = lim ? `${usd(s.total)} · ${Math.round(s.total / lim * 100)}%` : usd(s.total);
    btn.title = `이번 달 AI 비용 ${usd(s.total)}${lim ? ` / 한도 $${lim}` : ""} · 달 말 예상 ${usd(s.projected)}`;
  }

  function render() {
    if (!pane || !data) return;
    const s = summarize(data), lim = getLimit(), lv = level(s.total, s.projected), fx = data.fx;
    paintBtn(s);
    pane.replaceChildren();
    const top = pane.appendChild(el("div", "ac-top"));
    top.append(el("h3", null, "💰 AI 비용 계기판"), el("span", "sp"));
    const re = el("button", "ac-btn", "새로 읽기"); re.type = "button"; re.onclick = async () => { re.textContent = "읽는 중…"; await load(true); render(); };
    const x = el("button", "ac-x", "✕"); x.type = "button"; x.onclick = () => toggle(false);
    top.append(re, x);
    pane.append(el("div", "ac-sub", `${s.cur.replace("-", "년 ")}월 · 운영자에게만 보여요`));

    const big = pane.appendChild(el("div", "ac-big"));
    big.append(el("b", null, usd(s.total)), el("span", "ac-sub", `${won(s.total, fx)}${lim ? ` · 한도 $${lim}의 ${Math.round(s.total / lim * 100)}%` : ""}`));
    if (lim) {
      const bar = pane.appendChild(el("div", `ac-bar ${lv}`));
      const pj = el("i", "proj"); pj.style.width = `${Math.min(100, s.projected / lim * 100)}%`;
      const now = el("i"); now.style.width = `${Math.min(100, s.total / lim * 100)}%`;
      bar.append(pj, now);
    }
    pane.append(el("div", "ac-sub", `오늘 ${usd(s.todaySoFar)} · 최근 7일 하루 평균 ${usd(s.perDay)}(자동 작업 ${usd(s.autoPerDay)} + 누를 때 쓰는 AI ${usd(s.manualPerDay)}) · 이대로면 달 말 약 ${usd(s.projected)}${fx ? `(${won(s.projected, fx)})` : ""} · 지난달 ${usd(s.prevTotal)}`));
    if (lv === "over") pane.append(el("div", "ac-alert over", `⛔ 이번 달 기록이 한도($${lim})에 닿았어요. Anthropic 이 막으면 쿼카·아침 예측 등 모든 AI 기능이 멈춰요 — 아래 링크에서 한도를 확인해 주세요.`));
    else if (lv === "warn") pane.append(el("div", "ac-alert warn", s.total >= lim * 0.8 ? `⚠️ 한도($${lim})의 80%를 넘었어요. 한도를 올리거나 쿼카·AI 분석을 조금 아껴 주세요.` : `⚠️ 지금 속도면 달 말에 한도($${lim})를 넘을 수 있어요(예상 ${usd(s.projected)}).`));

    const limRow = pane.appendChild(el("div", "ac-lim"));
    limRow.append(el("span", "ac-sub", "내 월 한도(Anthropic 에 정한 값): $"));
    const inp = el("input"); inp.type = "number"; inp.min = "1"; inp.step = "1"; inp.value = lim || ""; inp.placeholder = "예: 30";
    const sv = el("button", null, "저장"); sv.type = "button";
    sv.onclick = () => { const v = Math.round(Number(inp.value)); if (v > 0) localStorage.setItem("aiCostLimit", String(v)); else localStorage.removeItem("aiCostLimit"); render(); };
    inp.addEventListener("keydown", e => { if (e.key === "Enter") sv.click(); });
    limRow.append(inp, sv);
    if (!lim) limRow.append(el("span", "ac-sub", "← 적어 두면 80%에서 경고해요"));

    // 기능별
    pane.append(el("h4", null, "어디에 썼나 (이번 달)"));
    const rows = [...SRC.map(x => [x.key, x.name]), ...Object.entries(KIND).map(([k, n]) => [`k:${k}`, n])]
      .map(([k, label]) => ({ label, usd: (s.byKey[k] || {}).usd || 0, cnt: (s.byKey[k] || {}).n || 0 }))
      .filter(r => r.usd > 0 || r.cnt > 0).sort((a, b) => b.usd - a.usd);
    const tb = pane.appendChild(el("table")), mx = Math.max(...rows.map(r => r.usd), 0.0001);
    for (const r of rows) {
      const tr = tb.appendChild(el("tr"));
      const p = el("td", "p"), sp = el("span"); sp.style.width = `${r.usd / mx * 100}%`; p.append(sp);
      tr.append(el("td", null, r.label), p, el("td", "n", usd(r.usd)), el("td", "n ac-sub", `${r.cnt}번 · ${s.total ? Math.round(r.usd / s.total * 100) : 0}%`));
    }
    if (!rows.length) pane.append(el("div", "ac-sub", "이번 달 기록이 아직 없어요."));

    // 날마다
    pane.append(el("h4", null, "날마다"));
    const days = pane.appendChild(el("div", "ac-days")), dmx = Math.max(...Object.values(s.byDay), s.perDay, 0.0001);
    for (let i = 1; i <= s.nDays; i++) {
      const k = `${s.cur}-${String(i).padStart(2, "0")}`, v = s.byDay[k] || 0;
      const b = el("i", k === s.today ? "today" : i > s.dayNo ? "future" : null);
      if (i <= s.dayNo) b.style.height = `${v / dmx * 100}%`;
      b.title = `${Number(s.cur.slice(5))}/${i} ${i <= s.dayNo ? usd(v) : "(앞으로)"}`;
      days.append(b);
    }
    const dl = pane.appendChild(el("div", "ac-dl")); dl.append(el("span", null, "1일"), el("span", null, `${Math.ceil(s.nDays / 2)}일`), el("span", null, `${s.nDays}일`));

    // 사람별(누를 때 부르는 AI 만)
    const users = Object.entries(s.byUser).sort((a, b) => b[1].usd - a[1].usd);
    if (users.length) {
      pane.append(el("h4", null, "사람별 (쿼카·내 상품·집 분석)"));
      const ut = pane.appendChild(el("table"));
      for (const [u, v] of users) {
        const tr = ut.appendChild(el("tr"));
        tr.append(el("td", null, u === "owner" || !data.names[u] ? (u === "owner" ? "운영자(나)" : "회원(이름 모름)") : data.names[u]), el("td", "n", usd(v.usd)), el("td", "n ac-sub", `${v.n}번`));
      }
    }
    const note = pane.appendChild(el("div", "ac-note"));
    note.append("사이트가 남긴 기록(토큰 수 × 요금표)으로 계산한 값이라 실제 청구와 조금 다를 수 있어요. 시험 호출처럼 기록을 안 남긴 것은 빠져요. 정확한 금액과 한도는 ");
    const a1 = el("a", null, "사용량"); a1.href = "https://platform.claude.com/usage"; a1.target = "_blank"; a1.rel = "noopener noreferrer";
    const a2 = el("a", null, "한도 설정"); a2.href = "https://platform.claude.com/settings/spend-limits"; a2.target = "_blank"; a2.rel = "noopener noreferrer";
    note.append(a1, " · ", a2, " 화면에서 볼 수 있어요. Anthropic 의 한 달은 UTC 기준(한국 오전 9시에 바뀜).");
    globalThis.HEALTH?.line(pane);                       // 🩺 사이트 상태 한 줄(health.js)
  }

  function toggle(on) {
    if (on && !pane) { pane = el("section"); pane.id = "aiCost"; pane.setAttribute("role", "dialog"); pane.setAttribute("aria-label", "AI 비용 계기판"); document.body.append(pane);
      pane.addEventListener("keydown", e => { if (e.key === "Escape") toggle(false); }); }
    if (!pane) return;
    pane.hidden = !on;
    if (on) { pane.replaceChildren(el("div", "ac-sub", "불러오는 중…")); load().then(render).catch(e => { pane.replaceChildren(el("div", "ac-sub", `읽지 못했어요: ${e.message || e}`)); }); }
  }
  document.addEventListener("click", e => { if (pane && !pane.hidden && !pane.contains(e.target) && e.target !== btn && !btn?.contains(e.target)) toggle(false); });

  async function refreshBtn() {
    if (!btn || document.visibilityState !== "visible") return;
    try { await load(); paintBtn(summarize(data)); } catch { /* 다음에 */ }
  }
  function place() {
    const anchor = document.getElementById("adminLink") || document.getElementById("logout");
    if (!anchor || btn) return;
    btn = el("button"); btn.type = "button"; btn.id = "aiCostBtn";
    btn.append("💰 AI 비용", el("b"));
    btn.onclick = () => toggle(!pane || pane.hidden);
    (document.getElementById("adminLink") ? anchor.after(btn) : anchor.before(btn));
    refreshBtn();
    setInterval(refreshBtn, 30 * 60e3);
  }
  function remove() { btn?.remove(); btn = null; pane?.remove(); pane = null; }
  addEventListener("qk:cost", () => { if (!btn) return; loadedAt = 0; setTimeout(() => refreshBtn().then(() => { if (pane && !pane.hidden) render(); }), 800); });
  globalThis.AICOST = { close: () => toggle(false), place, remove, load, summarize, render: () => render() };
  place();
})();
