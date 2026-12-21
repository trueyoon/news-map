// 🔮 향후 예측 — [AI 판단 결과] 탭의 두 번째 안쪽 탭 (2026-12-21 사용자 "예측 모델이 필요해 … 'AI 예측 결과'와 '향후 예측' 탭으로 나눠줄래?")
// - 상품마다 카드 하나: 지난 값 그래프 + 앞으로 움직일 범위(80%) 부채꼴 + [내일 · 3거래일 · 1주 · 1달] 방향·확률·값 범위 + 이유.
//   방향은 계산식이 뚜렷할 때만 말하고(내일 55%·3일 65% 이상), 아니면 "모르겠음" + 범위. 1주·1달은 시험에서 동전과 같아 범위만(CLAUDE.md "적중률 바로잡기").
// - 2026-12-21 사용자 "목록 탭을 만들어 주고, 3일·1주일·한 달 뒤로 시간을 고르는 목록 탭도" → 보기 세 개:
//   [📋 상품 목록](어떤 상품이 어떻게 될지 한 줄씩) · [⏱ 기간별 목록](기간을 고르면 상품마다 방향·범위·AI 분석·비슷한 때 기록) · [📈 그래프](처음 만든 카드).
//   "비슷한 때 기록"(f.past, 서버 ai-brief/past.js)은 참고 사실이지 예측이 아님 — 방향 색을 쓰지 않고 따로 적음.
// - 자료: ai_notes(AINOTE, 매일 07:25) · ai_forecasts(그날 기준값) · 화면이 이미 받은 하루 시세(market.daily)·당일 시세(LIVEQ, 운영자만) · etf_daily(고른 ETF 만, 약 100일)
//   · re_forecasts(권역 집값) · ai-verdict.js 의 기록(실제 성적·상품담기 예측). Claude 안 부름(비용 0), 새 표·SQL 없음.
// - ai-verdict.js 가 칸(#aiFuture)을 만들고 AIFUTURE.load(칸)을 부름. list-sort.js 가 ai-verdict.js 다음에 불러옴.
// ⚠️ 정규식에 (?<= (?<! 금지(옛 아이폰).
(() => {
  if (typeof db === "undefined" || typeof el !== "function" || !globalThis.AINOTE || !globalThis.FCR || !globalThis.AIVERDICT) return;
  const H = 36e5, DAY = 24 * H, NS = "http://www.w3.org/2000/svg";
  const HZS = ["1d", "3d", "1w", "1m"];
  const COIN = new Set(["BTCKRW"]);
  const WD = ["일", "월", "화", "수", "목", "금", "토"];
  // 지난 시험 성적(서버 overnight.js 를 최근 60거래일로 다시 채점한 것, 2026-12-17) — 1주·1달은 방향을 내지 않음
  const TESTED = { "1d": "말한 것 중 71% (해외·원자재 75%, 국내 66%)", "3d": "아주 뚜렷할 때만 — 73%", "1w": "해외·원자재가 아주 크게 움직인 날만 — 74%", "1m": "방향 안 말함(어떤 방법도 동전)" };   // 2025-07~2026-12, 안 본 날로 시험(overnight.js)
  const HNAME = { "1d": "다음 거래일", "3d": "3거래일 뒤", "1w": "1주 뒤", "1m": "1달 뒤" };
  const ZONE = { seoul_cbd: "서울 도심권", seoul_ne: "서울 동북권", seoul_nw: "서울 서북권", seoul_sw: "서울 서남권", seoul_se: "서울 동남권", gg_south: "경기 남부(경부축)", gg_west: "경기 서부", gg_north: "경기 북부", gg_east: "경기 동부", gg_outer: "경기 남부 외곽" };
  const EVENT = { FOMC: "미 연준 금리 결정(FOMC)", ECB: "유럽중앙은행 금리 결정", BOJ: "일본은행 금리 결정", EIA: "미 원유 재고 발표(EIA)", KCS: "관세청 10일 수출 발표" };

  const kstDay = t => new Date(t + 9 * H).toISOString().slice(0, 10);
  const md = d => `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}`;
  const mdw = d => `${md(d)}(${WD[new Date(`${d}T00:00:00Z`).getUTCDay()]})`;
  const val = (v, unit) => (v == null || !isFinite(v) ? "–" : unit === "%p" ? `${Number(v).toFixed(2)}%` : Math.abs(v) >= 1e7 ? `${Math.round(v / 1e4).toLocaleString()}만` : Math.abs(v) >= 1000 ? Math.round(v).toLocaleString() : Number(v).toFixed(2));
  const moveOf = (a, b, unit) => (unit === "%p" ? b - a : (b / a - 1) * 100);
  const moveTxt = (m, unit) => `${m > 0 ? "▲" : m < 0 ? "▼" : ""}${Math.abs(m).toFixed(2)}${unit === "%p" ? "%p" : "%"}`;
  const cls = m => (m > 0 ? "up" : m < 0 ? "down" : "");
  const store = { get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* 기억 없음 */ } } };
  const btn = (c, t, f) => { const b = el("button", c, t); b.type = "button"; b.onclick = f; return b; };
  const svg = (n, a = {}, t) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); if (t != null) e.textContent = t; return e; };

  // ── 자료 ──
  let got = null, gotAt = 0, wait = null, bad = null;
  function fetchAll(force) {
    if (wait) return wait;
    if (got && !force && Date.now() - gotAt < 10 * 60e3) return Promise.resolve();
    return (wait = (async () => {
      bad = null;
      try {
        const n = await AINOTE.load();
        if (!n) throw new Error("예측 기록을 읽지 못했어요");
        if (n.empty) { got = { empty: true }; gotAt = Date.now(); return; }
        const codes = [...new Set((n.note?.forecasts || []).map(f => f.pid).filter(p => p.startsWith("etf:")).map(p => p.slice(4)))];
        const wq = await db.from("ai_notes").select("day,raw").eq("slot", "wide").order("day", { ascending: false }).limit(1).then(x => x.data?.[0] || null, () => null);   // ETF 전체(없으면 빈칸)
        const wide = wq && Date.parse(n.day) - Date.parse(wq.day) < 6 * DAY ? wq.raw : null, wcodes = (wide?.items || []).filter(x => x.pid.startsWith("etf:")).map(x => x.code).filter(c => !codes.includes(c));
        const [r, e, z, , , w1, w2] = await Promise.all([
          db.from("ai_forecasts").select("pid,horizon,base_value,base_date,steps,band").eq("day", n.day).eq("slot", n.slot).limit(300),
          codes.length ? db.from("etf_daily").select("code,d,close").in("code", codes).gte("d", kstDay(Date.now() - 95 * DAY)).order("d").limit(1000) : { data: [] },
          db.from("re_forecasts").select("day,zone,call,prob,target_months").gte("day", kstDay(Date.now() - 21 * DAY)).order("day", { ascending: false }).limit(20),
          AIVERDICT.fetch().catch(() => null),
          globalThis.LIVEQ?.load?.(),
          ...[0, 1].map(k => (wcodes.length ? db.from("etf_daily").select("code,d,close").in("code", wcodes).gte("d", kstDay(Date.now() - 15 * DAY)).order("d").order("code").range(k * 1000, k * 1000 + 999) : { data: [] })),
        ]);
        if (r.error) throw r.error;
        for (let i = 0; i < 40 && !(typeof market !== "undefined" && market?.daily); i++) await new Promise(ok => setTimeout(ok, 250));   // 시세가 아직이면 잠깐 기다림
        const etf = new Map(); for (const x of [...(e.data || []), ...(w1.data || []), ...(w2.data || [])]) (etf.get(x.code) || etf.set(x.code, []).get(x.code)).push({ d: String(x.d).slice(0, 10), v: Number(x.close) });
        const zs = z.data || [];
        got = { n, wide, rows: new Map((r.data || []).map(x => [`${x.pid}|${x.horizon}`, x])), etf, zones: zs.filter(x => x.day === zs[0].day) };
        gotAt = Date.now();
      } catch (x) { bad = x; } finally { wait = null; }
    })());
  }
  // 하루 값 + 당일 시세(운영자만, 공식 값보다 새 거래일일 때)
  function pointsOf(pid) {
    const code = pid.startsWith("etf:") ? pid.slice(4) : pid;
    const pts = pid.startsWith("etf:") ? [...(got.etf.get(code) || [])]
      : (typeof market !== "undefined" && market?.daily?.get(pid) || []).map(p => ({ d: new Date(p.t).toISOString().slice(0, 10), v: Number(p.v) }));
    const q = globalThis.LIVEQ?.get?.(code);
    if (q?.price && q._t && LIVEQ.tradeInfo && (pid.startsWith("etf:") || /^KOS/.test(pid))) {
      const ti = LIVEQ.tradeInfo(q._t);
      if (!pts.length || ti.day > pts[pts.length - 1].d) pts.push({ d: ti.day, v: Number(q.price), intra: ti.intra });
    }
    return pts;
  }
  function products() {
    const m = new Map();
    for (const f of got.n.note?.forecasts || []) {
      if (f.pid.startsWith("re:")) continue;
      const p = m.get(f.pid) || m.set(f.pid, { pid: f.pid, name: f.name || f.pid, unit: f.unit || "%", coin: COIN.has(f.pid), f: {} }).get(f.pid);
      const r = got.rows.get(`${f.pid}|${f.horizon}`) || {};
      p.f[f.horizon] = { ...f, hold: f.hold ?? f.prob < FCR.HOLD, steps: Number(r.steps) || { "1d": 1, "3d": 3, "1w": 5, "1m": 21 }[f.horizon],
        range: f.range ?? FCR.range({ horizon: f.horizon, band: r.band }), due: AIVERDICT.dueOf({ ...r, horizon: f.horizon, day: got.n.day, coin: p.coin }) };
      if (r.base_date) { p.baseD = String(r.base_date).slice(0, 10); if (r.base_value != null) p.baseV = Number(r.base_value); }
    }
    for (const p of m.values()) finish(p);
    return [...m.values()].sort((a, b) => (b.top?.prob || 0) - (a.top?.prob || 0));
  }

  // 기준 값·지난 값·결과 붙이기(아침 AI 예측 상품과 ETF 전체가 같이 씀)
  function finish(p) {
    const pts = pointsOf(p.pid);
    p.baseD ||= got.n.day;
    const upto = pts.filter(x => x.d <= p.baseD), last = upto[upto.length - 1];
    if (p.baseV == null && last) { p.baseV = last.v; if (last.d < p.baseD) p.baseD = last.d; }        // 기준일 공식 값이 아직이면 가장 최근 값에서 시작
    p.past = upto.slice(-45); p.after = pts.filter(x => x.d > p.baseD);
    if (p.baseV != null && (!p.past.length || p.past[p.past.length - 1].d < p.baseD)) p.past.push({ d: p.baseD, v: p.baseV });
    // 결과가 이미 정해진 기간(값이 들어왔거나, 지난 날이거나, 오늘 한국 장이 끝남)은 "앞으로"에서 뺌
    const now = new Date(Date.now() + 9 * H), today = kstDay(Date.now()), krDone = now.getUTCHours() * 60 + now.getUTCMinutes() >= 930 && (p.pid.startsWith("etf:") || /^KOS/.test(p.pid) || p.pid === "KTB10Y");
    for (const f of Object.values(p.f)) { f.real = p.after.find(x => x.d === f.due); f.done = (f.real && !f.real.intra && !p.coin) || f.due < today || (f.due === today && krDone); }
    p.top = Object.values(p.f).filter(f => !f.hold && !f.done).sort((a, b) => b.prob - a.prob)[0] || null;
    return p;
  }
  // 🔭 ETF 전체·지수 3개(2026-12-21 사용자 "ETF 61개와 지수 전체로 넓혀줘") — 서버 fc-wide 가 화~토 07:10 에 계산(같은 계산식, Claude 안 부름). 아침 AI 예측에 있는 상품은 그쪽을 씀
  function wideProducts(have) {
    const w = got.wide; if (!w?.items) return [];
    const S = { "1d": 1, "3d": 3, "1w": 5, "1m": 21 };
    return w.items.filter(x => !have.has(x.pid)).map(x => {
      const p = { pid: x.pid, name: x.name, unit: "%", wide: true, themes: x.themes, f: {}, baseD: w.kr, day: w.day };
      for (const h of HZS) {
        const f = x.f?.[h] || {}, hold = !f.c;
        p.f[h] = { pid: x.pid, horizon: h, call: f.c || "up", prob: hold ? 50 : f.p, hold, steps: S[h], range: x.u * Math.sqrt(S[h]) * FCR.K[h], due: AIVERDICT.dueOf({ base_date: w.kr, steps: S[h], horizon: h, day: w.day }),
          proof: f.pr ? { hit: f.pr[0], n: f.pr[1] } : null, past: f.past, reason: whyWide(w, x, h, f) };
      }
      return finish(p);
    });
  }
  const pc = (v, d = 2) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v).toFixed(d)}%`;
  function whyWide(w, x, h, f) {
    if (f.c) {
      const g = w.world || {}, t = x.tw, seen = [t && (t.chg != null ? `${t.name} ${pc(t.chg)}` : `${t.name} 값이 평소보다 ${Math.abs(t.ahead).toFixed(1)}% ${t.ahead > 0 ? "앞서 있음" : "뒤처져 있음"}`), g.sp500 != null && `S&P500 ${pc(g.sp500)}`, g.semi != null && `미국 반도체 ${pc(g.semi)}`, g.usdkrw != null && `원/달러 ${pc(g.usdkrw)}`].filter(Boolean);
      return `밤사이 ${seen.join(" · ")}. 지난 약 6년에서 이런 밤 뒤에는 이 상품이 ${f.c === "up" ? "오른" : "내린"} 때가 더 많았어요.`;
    }
    if (x.why === "weak") return "시험해 보니 이 방법이 잘 안 맞던 상품이라 방향은 말하지 않아요.";
    if (x.why === "short") return "상장한 지 얼마 안 돼서 배울 기록이 모자라요. 움직일 범위만 보여 줘요.";
    if (x.stale) return "최근 종가가 아직 안 들어와서 방향을 계산하지 못했어요.";
    if (h === "1m") return "한 달 뒤 방향은 여러 방법으로 시험해도 동전 던지기와 같았어요.";
    if (w.fresh === false) return "한국 장 뒤에 새로 끝난 미국 장이 없어서 방향을 말할 근거가 없어요.";
    return h === "1d" ? "밤사이 소식이 오를 쪽과 내릴 쪽으로 엇비슷해요." : "이 기간은 밤사이 움직임이 아주 클 때만 방향을 말해요. 지금은 그만큼 뚜렷하지 않아요.";
  }

  // 상품담기에서 받은 예측(아직 결과 전, 사이트 상품과 겹치는 시세는 빼고) — 목록 두 개에 같이 나옴
  function cartProducts(today, have) {
    const m = new Map();
    for (const r of AIVERDICT.rows() || []) {
      if (r.src !== "cart" || r.outcome != null || (r.kind === "px" && have.has(r.code))) continue;
      const due = AIVERDICT.dueOf(r); if (due < today) continue;
      const p = m.get(r.key) || m.set(r.key, { pid: `cart:${r.key}`, name: r.name || r.code, unit: r.unit || "%", cart: true, kind: r.kind, code: r.code, f: {}, past: [], after: [] }).get(r.key), o = p.f[r.horizon];
      if (o && o.day >= r.day) continue;
      p.f[r.horizon] = { ...r, range: FCR.range(r), due };
      if (r.base_value != null && (!p.baseD || String(r.base_date) >= p.baseD)) { p.baseV = Number(r.base_value); p.baseD = String(r.base_date).slice(0, 10); }
    }
    for (const p of m.values()) {
      const q = p.kind === "px" ? null : globalThis.LIVEQ?.get?.(p.code);
      if (q?.price && q._t && LIVEQ.tradeInfo) { const ti = LIVEQ.tradeInfo(q._t); if (p.baseD && ti.day > p.baseD) p.after = [{ d: ti.day, v: Number(q.price), intra: ti.intra }]; }
      p.made = Object.values(p.f).map(f => f.day).sort().pop();
      p.top = Object.values(p.f).filter(f => !f.hold).sort((a, b) => b.prob - a.prob)[0] || null;
    }
    return [...m.values()];
  }
  const KINDS = [["all", "전체"], ["main", "🤖 AI 분석 있는 것"], ["kr", "🏢 국내 주식"], ["world", "🌏 해외 주식"], ["fx", "💱 환율·금리"], ["raw", "🛢 원자재·코인"], ["re", "🏠 집값"]];
  const kindOf = p => { const t = `${p.code || ""} ${p.pid} ${p.name}`;
    return /USD|JPY|CNY|EUR|UST|KTB|JGB|TIPS|DXY|국채|국고채|달러선물|엔선물|환율|금리/.test(t) ? "fx" : /BTC|ETH|XAUT|WTI|BRENT|HENRYHUB|GOLD|금현물|금선물|은선물|구리|원유|농산물|천연가스/.test(t) ? "raw"
      : /미국|나스닥|S&P|글로벌|차이나|일본|니케이|인도|베트남|멕시코|라틴|유로|대만|테슬라|엔비디아/.test(t) ? "world" : "kr"; };

  // ── 그래프: 지난 값(선) → 기준 → 앞으로 80% 범위(부채꼴) + 예측 뒤 실제 값(점선 없이 굵은 선) ──
  function chart(p, W) {
    const fs = HZS.map(h => p.f[h]).filter(f => f?.range != null), Ht = 168, L = 6, R = 54, T = 12, B = 20;
    if (p.past.length < 2 || p.baseV == null || !fs.length) return el("p", "fu-muted", "그래프를 그릴 지난 값이 아직 모자라요.");
    const n = p.past.length - 1, maxS = Math.max(...fs.map(f => f.steps), p.after.length);
    const cone = [{ s: 0, lo: p.baseV, hi: p.baseV }, ...fs.map(f => { const [lo, hi] = FCR.rangeOf(p.baseV, f.range, p.unit); return { s: f.steps, lo, hi, due: f.due }; })];
    const all = [...p.past.map(x => x.v), ...p.after.map(x => x.v), ...cone.flatMap(c => [c.lo, c.hi])];
    let y0 = Math.min(...all), y1 = Math.max(...all); const pad = (y1 - y0 || 1) * .06; y0 -= pad; y1 += pad;
    const X = i => L + (i + n) / (n + maxS) * (W - L - R), Y = v => T + (y1 - v) / (y1 - y0) * (Ht - T - B);
    const s = svg("svg", { viewBox: `0 0 ${W} ${Ht}`, width: W, height: Ht, class: "fu-svg", role: "img", "aria-label": `${p.name} 지난 값과 앞으로 움직일 80% 범위` });
    const x0 = X(0), end = cone[cone.length - 1];
    s.append(svg("rect", { x: x0, y: T, width: X(maxS) - x0, height: Ht - T - B, class: "fu-fbg" }));
    s.append(svg("line", { x1: L, x2: X(maxS), y1: Y(p.baseV), y2: Y(p.baseV), class: "fu-base" }));
    s.append(svg("path", { class: "fu-cone", d: `M${cone.map(c => `${X(c.s)},${Y(c.hi)}`).join("L")}L${[...cone].reverse().map(c => `${X(c.s)},${Y(c.lo)}`).join("L")}Z` }));
    for (const c of cone.slice(1)) s.append(svg("line", { x1: X(c.s), x2: X(c.s), y1: Y(c.hi), y2: Y(c.lo), class: "fu-tick" }));
    s.append(svg("path", { class: "fu-line", d: `M${p.past.map((x, i) => `${X(i - n)},${Y(x.v)}`).join("L")}` }));
    if (p.after.length) {
      s.append(svg("path", { class: "fu-real", d: `M${[[0, p.baseV], ...p.after.map((x, i) => [i + 1, x.v])].map(([i, v]) => `${X(i)},${Y(v)}`).join("L")}` }));
      s.append(svg("circle", { cx: X(p.after.length), cy: Y(p.after[p.after.length - 1].v), r: 4, class: "fu-realdot" }));
    }
    s.append(svg("circle", { cx: x0, cy: Y(p.baseV), r: 4, class: "fu-dot" }));
    // 방향을 말한 기간: 화살표
    for (const h of ["1d", "3d"]) { const f = p.f[h]; if (f && !f.hold) s.append(svg("text", { x: X(f.steps), y: f.call === "up" ? T + 10 : Ht - B - 4, class: `fu-arw ${f.call}` }, f.call === "up" ? "▲" : "▼")); }
    // 글자: 오른쪽 끝 = 1달 범위 위·아래, 아래 = 날짜
    const tx = X(maxS) + 5; s.append(svg("text", { x: tx, y: Math.max(T + 8, Y(end.hi) + 4), class: "fu-t" }, val(end.hi, p.unit)), svg("text", { x: tx, y: Math.min(Ht - B, Y(end.lo) + 4), class: "fu-t" }, val(end.lo, p.unit)));
    s.append(svg("text", { x: L, y: Ht - 5, class: "fu-t" }, md(p.past[0].d)), svg("text", { x: x0, y: Ht - 5, class: "fu-t mid" }, `기준 ${md(p.baseD)}`), svg("text", { x: X(end.s), y: Ht - 5, class: "fu-t end" }, md(end.due)));
    // 올리거나 누르면 그날 값
    const pts = [...p.past.map((x, i) => ({ x: X(i - n), y: Y(x.v), t: `${mdw(x.d)} ${val(x.v, p.unit)}` })), ...p.after.map((x, i) => ({ x: X(i + 1), y: Y(x.v), t: `${mdw(x.d)} 실제 ${val(x.v, p.unit)}${x.intra ? "(장중)" : ""}` })),
      ...cone.slice(1).filter(c => c.s > p.after.length).map(c => ({ x: X(c.s), y: Y((c.lo + c.hi) / 2), t: `${mdw(c.due)} 범위 ${val(c.lo, p.unit)} ~ ${val(c.hi, p.unit)}` }))];
    const box = el("div", "fu-chart"), tip = el("div", "fu-tip"), vl = svg("line", { y1: T, y2: Ht - B, class: "fu-vl" }); tip.hidden = true; vl.style.display = "none"; s.append(vl);
    const off = () => { tip.hidden = true; vl.style.display = "none"; };
    const on = e => {
      const b = s.getBoundingClientRect(), mx = (e.clientX - b.left) * W / b.width, q = pts.reduce((a, c) => (Math.abs(c.x - mx) < Math.abs(a.x - mx) ? c : a));
      vl.setAttribute("x1", q.x); vl.setAttribute("x2", q.x); vl.style.display = ""; tip.textContent = q.t; tip.hidden = false;
      const w = tip.offsetWidth; tip.style.left = `${Math.max(0, Math.min(W - w, q.x - w / 2))}px`;
    };
    s.addEventListener("pointermove", on); s.addEventListener("pointerdown", on); s.addEventListener("pointerleave", off);
    box.append(s, tip);
    return box;
  }

  // ── 카드 ──
  const open = new Set();
  function cell(p, h, today) {
    const f = p.f[h]; if (!f) return null;
    const c = el("div", `fu-cell ${f.hold ? "hold" : f.call}`), past = f.due < today;
    const when = f.due === today ? "오늘" : f.due === kstDay(Date.now() + DAY) ? "내일" : HNAME[h];
    if (f.done) c.classList.add("done");
    c.append(el("small", null, past ? "지난 예측" : when), el("small", "fu-date", mdw(f.due)));
    c.append(f.hold ? el("b", "fu-unk", "모르겠음") : el("b", null, `${f.call === "up" ? "▲ 상승" : "▼ 하락"} ${f.prob}%`));
    const hit = f.real;
    if (hit && p.baseV != null) { const m = moveOf(p.baseV, hit.v, p.unit); const r = el("span", "fu-act"); r.append("실제 ", el("b", cls(m), moveTxt(m, p.unit)), hit.intra ? " (장중)" : ""); c.append(r); }
    else if (f.done) c.append(el("small", null, "결과 값 기다리는 중"));
    else if (f.range != null && p.baseV != null) {
      const [lo, hi] = FCR.rangeOf(p.baseV, f.range, p.unit);
      c.append(el("span", "fu-rng", val(lo, p.unit)), el("span", "fu-rng", `~ ${val(hi, p.unit)}`), el("small", null, FCR.rangeTxt(f.range, p.unit)));
    }
    return c;
  }
  function cardOf(p, today) {
    const a = el("article", `fu-card ${p.top?.call || "hold"}`); a.dataset.pid = p.pid;
    const h = el("div", "fu-ch"); h.append(el("b", "fu-nm", p.name));
    const now = p.after[p.after.length - 1], v = el("span", "fu-now");
    if (now && p.baseV != null) { const m = moveOf(p.baseV, now.v, p.unit); v.append(el("b", null, val(now.v, p.unit)), " ", el("span", cls(m), moveTxt(m, p.unit)), el("small", null, ` ${md(now.d)}${now.intra ? " 장중" : ""} · 예측 기준 ${val(p.baseV, p.unit)}`)); }
    else v.append(el("b", null, val(p.baseV, p.unit)), el("small", null, ` ${md(p.baseD)} 값에서 예측`));
    h.append(v); a.append(h);
    const slot = a.appendChild(el("div", "fu-slot")); slot._p = p;
    const g = a.appendChild(el("div", "fu-cells")); for (const x of HZS) { const c = cell(p, x, today); if (c) g.append(c); }
    const d = el("details", "fu-why"); d.open = open.has(p.pid); d.ontoggle = () => { if (d.open) open.add(p.pid); else open.delete(p.pid); };
    d.append(el("summary", null, "왜 이렇게 봤나요?"));
    for (const x of HZS) {
      const f = p.f[x]; if (!f?.reason) continue;
      const b = d.appendChild(el("div", "fu-re"));
      b.append(el("b", null, `${HNAME[x]} · ${f.hold ? "모르겠음" : `${f.call === "up" ? "상승" : "하락"} ${f.prob}%`}`), el("div", null, f.reason));
      if (!f.hold && f.proof?.hit) b.append(el("small", "fu-muted", `🧪 지난 시험: 이만큼 뚜렷했던 ${Number(f.proof.n).toLocaleString()}번 중 ${f.proof.hit}%가 맞았어요${f.proof.small ? "(시험 횟수 적음)" : ""}.`));
      if (f.flip) b.append(el("small", "fu-muted", `↩ ${f.hold ? "이러면 방향이 보여요" : "이러면 틀려요"}: ${f.flip}`));
    }
    a.append(d);
    return a;
  }
  const secH = (t, s) => { const h = el("div", "fu-h"); h.append(el("h3", null, t)); if (s) h.append(el("small", null, s)); return h; };

  // 예측 모델 설명 + 시험 성적 vs 실제 성적
  function modelBox() {
    const d = el("details", "fu-model"); d.open = open.has("_model"); d.ontoggle = () => { if (d.open) open.add("_model"); else open.delete("_model"); };
    d.append(el("summary", null, "🧪 이 예측 모델은 어떻게 정하고, 얼마나 맞나요?"));
    const ul = d.appendChild(el("ul"));
    for (const t of ["방향과 확률은 AI 의 감이 아니라 계산식이 정해요. 한국 장이 끝난 뒤 밤사이 열린 미국 시장(S&P500·반도체·미국 10년 금리)과 원/달러가 얼마나 움직였는지를 보고, 지난 약 6년의 비슷한 날에 다음 날 올랐는지 내렸는지를 매일 새로 배워요.",
      "12월 21일부터는 미국에 상장된 '거의 같은 상품'도 함께 봐요(금 ETF ↔ 미국의 금 ETF, 코스피 ↔ 뉴욕의 한국 ETF처럼 29쌍). 그래서 원유·금·은·해외 주식 상품이 많이 좋아졌어요.",
      "뚜렷하지 않으면 억지로 맞히지 않고 \"모르겠음\"이라고 해요. 3일·1주 뒤는 밤사이 움직임이 아주 클 때만 말하고, 한 달 뒤는 어떤 방법으로 시험해도 동전 던지기라 범위만 보여 줘요.",
      "집값(3개월)은 같은 단지·같은 크기끼리 견준 최근 3달 흐름으로 계산해요. 집값은 천천히 움직여서 흐름이 이어진 때가 많았어요(2024년 5월부터 280번 중 239번). 다만 대체로 오르던 때의 기록이라 분위기가 바뀌면 덜 맞아요.",
      "\"80% 범위\"는 평소 하루 움직임으로 계산한 폭이에요. 10번 중 8번은 이 안에서 끝난다는 뜻이고, 2번은 벗어나요.",
      "AI(Claude)는 계산 결과를 바꾸지 못하고 이유만 풀어 써요."]) ul.append(el("li", null, t));
    const ai = (AIVERDICT.rows() || []).filter(r => r.src === "ai"), t = el("table", "fu-tb"), tr = (tag, ...xs) => { const r = t.appendChild(el("tr")); for (const x of xs) r.append(el(tag, null, x)); };
    tr("th", "언제까지", "지난 시험(1년 반, 안 본 날로)", "실제 성적(12/17부터)", "80% 범위 안");
    for (const h of HZS) {
      const xs = ai.filter(r => r.horizon === h), g = xs.filter(r => r.outcome === 0 || r.outcome === 1), k = g.filter(r => r.outcome === 1).length, i = xs.filter(r => r.inR != null), ik = i.filter(r => r.inR).length;
      tr("td", HNAME[h], TESTED[h], g.length ? `${g.length}번 중 ${k}번 맞음 (${Math.round(k / g.length * 100)}%)` : h === "1w" || h === "1m" ? "–" : "채점 전", i.length ? `${i.length}번 중 ${ik}번` : "채점 전");
    }
    const w = el("div", "fu-tbw"); w.append(t); d.append(w);
    d.append(el("small", "fu-muted", "동전 던지기는 50%예요. 같은 날 여러 상품이 함께 움직이므로 며칠 성적으로는 판단하기 일러요. 또 종가끼리 견준 것이라 아침 시작 가격에 이미 반영된 몫이 커서, 맞음이 곧 수익은 아니에요."));
    return d;
  }
  function reBox() {
    const fs = (got.n.note?.forecasts || []).filter(f => f.pid.startsWith("re:")), z = got.zones;
    if (!fs.length && !z.length) return null;
    const s = el("section", "fu-sec"); s.append(secH("🏠 집값 (3개월 뒤)", "아파트 매매 · 확률 55% 미만은 거의 반반"));
    const g = s.appendChild(el("div", "fu-zones"));
    const chip = (nm, call, prob) => { const c = el("div", `fu-zone ${prob < 55 ? "hold" : call}`); c.append(el("span", null, nm), el("b", null, prob < 55 ? "모르겠음" : `${call === "up" ? "▲ 상승" : "▼ 하락"} ${prob}%`)); return c; };
    for (const f of fs) g.append(chip(`${f.name} 전체`, f.call, f.prob));
    for (const x of [...z].sort((a, b) => (b.call === "up" ? b.prob : -b.prob) - (a.call === "up" ? a.prob : -a.prob))) g.append(chip(ZONE[x.zone] || x.zone, x.call, x.prob));
    if (fs.length && z.length) s.append(el("small", "fu-muted", "'전체'(매일)와 권역(매주 월요일)은 따로 계산한 예측이라 서로 어긋날 수 있어요."));
    const a = el("a", "fu-link", "이유와 지역 자료 보기 (부동산 [영향·예측] 탭) ›"); a.href = "real-estate.html?go=r-forecast"; s.append(a);
    return s;
  }
  function cartBox(today) {
    const m = new Map();                                                        // 상품·기간마다 가장 최근 예측(결과 전인 것만)
    for (const r of AIVERDICT.rows() || []) if (r.src === "cart" && r.outcome == null && AIVERDICT.dueOf(r) >= today) {
      const x = m.get(r.key) || m.set(r.key, { name: r.name || r.code, f: {} }).get(r.key), p = x.f[r.horizon];
      if (!p || r.day > p.day) x.f[r.horizon] = r;
    }
    if (!m.size) return null;
    const s = el("section", "fu-sec"); s.append(secH("🛒 상품담기에서 받은 예측", "아직 결과가 안 나온 것만"));
    for (const x of m.values()) {
      const r = s.appendChild(el("div", "fu-crow")); r.append(el("b", null, x.name));
      for (const h of HZS) { const f = x.f[h]; if (f) r.append(el("span", `fu-pill ${f.hold ? "hold" : f.call}`, `${md(AIVERDICT.dueOf(f))} ${f.hold ? `모르겠음 ${FCR.rangeTxt(FCR.range(f), f.unit) || ""}` : `${f.call === "up" ? "▲" : "▼"} ${f.prob}%`}`)); }
    }
    return s;
  }
  function calBox() {
    if (!globalThis.RF?.eventsOn) return null;
    const s = el("section", "fu-sec"); s.append(secH("🗓 다가오는 큰 일정 (2주)", "이런 날은 범위를 벗어나기 쉬워요")); const ul = s.appendChild(el("ul", "fu-cal"));
    for (let i = 0; i < 14; i++) { const d = kstDay(Date.now() + i * DAY); for (const e of RF.eventsOn(d)) { const li = ul.appendChild(el("li")), a = el("a", null, EVENT[e.n] || e.n); a.href = e.url; a.target = "_blank"; a.rel = "noopener noreferrer"; li.append(el("b", null, mdw(d)), a); } }
    if (!ul.children.length) ul.replaceWith(el("p", "fu-muted", "2주 안에 예정된 큰 일정이 없어요."));
    s.append(el("small", "fu-muted", "날짜는 발표 기관의 현지 날짜예요(미국 발표는 한국 시각으로 다음 날 새벽)."));
    if (Date.now() > Date.parse(`${RF.CAL_LAST}T00:00:00Z`) - 31 * DAY) s.append(el("p", "fu-muted", "⚠ 일정표를 새해 것으로 고칠 때예요."));
    return s;
  }

  // ── 📋 상품 목록 · ⏱ 기간별 목록 ──
  const VIEWS = [["list", "📋 상품 목록", "무엇이 어떻게 될까"], ["time", "⏱ 기간별 목록", "3일·1주일·한 달 뒤"], ["chart", "📈 그래프", "상품마다 자세히"]];
  const TIMES = [["1d", "다음 거래일"], ["3d", "3일 뒤"], ["1w", "1주일 뒤"], ["1m", "한 달 뒤"]];
  let mode = store.get("fuView", "list"), hz = store.get("fuHz", "3d"), kind = "all";
  if (!VIEWS.some(v => v[0] === mode)) mode = "list"; if (!HZS.includes(hz)) hz = "3d";
  const dirTxt = f => `${f.call === "up" ? "▲ 상승" : "▼ 하락"} ${f.prob}%`;
  const noteOf = p => { const n = got.n.notes, th = [...(got.n.themeEtf || [])].find(([, x]) => x === p.pid)?.[0]; return (n.get(p.pid) || (th && n.get(`theme:${th}`)))?.text || null; };
  const nowOf = p => { const x = p.after[p.after.length - 1]; return x ? { v: x.v, d: x.d, intra: x.intra, m: p.baseV != null ? moveOf(p.baseV, x.v, p.unit) : null } : { v: p.baseV, d: p.baseD, m: null }; };
  const leanTxt = x => (x.lean >= 57 ? "오른 적이 더 많았음" : x.lean <= 43 ? "내린 적이 더 많았음" : "거의 반반");
  const pastTxt = (x, unit) => `${x.when ? `지난 ${Math.round(x.years)}년, 지금처럼 ${x.when}` : `지난 ${Math.round(x.years)}년`} ${x.n}번 중 ${x.up}번 올랐어요${x.med != null ? ` (보통 ${x.med > 0 ? "+" : x.med < 0 ? "−" : ""}${Math.abs(x.med)}%)` : ""}${x.via ? ` · ${x.via} 기록` : ""}`;
  function nowEl(p) {
    const x = nowOf(p), s = el("span", "fl-now"); if (x.v == null) return s;
    s.append(el("b", null, val(x.v, p.unit))); if (x.m != null) s.append(" ", el("span", cls(x.m), moveTxt(x.m, p.unit)));
    s.append(el("small", null, ` ${md(x.d)}${x.intra ? " 장중" : ""}`)); return s;
  }
  const picked = new Set();                                 // 그래프로 보려고 고른 ETF(값을 그때 받음)
  async function wideChart(pid) {
    const code = pid.slice(4);
    if (pid.startsWith("etf:")) { const r = await db.from("etf_daily").select("d,close").eq("code", code).gte("d", kstDay(Date.now() - 95 * DAY)).order("d").limit(100); if (r.data?.length) got.etf.set(code, r.data.map(x => ({ d: String(x.d).slice(0, 10), v: Number(x.close) }))); }
    picked.add(pid); goChart(pid);
  }
  const chartBtn = p => (p.wide && !picked.has(p.pid) ? btn("fl-go", "📈 그래프로 보기", () => wideChart(p.pid)) : p.cart ? el("small", "fu-muted", `🛒 상품담기에서 ${mdw(p.made)}에 분석한 것`) : btn("fl-go", "📈 그래프로 보기", () => goChart(p.pid)));
  function goChart(pid) {
    mode = "chart"; store.set("fuView", mode); draw();
    const c = [...host.querySelectorAll(".fu-card")].find(x => x.dataset.pid === pid); if (!c) return;
    c.scrollIntoView({ block: "center" }); c.classList.add("flash"); setTimeout(() => c.classList.remove("flash"), 1800);
  }
  // 한 문장으로: 가장 뚜렷한 방향 + 가장 먼 기간의 범위 + 비슷한 때 기록
  function verdict(p) {
    const s = el("span", "fl-say"), far = [...HZS].reverse().map(h => p.f[h]).find(f => f && !f.done && f.range != null);
    if (p.top) s.append(el("b", p.top.call, `${mdw(p.top.due)}까지 ${p.top.call === "up" ? "오르는" : "내리는"} 쪽`), ` (확률 ${p.top.prob}%). `); else s.append(el("b", "fu-unk", "방향은 아직 모르겠어요"), ". ");
    if (far && p.baseV != null) { const [lo, hi] = FCR.rangeOf(p.baseV, far.range, p.unit); s.append(`${mdw(far.due)}엔 ${val(lo, p.unit)}~${val(hi, p.unit)} 사이로 봐요.`); }
    const x = p.f["1m"]?.past; if (x && (x.lean >= 57 || x.lean <= 43)) s.append(el("span", "fu-muted", ` 📊 비슷한 때 한 달 뒤엔 ${leanTxt(x)}(${x.n}번 중 ${x.up}번 상승).`));
    return s;
  }
  function mini(p, h) {
    const f = p.f[h], c = el("span", `fl-c ${!f ? "none" : f.hold ? "hold" : f.call}${f?.done ? " done" : ""}`); if (!f) { c.append("–"); return c; }
    c.append(el("small", "fl-ch", HNAME[h]), el("b", null, f.hold ? "모름" : `${f.call === "up" ? "▲" : "▼"}${f.prob}%`));
    if (f.done && f.real) { const m = moveOf(p.baseV, f.real.v, p.unit); c.append(el("small", cls(m), `실제 ${moveTxt(m, p.unit)}`)); }
    else c.append(el("small", null, f.done ? "결과 대기" : FCR.rangeTxt(f.range, p.unit) || ""));
    return c;
  }
  // 종류 단추 + 이름 찾기(상품 목록·기간별 목록이 같이 씀)
  let find = "";
  const flat = t => String(t).toLowerCase().replace(/\s/g, "");
  const inKind = p => (kind === "all" || (kind === "main" ? !p.wide && !p.cart : kindOf(p) === kind)) && (!find || flat(p.name).includes(flat(find)));
  function findBox() {
    const i = el("input", "fl-find"); i.type = "search"; i.placeholder = "🔎 상품 이름 찾기 (예: 반도체, 금, 일본)"; i.value = find; i.setAttribute("aria-label", "상품 이름 찾기");
    let t; const go = () => { if (i.value.trim() === find) return; find = i.value.trim(); draw(); const n = host.querySelector(".fl-find"); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } };
    i.oninput = e => { clearTimeout(t); if (!e.isComposing) t = setTimeout(go, 350); }; i.addEventListener("compositionend", () => { clearTimeout(t); t = setTimeout(go, 350); }); i.onchange = go;
    return i;
  }
  // 긴 목록은 앞 n개만 보이고 나머지는 접음
  function fold(key, title, n, xs, make) {
    const first = xs.slice(0, n), rest = xs.slice(n), r = [];
    if (first.length) r.push(make(first));
    if (rest.length) { const d = el("details", "fl-fold"); d.open = !!find || open.has(key); d.append(el("summary", null, n ? `${title} 중 ${rest.length}개 더 보기` : title)); const fill = () => { if (d.open && d.children.length === 1) d.append(make(rest)); }; fill(); d.ontoggle = () => { if (d.open) open.add(key); else open.delete(key); fill(); }; r.push(d); }
    return r;
  }
  function listRow(p) {
    const d = el("details", `fl-row ${p.top?.call || "hold"}`), s = el("summary"), k = `l|${p.pid}`; d.open = open.has(k); d.ontoggle = () => { if (d.open) open.add(k); else open.delete(k); };
    const nm = el("span", "fl-nm"); nm.append(el("b", null, `${p.cart ? "🛒 " : ""}${p.name}`), nowEl(p));
    s.append(nm, ...HZS.map(h => mini(p, h)), verdict(p)); d.append(s);
    const b = el("div", "fl-body"), nt = noteOf(p); if (nt) b.append(el("p", null, `🤖 ${nt}`));
    for (const h of HZS) { const f = p.f[h]; if (!f?.reason) continue; const r = b.appendChild(el("div", "fu-re")); r.append(el("b", null, `${HNAME[h]} · ${f.hold ? "모르겠음" : dirTxt(f)}`), el("div", null, f.reason)); if (f.past) r.append(el("small", "fu-muted", `📊 ${pastTxt(f.past, p.unit)}.`)); }
    if (p.wide) b.append(el("small", "fu-muted", "🧮 이 상품은 계산식만으로 본 거예요(AI 글 없음)."));
    b.append(chartBtn(p)); d.append(b); return d;
  }
  function listView(ps) {
    const out = [], bar = el("div", "fl-kinds");
    for (const [k, t] of KINDS) { const b = btn(k === kind ? "on" : "", t, () => { kind = k; draw(); }); b.setAttribute("aria-pressed", String(k === kind)); bar.append(b); }
    out.push(bar); if (kind !== "re") out.push(findBox());
    const xs = kind === "re" ? [] : ps.filter(inKind), dir = xs.filter(p => p.top), fin = xs.filter(p => !p.top && Object.values(p.f).some(f => f.done && !f.hold)), unk = xs.filter(p => !p.top && !fin.includes(p));
    const hdRow = () => { const hd = el("div", "fl-hd"); hd.append(el("span", null, "상품 (누르면 이유)"), ...HZS.map(h => el("span", null, HNAME[h]))); return hd; };
    const boxOf = xs => { const box = el("div", "fl-list"); box.append(hdRow()); for (const p of xs) box.append(listRow(p)); return box; };
    if (dir.length) out.push(boxOf(dir));
    if (fin.length) out.push(...fold("listFin", `✅ 예측한 결과가 나온 상품 ${fin.length}개`, 0, fin, boxOf));
    if (unk.length) out.push(...fold("listUnk", `🤷 지금은 방향을 모르겠는 상품 ${unk.length}개`, dir.length || fin.length ? 0 : 15, unk, boxOf));
    if (!xs.length && kind !== "re") out.push(el("p", "fu-muted", find ? `'${find}' 이름이 들어간 상품이 없어요.` : "이 종류의 상품이 없어요."));
    if (kind === "all" || kind === "re") { const r = reBox(); if (r) out.push(r); }
    out.push(el("p", "fu-legend", "▲▼ 와 % = 그 방향으로 끝날 확률. '모름' = 방향을 말할 근거가 약함. ± = 10번 중 8번은 그 안에서 움직인다는 폭이에요."));
    return out;
  }
  function timeView(ps) {
    const out = [], seg = el("div", "fl-times"); seg.setAttribute("role", "tablist");
    if (kind === "re") kind = "all";
    const xs = ps.filter(p => p.f[hz] && inKind(p)), dueMost = h => { const c = new Map(); for (const p of ps) { const d = p.f[h]?.due; if (d) c.set(d, (c.get(d) || 0) + 1); } return [...c].sort((a, b) => b[1] - a[1])[0]?.[0]; };
    for (const [h, t] of TIMES) { const d = dueMost(h), b = btn(h === hz ? "on" : "", null, () => { hz = h; store.set("fuHz", h); draw(); }); b.setAttribute("role", "tab"); b.setAttribute("aria-selected", String(h === hz)); b.append(el("b", null, t), el("small", null, d ? `${mdw(d)}쯤` : "")); seg.append(b); }
    out.push(seg);
    const bar = el("div", "fl-kinds"); for (const [k, t] of KINDS) if (k !== "re") { const b = btn(k === kind ? "on" : "", t, () => { kind = k; draw(); }); b.setAttribute("aria-pressed", String(k === kind)); bar.append(b); }
    out.push(bar, findBox());
    const today = kstDay(Date.now()), end = dueMost(hz) || today, ev = [];
    if (globalThis.RF?.eventsOn) for (let i = 0; i < 40; i++) { const d = kstDay(Date.now() + i * DAY); if (d > end) break; for (const e of RF.eventsOn(d)) if (e.n !== "EIA" || hz !== "1m") ev.push(`${md(d)} ${EVENT[e.n] || e.n}`); }
    const live = xs.filter(p => !p.f[hz].done), dir = live.filter(p => !p.f[hz].hold).sort((a, b) => b.f[hz].prob - a.f[hz].prob), unk = live.filter(p => p.f[hz].hold).sort((a, b) => Math.abs((b.f[hz].past?.lean ?? 50) - 50) - Math.abs((a.f[hz].past?.lean ?? 50) - 50)), fin = xs.filter(p => p.f[hz].done);
    const sum = el("div", "fl-sum"), up = dir.filter(p => p.f[hz].call === "up").length;
    sum.append(el("b", null, dir.length ? `방향이 보이는 상품 ${dir.length}개 (상승 ${up} · 하락 ${dir.length - up}), 모르겠음 ${unk.length}개` : live.length ? `방향을 말할 수 있는 상품이 없어요 (${unk.length}개 모두 모르겠음)` : "이 기간의 결과가 이미 나왔어요"));
    if (hz === "1w" || hz === "1m") sum.append(el("small", "fu-muted", `${hz === "1w" ? "1주일 뒤 방향은 해외·원자재 상품이 밤사이 아주 크게 움직인 날만 말해요(그런 날만 시험에서 맞았어요). 나머지는" : "한 달 뒤 방향은 여러 방법으로 시험해도 동전 던지기와 같아서 억지로 말하지 않아요. 대신"} 움직일 범위, AI 가 본 올리는 쪽·내리는 쪽 이유, 비슷했던 때의 기록을 보여 줘요.`));
    if (ev.length) sum.append(el("small", null, `🗓 그 사이 큰 일정: ${ev.join(" · ")}`));
    out.push(sum);
    for (const [g, t, sub] of [[dir, "🎯 방향이 보이는 상품", "확률이 높은 순"], [unk, "🤷 방향은 모르겠음", "비슷한 때 한쪽으로 더 기운 기록이 있는 순"], [fin, "✅ 결과가 나온 것", "오늘 장이 끝났어요"]]) {
      if (!g.length) continue;
      out.push(secH(t, sub), ...fold(`t${t}`, "이 묶음", g === dir ? 30 : 6, g, xs => { const box = el("div", "fl-tl"); for (const p of xs) box.append(timeRow(p)); return box; }));
    }
    out.push(el("p", "fu-legend", "집값은 3개월 단위로만 예측해서 [상품 목록]의 🏠 집값에 있어요."));
    return out;
  }
  function timeRow(p) {
    const f = p.f[hz], a = el("article", `fl-t ${f.hold ? "hold" : f.call}`), h = el("div", "fu-ch"), x = nowOf(p);
    const nm = el("span", "fl-nm"); nm.append(el("b", null, `${p.cart ? "🛒 " : ""}${p.name}`), nowEl(p));
    h.append(nm, el("span", `fl-badge ${f.hold ? "hold" : f.call}`, f.hold ? "🤷 모르겠음" : dirTxt(f))); a.append(h);
    if (f.done && f.real) { const m = moveOf(p.baseV, f.real.v, p.unit), r = el("p", "fl-r"); r.append(`${mdw(f.due)} 결과: `, el("b", cls(m), moveTxt(m, p.unit)), ` (${val(p.baseV, p.unit)} → ${val(f.real.v, p.unit)})`); a.append(r); }
    else if (f.done) a.append(el("p", "fl-r", `${mdw(f.due)} 결과 값을 기다리는 중이에요.`));
    else if (f.range != null && p.baseV != null) {
      const [lo, hi] = FCR.rangeOf(p.baseV, f.range, p.unit), w = el("div", "fl-range"), at = v => `${Math.max(0, Math.min(100, (v - lo) / (hi - lo) * 100))}%`;
      const b = el("div", "fl-bar"), i = el("i", "base"); i.style.left = at(p.baseV); b.append(i); if (p.after.length) { const n = el("i", "now"); n.style.left = at(x.v); n.title = "지금 값"; b.append(n); }
      w.append(el("span", null, val(lo, p.unit)), b, el("span", null, val(hi, p.unit))); a.append(w, el("small", "fu-muted", `${mdw(f.due)}에 10번 중 8번은 이 사이 (${FCR.rangeTxt(f.range, p.unit)})`));
    }
    if (f.reason) { const r = el("div", "fl-ai"); r.append(el("b", null, p.wide ? "🧮 계산 근거" : "🤖 AI 분석"), el("p", null, f.reason)); if (f.flip) r.append(el("p", "fu-muted", `${f.hold ? "👀 이걸 보세요" : "↩ 이러면 틀려요"}: ${f.flip}`)); a.append(r); }
    if (f.past) { const r = el("p", "fl-past"); r.append("📊 ", el("b", null, leanTxt(f.past)), ` — ${pastTxt(f.past, p.unit)}`); a.append(r); }
    if (!f.hold && f.proof?.hit) a.append(el("small", "fu-muted", `🧪 지난 시험: 이만큼 뚜렷했던 ${Number(f.proof.n).toLocaleString()}번 중 ${f.proof.hit}%가 맞았어요${f.proof.small ? "(시험 횟수 적음)" : ""}.`));
    a.append(chartBtn(p));
    return a;
  }

  // ── 그리기 ──
  let host = null, lastW = 0;
  function drawCharts() {
    for (const s of host.querySelectorAll(".fu-slot")) s.replaceChildren(chart(s._p, Math.max(240, Math.floor(s.clientWidth) || 320)));
    lastW = host.clientWidth;
  }
  function draw() {
    if (bad && !got) return host.replaceChildren(el("p", "av-err", `불러오지 못했어요: ${bad.message || bad}`));
    if (!got) return host.replaceChildren(el("p", "fu-muted", "불러오는 중…"));
    if (got.empty) return host.replaceChildren(el("p", "fu-muted", "아직 예측이 없어요. 매일 아침 7시 반쯤 만들어져요."));
    const n = got.n, N = n.note || {}, today = kstDay(Date.now()), ps = products(), ws = wideProducts(new Set(ps.map(p => p.pid))), parts = [];
    const head = el("div", "fu-head");
    head.append(el("div", "av-title", "🔮 앞으로 어떻게 될까?"));
    if (N.headline) head.append(el("p", "fu-headline", N.headline));
    head.append(el("small", "fu-muted", `${mdw(n.day)} 아침 7시 반에 만든 예측이에요. 매일 아침 새로 만들어요.${got.wide ? ` ETF 전체·지수(${got.wide.items.length}개)는 ${mdw(got.wide.day)} 아침 계산이에요(화~토 아침).` : ""}`));
    const next = ps.filter(p => p.f["1d"] && !p.coin), done = next.filter(p => p.f["1d"].done).length;
    if (n.day < today) head.append(el("p", "fu-note", "⚠ 오늘 아침 예측이 아직 없어서 지난 예측을 보여 줘요."));
    else if (next.length && done >= next.length / 2) head.append(el("p", "fu-note", "⏰ 오늘 장 예측은 끝났어요(결과는 '실제'로 적혀 있어요). 다음 거래일 방향은 밤사이 미국 시장을 본 뒤, 다음 아침 7시 반에 나와요."));
    parts.push(head);
    const nav = el("div", "fl-nav"); nav.setAttribute("role", "tablist");
    for (const [v, t1, t2] of VIEWS) { const b = btn(v === mode ? "on" : "", null, () => setView(v)); b.dataset.fu = v; b.setAttribute("role", "tab"); b.setAttribute("aria-selected", String(v === mode)); b.append(el("b", null, t1), el("small", null, t2)); nav.append(b); }
    parts.push(nav);
    if (mode !== "chart") {
      const all = [...ps, ...ws, ...cartProducts(today, new Set([...ps, ...ws].map(p => p.pid)))].sort((a, b) => (b.top?.prob || 0) - (a.top?.prob || 0));
      parts.push(...(mode === "list" ? listView(all) : timeView(all)), modelBox());
    } else chartView(parts, [...ps, ...ws.filter(p => picked.has(p.pid))], today);
    if (N.watch?.length) { const s = el("section", "fu-sec"), ul = el("ul", "fu-watch"); for (const w of N.watch) ul.append(el("li", null, w)); s.append(secH("👀 지켜볼 것"), ul); parts.push(s); }
    parts.push(el("small", "fu-muted", `${N.caveat ? `${N.caveat} ` : ""}확률 70% = 비슷한 날 100번 중 70번꼴로 그쪽으로 끝났다는 뜻이에요(70% 오른다는 뜻이 아니에요). 틀릴 수 있고, 사라·팔라는 뜻이 아니에요.`));
    host.replaceChildren(...parts);
    drawCharts();
  }
  function chartView(parts, ps, today) {
    const sure = ps.filter(p => p.top), chips = el("div", "fu-chips");
    for (const p of sure) chips.append(btn(p.top.call, `${p.top.call === "up" ? "▲" : "▼"} ${p.name} ${p.top.prob}% · ${md(p.top.due)}`, () => goChart(p.pid)));
    if (sure.length) parts.push(el("b", "fu-sub", `🎯 앞으로 방향이 보이는 상품 ${sure.length}개`), chips);
    parts.push(modelBox(), el("p", "fu-legend", "그래프 읽는 법 — 왼쪽 선은 지난 값, 보라색 부채꼴은 앞으로 10번 중 8번은 그 안에서 움직일 범위, 초록 선은 예측한 뒤 실제 값이에요."));
    for (const [xs, t, sub] of [[sure, "🎯 앞으로 방향이 보이는 상품", "확률이 높은 순"], [ps.filter(p => !p.top), "🤷 지금은 방향을 모르겠음 — 움직일 범위만", "뚜렷한 근거가 없으면 억지로 맞히지 않아요"]]) {
      if (!xs.length) continue;
      const g = el("div", "fu-grid"); for (const p of xs) g.append(cardOf(p, today)); parts.push(secH(t, sub), g);
    }
    for (const b of [reBox(), cartBox(today), calBox()]) if (b) parts.push(b);
  }
  function setView(v, h) {
    if (VIEWS.some(x => x[0] === v)) { mode = v; store.set("fuView", v); }
    if (HZS.includes(h)) { hz = h; store.set("fuHz", h); }
    if (host && got && !host.hidden) draw();
  }
  async function load(box, force) {
    host = box;
    if (!got) draw();
    await fetchAll(force);
    if (!host.hidden) draw();
  }
  let tm = 0;
  new ResizeObserver(() => { clearTimeout(tm); tm = setTimeout(() => { if (host && !host.hidden && host.clientWidth && Math.abs(host.clientWidth - lastW) > 4 && host.querySelector(".fu-slot")) drawCharts(); }, 150); }).observe(document.getElementById("aiFuture") || document.body);
  globalThis.AIFUTURE = { load, setView, view: () => mode };

  const css = document.createElement("style");
  css.textContent = `
