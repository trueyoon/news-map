// ⚡ 최근 4주 집값(잠정) (2026-12-17 사용자 "서울 집값 기준이 늘 3개월 전 — 더 빨리 볼 수 없나" → "만들어 줘")
// - re-impact.js 가 re-search.js 앞에 불러옴(real-estate.html 수정 없음). 📋 요약·🏠 매매 탭 맨 위 칸 + 🔎 검색 탭 시·구 보고서·📈 통계 탭 한 칸이 씀(RERECENT.box / RERECENT.mini)
// - 자료: re_recent_index(서버가 매일 05:50 계산, SQL real-estate/sql/re_recent.sql) — 같은 단지·같은 크기의 기준 값(112~300일 전 중간값)보다 몇 % 비싸게 팔렸나, 최근 13주
// - 신고는 계약 뒤 30일 안에만 하면 돼서 최근 4주는 절반쯤만 모인 값 → ① "한 달 전보다"는 한 달 전에도 그때까지 신고된 것만으로 낸 값(pct_first)과 견줌(같은 조건끼리)
//   ② "3달 전보다"·그래프 끝은 늦은 신고가 들어오며 보통 바뀌던 만큼(지난 4~9주 전 창의 나중 값 − 처음 값 평균, 서울·경기 것)을 미리 뺌 ③ 흔들림 폭 안이면 "거의 제자리"
// ⚠️ 정규식에 (?<= (?<! 금지(옛 아이폰).
(() => {
  if (typeof db === "undefined" || typeof el !== "function" || typeof SGG === "undefined") return;
  const pc = (v, d = 1) => (v == null || !Number.isFinite(v) ? "–" : Number(Math.abs(v).toFixed(d)) === 0 ? `${(0).toFixed(d)}%` : `${v > 0 ? "+" : "−"}${Math.abs(v).toFixed(d)}%`);
  const man = v => (typeof fmtShort === "function" ? fmtShort(v) : `${Math.round(v).toLocaleString()}만`);
  const md = s => `${Number(String(s).slice(5, 7))}/${Number(String(s).slice(8, 10))}`;
  const MIN = 30, FIRM = 80;                             // 최근 4주 견준 거래: 30건 미만은 안 보임, 80건 미만은 흐리게
  let cache = null, at = 0, wait = null;
  /** Map(지역 → Map(k → 줄)) — 1시간 기억. 표가 아직 없으면 null */
  function load() {
    if (cache && Date.now() - at < 3600e3) return Promise.resolve(cache);
    return wait || (wait = (async () => {
      try {
        const m = new Map();
        for (let off = 0; off < 4000; off += 1000) {
          const { data, error } = await db.from("re_recent_index").select("region,k,week_end,n,pct,n_first,pct_first").order("region").order("k").range(off, off + 999);
          if (error) throw error;
          for (const r of data || []) (m.get(r.region) || m.set(r.region, new Map()).get(r.region)).set(r.k, r);
          if (!data || data.length < 1000) break;
        }
        if (!m.size) return null;
        cache = m; at = Date.now();
        return m;
      } catch (e) { console.warn("re-recent", e?.message || e); return null; }
      finally { wait = null; }
    })());
  }
  const rel = (a, b) => ((100 + a) / (100 + b) - 1) * 100;
  /** 늦은 신고가 들어오며 보통 바뀌던 폭(서울·경기, %p). 음수 = 나중에 낮아짐 */
  function revision(m, region) {
    const xs = [...(m.get(region.slice(0, 2))?.values() || [])].filter(r => r.k >= 4 && r.k <= 9 && r.pct_first != null).map(r => r.pct - r.pct_first);
    return xs.length >= 3 ? { avg: xs.reduce((a, b) => a + b, 0) / xs.length, max: Math.max(...xs.map(Math.abs)) } : { avg: 0, max: null };
  }
  /** 한 지역 계산. 거래가 모자라면 { n, few: true } */
  function calc(m, region) {
    const R = m?.get(region), r0 = R?.get(0);
    if (!r0) return { n: 0, few: true };
    if (r0.n < MIN) return { n: r0.n, few: true, end: r0.week_end };
    const rev = revision(m, region), adj = r => r.pct + rev.avg * Math.max(0, 1 - r.k / 4), r4 = R.get(4), r12 = R.get(12);
    const thr = region.length === 2 ? 0.5 : r0.n >= FIRM ? 1 : 2;                     // 이 폭 안은 흔들림으로 봄
    const month = r4 && r4.n >= MIN ? (r4.pct_first != null && r4.n_first >= MIN ? rel(r0.pct, r4.pct_first) : rel(adj(r0), r4.pct)) : null;
    const three = r12 && r12.n >= MIN ? rel(adj(r0), r12.pct) : null;
    const pts = r12 ? [...R.values()].filter(r => r.n >= MIN).sort((a, b) => b.k - a.k).map(r => ({ k: r.k, end: r.week_end, n: r.n, v: rel(adj(r), r12.pct) })) : [];
    const say = v => (v == null ? "" : Math.abs(v) < thr ? "거의 제자리" : v > 0 ? "올랐어요" : "내렸어요");
    return { n: r0.n, end: r0.week_end, month, three, thr, rev, pts, say, thin: r0.n < FIRM, cls: v => (v == null || Math.abs(v) < thr ? "" : v > 0 ? "up" : "down") };
  }
  const COLOR = { 11: "#f97316", 41: "#2563eb" }, NM = { 11: "서울", 41: "경기" };
  function chart(list) {
    const NS = "http://www.w3.org/2000/svg", W = 560, Hh = 130, L = 38, R = 52, T = 10, B = 20;
    const vs = list.flatMap(x => x.c.pts.map(p => p.v)), lo = Math.min(0, ...vs) - 0.3, hi = Math.max(0, ...vs) + 0.3;
    const X = k => L + (W - L - R) * (12 - k) / 12, Y = v => T + (Hh - T - B) * (hi - v) / (hi - lo);
    const svg = document.createElementNS(NS, "svg"); svg.setAttribute("viewBox", `0 0 ${W} ${Hh}`); svg.setAttribute("class", "rc-svg"); svg.setAttribute("role", "img"); svg.setAttribute("aria-label", "3달 전 값을 0으로 본 최근 집값 흐름");
    const mk = (t, a, txt) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); if (txt != null) e.textContent = txt; svg.append(e); return e; };
    const step = hi - lo > 6 ? 2 : 1;
    for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) { mk("line", { x1: L, x2: W - R, y1: Y(v), y2: Y(v), class: v === 0 ? "rc-zero" : "rc-grid" }); mk("text", { x: L - 5, y: Y(v) + 3, "text-anchor": "end", class: "rc-ax" }, pc(v, 0)); }
    const ends = [];
    for (const { region, c } of list) {
      const col = COLOR[region] || "#f97316", path = ps => ps.map((p, i) => `${i ? "L" : "M"}${X(p.k).toFixed(1)},${Y(p.v).toFixed(1)}`).join("");
      mk("path", { d: path(c.pts.filter(p => p.k >= 4)), stroke: col, class: "rc-line" });
      mk("path", { d: path(c.pts.filter(p => p.k <= 4)), stroke: col, class: "rc-line rc-dash" });
      for (const p of c.pts) { const e = mk("circle", { cx: X(p.k), cy: Y(p.v), r: p.k ? 2 : 4, fill: col }), t = document.createElementNS(NS, "title"); t.textContent = `${NM[region] || ""} ${md(p.end)}까지 4주 · ${pc(p.v)} · ${p.n.toLocaleString()}건`; e.append(t); }
      const z = c.pts.at(-1); if (z) ends.push({ y: Y(z.v), t: NM[region] || "", col });
    }
    ends.sort((a, b) => a.y - b.y).forEach((e, i) => { if (i && e.y - ends[i - 1].y < 13) e.y = ends[i - 1].y + 13; if (e.t) mk("text", { x: W - R + 8, y: e.y + 4, fill: e.col, class: "rc-nm" }, e.t); });
    const p = list[0].c.pts;
    for (const k of [12, 8, 4, 0]) { const q = p.find(x => x.k === k); if (q) mk("text", { x: X(k), y: Hh - 5, "text-anchor": "middle", class: "rc-ax" }, md(q.end)); }
    return svg;
  }
  const kpi = (title, big, sub, c, sub2) => { const x = el("div", `rfn-kpi rc-kpi ${c || ""}`); x.append(el("small", null, title), el("b", null, big), el("small", null, sub)); if (sub2) x.append(el("small", null, sub2)); return x; };
  /** 요약·매매 탭 맨 위 칸. T = { sec, regBtn }, level(지역) = 신고 다 모인 3달 평당 값(만 원) */
  async function box(host, T, { level, span, area = "all", list = true } = {}) {
    const m = await load();
    if (!m) return;
    const rs = ["11", "41"].filter(r => area === "all" || r === area).map(region => ({ region, c: calc(m, region) })).filter(x => !x.c.few);
    if (!rs.length) return;
    const s = T.sec("⚡ 최근 4주 집값", `아파트 · ${md(rs[0].c.end)}까지 계약 · 매일 새로 계산 · 잠정`);
    s.classList.add("rc-box");
    const g = el("div", "rfn-big");
    for (const { region, c } of rs) {
      const lv = level?.(region), now = lv && c.three != null ? lv * (1 + c.three / 100) : null;
      g.append(kpi(`${NM[region]} · 한 달 전보다`, pc(c.month), `${c.say(c.month)} · 견준 거래 ${c.n.toLocaleString()}건`, c.cls(c.month), `3달 전보다 ${pc(c.three)}${now ? ` · 평당 약 ${man(Math.round(now / 10) * 10)}` : ""}`));
    }
    s.append(g, chart(rs), el("p", "rfn-note", `같은 단지·같은 크기끼리 견준 값이라, 신고가 덜 모여도 최근 흐름을 볼 수 있어요. 점선은 아직 신고가 들어오는 중인 4주예요. 신고가 더 들어오면 조금 바뀌어요${rs.some(x => x.c.rev.max != null) ? `(지금까지 가장 크게 바뀐 폭: ${rs.filter(x => x.c.rev.max != null).map(x => `${NM[x.region]} ${x.c.rev.max.toFixed(1)}%p`).join(", ")})` : ""}.${span ? ` '평당 약'은 ${span} 값에 그 뒤 움직인 만큼을 더한 어림값이에요.` : ""}`));
    if (list) {
      const xs = Object.keys(SGG).filter(k => area === "all" || k.startsWith(area)).map(code => ({ code, c: calc(m, code) })).filter(x => !x.c.few && !x.c.thin && x.c.month != null);
      const up = xs.filter(x => x.c.month >= x.c.thr).sort((a, b) => b.c.month - a.c.month).slice(0, 5), dn = xs.filter(x => x.c.month <= -x.c.thr).sort((a, b) => a.c.month - b.c.month).slice(0, 5);
      const d = el("details", "rc-more"); d.append(el("summary", null, `시·구별로 보기 — 오른 곳 ${xs.filter(x => x.c.month >= x.c.thr).length} · 제자리 ${xs.filter(x => Math.abs(x.c.month) < x.c.thr).length} · 내린 곳 ${xs.filter(x => x.c.month <= -x.c.thr).length}`));
      for (const [t, ys] of [["한 달 사이 많이 오른 곳", up], ["한 달 사이 내린 곳", dn]]) {
        if (!ys.length) continue;
        const l = el("div", "rfn-list");
        for (const x of ys) { const r = el("span", "rfn-v"); r.append(el("b", x.c.cls(x.c.month), pc(x.c.month)), el("small", null, ` 3달 ${pc(x.c.three)} · ${x.c.n}건`)); l.append(T.regBtn(x.code, r)); }
        d.append(el("div", "rfn-sub", t), l);
      }
      d.append(el("p", "rfn-note", `최근 4주에 견준 거래가 ${FIRM}건 이상인 ${xs.length}곳만 셌어요. 한 달 변화가 1% 안이면 우연히 흔들린 것일 수 있어 '제자리'로 봐요.`));
      s.append(d);
    }
    host.append(s);
  }
  /** 시·구 한 칸(아파트) — 🔎 검색 탭 보고서·📈 통계 탭. whole: 서울·경기 전체 값을 옆에(구 거래가 적을 때도 흐름이 보이게), alive(): 기다리는 사이 다른 곳을 골랐으면 안 그림 */
  async function mini(host, code, { whole = false, alive = null } = {}) {
    const m = await load();
    if (!m || (alive && !alive())) return;
    const c = calc(m, code), s = el("div", "rfn-sec rc-box"), h = el("div", "rfn-h", `⚡ ${SGG[code]?.name || ""} 아파트 최근 4주`);
    h.append(el("small", null, ` ${c.end ? `${md(c.end)}까지 계약 · ` : ""}잠정`)); s.append(h);
    if (c.few) s.append(el("p", "rfn-note", `최근 4주에 견줄 수 있는 거래가 ${c.n}건뿐이라 계산하지 않았어요(${MIN}건 이상일 때만).`));
    const wc = whole ? calc(m, code.slice(0, 2)) : null;
    const wk = wc && !wc.few ? kpi(`${NM[code.slice(0, 2)]} 전체 · 한 달 전보다`, pc(wc.month), `${wc.say(wc.month)} · 3달 전보다 ${pc(wc.three)}`, wc.cls(wc.month)) : null;
    if (c.few && wk) { const g = el("div", "rfn-big sr-big"); g.append(wk); s.append(g); }
    if (!c.few) {
      const g = el("div", "rfn-big sr-big");
      g.append(kpi("한 달 전보다", pc(c.month), `${c.say(c.month)} · 견준 거래 ${c.n}건`, c.cls(c.month)), kpi("3달 전보다", pc(c.three), c.say(c.three), c.cls(c.three)));
      if (wk) g.append(wk);
      s.append(g);
      if (c.pts.length >= 8) s.append(chart([{ region: code, c }]));
      s.append(el("p", "rfn-note", `같은 단지·같은 크기끼리 견준 값이에요. ${whole ? "위의 큰 숫자는 그달에 팔린 집들의 중간값이라, 어떤 집이 팔렸는지에 따라 이 칸과 방향이 다를 수 있어요. " : ""}신고가 더 들어오면 바뀔 수 있어요.${c.thin ? " 거래가 적어 크게 흔들릴 수 있어요(2% 안은 제자리로 봄)." : ""}`));
    }
    host.append(s);
  }
  globalThis.RERECENT = { load, calc, box, mini };
  // 📈 통계 탭(2026-12-17 사용자 "통계 탭에도"): 큰 숫자(신고 다 모인 달 기준) 바로 아래에 고른 시·구의 최근 4주. loadStats 를 감쌈(real-estate.html 수정 없음)
  if (typeof loadStats === "function" && document.getElementById("tiles")) {
    const base = loadStats, host = el("div"); host.id = "rcStats";
    document.getElementById("tiles").after(host);
    let seq = 0;
    const draw = () => {
      const my = ++seq; host.replaceChildren();
      if (sKind === "apt") return mini(host, sSgg, { whole: true, alive: () => my === seq }).catch(e => console.warn("re-recent", e));
      return load().then(m => { if (m && my === seq) host.append(el("p", "rfn-note", "⚡ 최근 4주 값은 아파트만 있어요(빌라·오피스텔은 같은 건물 거래가 적어 견주기 어려워요).")); });
    };
    loadStats = function (...a) { draw(); return base.apply(this, a); };
    if (statsKey) draw();                              // 이 파일보다 통계 탭이 먼저 열려 있었으면 지금 그림
  }
  const css = document.createElement("style");
  css.textContent = `
.rc-box { border-left: 3px solid #f97316; padding-left: 10px; }
.rc-svg { width: 100%; height: auto; display: block; } .rc-ax { fill: var(--muted); font-size: 10px; } .rc-nm { font-size: 12px; font-weight: 700; }
.rc-grid { stroke: var(--line); stroke-width: .6; } .rc-zero { stroke: var(--muted); stroke-width: 1; }
.rc-line { fill: none; stroke-width: 2.2; stroke-linejoin: round; } .rc-dash { stroke-dasharray: 4 4; }
#rcStats:empty { display: none; } #rcStats .rc-box { border: 1px solid var(--line); border-left: 3px solid #f97316; border-radius: 10px; padding: 10px 12px; gap: 8px; }
#rcStats .rc-svg { max-width: 760px; }
.rc-more summary { cursor: pointer; font-size: 12.5px; padding: 4px 0; }`;
  document.head.append(css);
})();