#aiFuture { display: grid; gap: 12px; min-width: 0; --fu-cone: #8b5cf6; --fu-real: #22c55e; }
#aiFuture, #aiFuture * { word-break: keep-all; overflow-wrap: anywhere; } #aiFuture > * { min-width: 0; }
#aiFuture .up { color: var(--up); } #aiFuture .down { color: var(--down); }
.fu-muted { color: var(--muted); margin: 0; font-size: 12.5px; line-height: 1.6; }
.fu-head { display: grid; gap: 8px; padding: 14px; border-radius: 14px; border: 1px solid rgba(139, 92, 246, .45); background: linear-gradient(135deg, rgba(99, 102, 241, .14), rgba(13, 148, 136, .07)), var(--panel); }
.fu-headline { margin: 0; font-size: 14.5px; line-height: 1.6; font-weight: 600; } .fu-sub { font-size: 13.5px; }
.fu-note { margin: 0; padding: 8px 10px; border-radius: 9px; font-size: 13px; background: rgba(245, 158, 11, .12); border: 1px solid rgba(245, 158, 11, .4); }
.fu-chips { display: flex; flex-wrap: wrap; gap: 6px; } .fu-chips button { padding: 5px 11px; border-radius: 999px; border: 1px solid currentColor; background: transparent; font-size: 13px; font-weight: 700; cursor: pointer; }
.fu-legend { margin: 0 2px; font-size: 12.5px; line-height: 1.6; color: var(--muted); }
.fu-model { padding: 10px 14px; border-radius: 12px; border: 1px solid var(--line); background: var(--panel); font-size: 13px; line-height: 1.6; } .fu-model > summary { cursor: pointer; font-weight: 700; font-size: 13.5px; }
.fu-model ul { margin: 8px 0; padding-left: 18px; display: grid; gap: 5px; }
.fu-tbw { overflow-x: auto; } .fu-tb { width: 100%; border-collapse: collapse; margin: 4px 0 8px; font-size: 12.5px; } .fu-tb th, .fu-tb td { padding: 6px 8px; border-bottom: 1px solid var(--line); text-align: left; } .fu-tb th { color: var(--muted); font-weight: 600; }
.fu-h { display: flex; flex-wrap: wrap; align-items: baseline; gap: 2px 10px; margin-top: 4px; } #aiFuture .fu-h h3 { margin: 0; font-size: 17px; font-weight: 800; color: var(--text); } .fu-h small { color: var(--muted); font-size: 12px; }
.fu-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(330px, 100%), 1fr)); gap: 10px; align-items: start; }
.fu-card { display: grid; gap: 8px; min-width: 0; padding: 12px; border-radius: 13px; border: 1px solid var(--line); border-top: 3px solid #94a3b8; background: var(--panel); color: var(--text); transition: box-shadow .3s; }
#aiFuture .fu-card { color: var(--text); } .fu-card.up { border-top-color: var(--up); } .fu-card.down { border-top-color: var(--down); } .fu-card.flash { box-shadow: 0 0 0 3px #facc15; }
.fu-ch { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: baseline; gap: 2px 10px; } .fu-nm { font-size: 15.5px; font-weight: 800; }
.fu-now { font-size: 13px; font-variant-numeric: tabular-nums; } .fu-now b { font-size: 15px; } .fu-now small { color: var(--muted); font-size: 11.5px; }
.fu-slot { min-width: 0; min-height: 168px; } .fu-chart { position: relative; } .fu-svg { display: block; max-width: 100%; touch-action: pan-y; }
.fu-fbg { fill: rgba(127, 127, 127, .05); } .fu-base { stroke: var(--muted); stroke-width: 1; stroke-dasharray: 3 4; opacity: .55; }
.fu-cone { fill: var(--fu-cone); fill-opacity: .2; stroke: var(--fu-cone); stroke-opacity: .55; stroke-width: 1; } .fu-tick { stroke: var(--fu-cone); stroke-opacity: .35; }
.fu-line { fill: none; stroke: var(--text); stroke-opacity: .8; stroke-width: 2; stroke-linejoin: round; } .fu-real { fill: none; stroke: var(--fu-real); stroke-width: 2.5; stroke-linejoin: round; }
.fu-dot { fill: var(--text); stroke: var(--panel); stroke-width: 2; } .fu-realdot { fill: var(--fu-real); stroke: var(--panel); stroke-width: 2; }
.fu-t { fill: var(--muted); font-size: 11px; font-variant-numeric: tabular-nums; } .fu-t.mid { text-anchor: middle; } .fu-t.end { text-anchor: end; }
.fu-arw { font-size: 11px; text-anchor: middle; } #aiFuture .fu-arw.up { fill: var(--up); } #aiFuture .fu-arw.down { fill: var(--down); } .fu-vl { stroke: var(--muted); stroke-width: 1; pointer-events: none; }
.fu-tip { position: absolute; top: 0; padding: 2px 8px; border-radius: 7px; background: var(--text); color: var(--panel); font-size: 12px; font-weight: 700; white-space: nowrap; pointer-events: none; } .fu-tip[hidden] { display: none; }
.fu-cells { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 5px; }
.fu-cell { display: grid; align-content: start; gap: 1px; padding: 7px 4px; border-radius: 9px; text-align: center; background: rgba(127, 127, 127, .07); font-size: 12px; font-variant-numeric: tabular-nums; }
#aiFuture .fu-cell { color: var(--text); } .fu-cell > small { color: var(--muted); font-size: 11px; } .fu-cell > b { font-size: 13px; margin: 2px 0; } .fu-cell > .fu-unk { color: var(--muted); font-weight: 600; font-size: 12.5px; } .fu-rng { font-size: 11.5px; white-space: nowrap; } .fu-cell.done { opacity: .75; }
.fu-cell.up { background: color-mix(in srgb, var(--up) 15%, transparent); } .fu-cell.down { background: color-mix(in srgb, var(--down) 15%, transparent); } .fu-cell.up > b { color: var(--up); } .fu-cell.down > b { color: var(--down); }
.fu-why > summary { cursor: pointer; font-size: 12.5px; color: var(--accent); font-weight: 700; } .fu-re { display: grid; gap: 2px; padding: 8px 0; border-bottom: 1px solid var(--line); font-size: 13px; line-height: 1.6; } .fu-re:last-child { border-bottom: 0; }
.fu-sec { display: grid; gap: 8px; padding: 12px 14px; border-radius: 13px; border: 1px solid var(--line); background: var(--panel); }
.fu-zones { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(200px, 100%), 1fr)); gap: 6px; } .fu-zone { display: flex; justify-content: space-between; gap: 8px; padding: 7px 10px; border-radius: 9px; background: rgba(127, 127, 127, .07); font-size: 13px; }
#aiFuture .fu-zone { color: var(--text); } .fu-zone.up b { color: var(--up); } .fu-zone.down b { color: var(--down); } .fu-zone.hold b { color: var(--muted); font-weight: 600; }
.fu-link { font-size: 13px; color: var(--accent); }
.fu-crow { display: flex; flex-wrap: wrap; align-items: center; gap: 5px; font-size: 13px; } .fu-crow > b { flex: 1 1 120px; } .fu-pill { padding: 2px 9px; border-radius: 999px; border: 1px solid currentColor; font-size: 12px; font-weight: 700; } .fu-pill.hold { color: var(--muted); font-weight: 500; }
.fu-cal, .fu-watch { margin: 0; font-size: 13px; line-height: 1.6; } .fu-cal { list-style: none; padding: 0; } .fu-cal li { display: flex; gap: 10px; padding: 4px 0; } .fu-cal b { flex: 0 0 72px; font-variant-numeric: tabular-nums; } .fu-cal a { color: var(--text); } .fu-watch { padding-left: 18px; }
.fl-nav, .fl-times { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 6px; } .fl-times { grid-template-columns: repeat(4, minmax(0, 1fr)); }
.fl-nav button, .fl-times button { display: grid; gap: 1px; padding: 8px 4px; border-radius: 11px; border: 1px solid var(--line); background: var(--panel); color: var(--text); cursor: pointer; text-align: center; }
.fl-nav b, .fl-times b { font-size: 14px; } .fl-nav small, .fl-times small { font-size: 11px; color: var(--muted); }
.fl-nav button.on { border-color: #8b5cf6; background: rgba(139, 92, 246, .2); } .fl-times button.on { background: linear-gradient(135deg, #6366f1, #8b5cf6); border-color: transparent; color: #fff; } .fl-times button.on small { color: rgba(255, 255, 255, .85); }
.fl-find { width: 100%; box-sizing: border-box; padding: 8px 12px; border-radius: 10px; border: 1px solid var(--line); background: transparent; color: var(--text); font-size: 14px; }
.fl-fold > summary { cursor: pointer; padding: 10px 12px; border: 1px dashed var(--line); border-radius: 10px; font-size: 13.5px; font-weight: 700; color: var(--muted); } .fl-fold[open] > summary { margin-bottom: 8px; }
.fl-kinds { display: flex; flex-wrap: wrap; gap: 6px; } .fl-kinds button { padding: 5px 12px; border-radius: 999px; border: 1px solid var(--line); background: transparent; color: var(--text); font-size: 13px; cursor: pointer; } .fl-kinds button.on { border-color: #8b5cf6; background: rgba(139, 92, 246, .2); font-weight: 700; }
.fl-list { display: grid; gap: 6px; } .fl-hd, .fl-row > summary { display: grid; grid-template-columns: minmax(150px, 1.7fr) repeat(4, minmax(66px, 1fr)); gap: 4px 6px; align-items: center; } .fl-hd { padding: 0 12px 0 16px; font-size: 12px; color: var(--muted); } .fl-hd span:not(:first-child) { text-align: center; }
.fl-row, .fl-t { border: 1px solid var(--line); border-left: 4px solid #94a3b8; border-radius: 11px; background: var(--panel); } #aiFuture :is(.fl-row, .fl-t) { color: var(--text); }
:is(.fl-row, .fl-t).up { border-left-color: var(--up); } :is(.fl-row, .fl-t).down { border-left-color: var(--down); }
.fl-row > summary { padding: 9px 12px; cursor: pointer; list-style: none; } .fl-row > summary::-webkit-details-marker { display: none; } .fl-row > summary:hover { background: rgba(127, 127, 127, .06); }
.fl-nm { display: grid; gap: 1px; min-width: 0; } .fl-nm > b { font-size: 14.5px; } .fl-now { font-size: 12.5px; font-variant-numeric: tabular-nums; } .fl-now small { color: var(--muted); }
.fl-c { display: grid; gap: 0; padding: 4px 2px; border-radius: 8px; text-align: center; font-size: 12px; background: rgba(127, 127, 127, .07); font-variant-numeric: tabular-nums; } #aiFuture .fl-c { color: var(--text); } .fl-c > b { font-size: 13.5px; } .fl-c > small { font-size: 11px; color: var(--muted); } .fl-ch { display: none; }
.fl-c.hold > b { color: var(--muted); font-weight: 600; } .fl-c.up { background: color-mix(in srgb, var(--up) 15%, transparent); } .fl-c.down { background: color-mix(in srgb, var(--down) 15%, transparent); } .fl-c.up > b { color: var(--up); } .fl-c.down > b { color: var(--down); } .fl-c.done { opacity: .7; }
.fl-say { grid-column: 1 / -1; font-size: 13px; line-height: 1.55; } .fl-say .fu-unk { color: var(--muted); }
.fl-body { display: grid; gap: 6px; padding: 4px 14px 12px; border-top: 1px solid var(--line); } .fl-body > p { margin: 8px 0 0; font-size: 13.5px; line-height: 1.6; }
.fl-go { justify-self: start; padding: 5px 12px; border-radius: 9px; border: 1px solid var(--line); background: transparent; color: var(--accent); font-size: 12.5px; font-weight: 700; cursor: pointer; }
.fl-sum { display: grid; gap: 5px; padding: 11px 13px; border-radius: 12px; border: 1px solid var(--line); background: var(--panel); font-size: 14px; } .fl-sum small { font-size: 12.5px; line-height: 1.6; }
.fl-tl { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(330px, 100%), 1fr)); gap: 9px; align-items: start; } .fl-t { display: grid; gap: 7px; padding: 11px 13px; min-width: 0; } .fl-t p { margin: 0; font-size: 13px; line-height: 1.6; } .fl-t .fu-ch { align-items: center; flex-wrap: nowrap; }
.fl-badge { flex: none; padding: 4px 11px; border-radius: 999px; font-size: 13.5px; font-weight: 800; border: 1px solid currentColor; } .fl-badge.hold { color: var(--muted); font-weight: 600; font-size: 12.5px; }
.fl-range { display: grid; grid-template-columns: auto 1fr auto; gap: 8px; align-items: center; font-size: 13px; font-weight: 700; font-variant-numeric: tabular-nums; }
.fl-bar { position: relative; height: 8px; border-radius: 99px; background: color-mix(in srgb, var(--fu-cone) 30%, transparent); } .fl-bar i { position: absolute; top: 50%; transform: translate(-50%, -50%); } .fl-bar i.base { width: 2px; height: 14px; background: var(--muted); } .fl-bar i.now { width: 11px; height: 11px; border-radius: 50%; background: var(--fu-real); border: 2px solid var(--panel); }
.fl-ai { display: grid; gap: 3px; padding: 8px 10px; border-radius: 9px; background: rgba(99, 102, 241, .09); } .fl-ai > b { font-size: 12.5px; } #aiFuture .fl-ai .fu-muted { font-size: 12.5px; } #aiFuture .fl-past { font-size: 12.5px; color: var(--muted); } .fl-past b { color: var(--text); }
@media (max-width: 600px) { .fl-hd { display: none; } .fl-row > summary { grid-template-columns: repeat(4, minmax(0, 1fr)); padding: 9px 10px; } .fl-nm { grid-column: 1 / -1; grid-template-columns: 1fr auto; align-items: baseline; gap: 8px; } .fl-ch { display: block; } .fl-t .fl-nm { grid-template-columns: 1fr; } .fl-nav b { font-size: 13px; } .fl-times b { font-size: 12.5px; } }
html[data-theme="light"] #aiFuture { --fu-cone: #7c3aed; --fu-real: #16a34a; }
@media (max-width: 600px) { .fu-cell { padding: 6px 2px; } .fu-cell > b { font-size: 12px; } .fu-rng { font-size: 10.5px; } .av-nav button b { font-size: 15px; } }
`;
  document.head.append(css);
  if (AIVERDICT.view() === "future") AIVERDICT.redraw();                         // 이 파일보다 탭이 먼저 열려 있었으면
})();
