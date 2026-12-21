// 📊 비교 그래프 부품 — [내 상품] 탭(cart.js)의 "나란히 비교" 칸이 씀 (옛 [비교] 탭, 2026-12-03 사용자 요청으로 만듦)
// - 2026-12-21 사용자 "화면이 너무 많고 겹친다" → [비교] 탭을 없애고 [내 상품] 탭 하나로 합침: 비교 대상 = 담은 것 중 체크한 것(+ 집값 지수).
//   두 번씩 있던 것(고르기·상품 카드·표·AI 해석 cmp-ai)은 뺌. 남긴 것 = 기간 고르기 · 처음을 100 으로 맞춘 그래프 · 숫자로 본 핵심 · 같이 움직이는 짝 · 🏠 집값 지수.
// - 자료(새 표 없음): 지수·ETF = hist_series(10년, 운영자만) → cart_prices(담은 것 3년) → stk_daily·etf_daily(1년), 그 밖 = price_daily. 종목·ETF 오늘 값 = live_quotes(LIVEQ, 운영자만)
// - 🏠 집값 지수: re_monthly_stats(매매)·re_rent_monthly(신규 전세) 시·구 ㎡당 중간값을 처음 3달 거래 수로 고정 가중한 달 값(평당), 신고 다 모인 달까지. 달 값이라 짝은 달 단위(8달 이상)로 셈
// - CMPTAB.box(상품들, { table, note }) → 칸. 상품 = { id, kind px·stock·etf, code, name, rate }. list-sort.js 가 cart.js 보다 먼저 불러옴
(() => {
  if (typeof db === "undefined" || typeof el !== "function") return;
  const DAY = 864e5, MAX = 8;
  const store = {
    get(k, d) { try { const v = JSON.parse(localStorage.getItem(k) || "null"); return v == null ? d : v; } catch { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* 기억 없음 */ } },
  };
  const COLORS = ["#3b82f6", "#f97316", "#22c55e", "#a855f7", "#e11d48", "#14b8a6", "#eab308", "#ec4899"], LETTERS = [..."ABCDEFGH"];
  const RATE_NOTE = "금리는 % 가 아니라 %p(포인트)로 움직여서 그래프 대신 표에서 봐요.";
  const PERIODS = [[30, "1달"], [91, "3달"], [182, "6달"], [365, "1년"], [1095, "3년"]];
  // 🏠 집값 지수(달 값) — id re:종류:집:시도(11 서울·41 경기)
  const RE_ITEMS = [
    ["re:sale:apt:11", "서울 아파트"], ["re:sale:apt:41", "경기 아파트"], ["re:jeonse:apt:11", "서울 아파트 전세"], ["re:jeonse:apt:41", "경기 아파트 전세"],
    ["re:sale:villa:11", "서울 빌라"], ["re:sale:villa:41", "경기 빌라"], ["re:sale:offi:11", "서울 오피스텔"], ["re:sale:offi:41", "경기 오피스텔"],
  ];
  const RE_NAME = new Map(RE_ITEMS);
  let period = store.get("cmpPeriod", 91); if (!PERIODS.some(p => p[0] === period)) period = 91;
  // 집값 지수 고른 것 — 처음엔 옛 [비교] 탭에서 고른 것을 이어받음
  let base = store.get("cmpBase", null); if (!Array.isArray(base)) { const old = store.get("cmpItems", []); base = Array.isArray(old) ? old : []; }
  base = base.filter(id => RE_NAME.has(id)).slice(0, 4);

  // ── 값 받기(상품마다 3년치까지, 10분 기억) ──
  const cache = new Map();
  const ymd = s => `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}`;
  const kst = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 10);
  async function pages(q) {
    const out = [];
    for (let off = 0; off < 3000; off += 1000) { const r = await q().range(off, off + 999); if (r.error) throw r.error; out.push(...(r.data || [])); if (!r.data || r.data.length < 1000) break; }
    return out;
  }
  function series(it) {
    const c0 = cache.get(it.id);
    if (c0 && Date.now() - c0.at < 10 * 60e3) return c0.p;
    const p = (async () => {
      if (it.monthly) return reSeries(it.id);
      const since = kst(Date.now() - 3 * 365.25 * DAY), code = it.code;
      let pts = [];
      if (it.kind === "etf" || (it.kind === "px" && /^KOS/.test(code))) {
        const r = await db.from("hist_series").select("d,c").eq("code", code).maybeSingle();
        if (!r.error && r.data?.d?.length) pts = r.data.d.map((d, i) => ({ d: ymd(d), v: Number(r.data.c[i]) }));
      }
      if (!pts.length && it.kind === "px") pts = (await pages(() => db.from("price_daily").select("ts,value").eq("symbol", code).gte("ts", since).order("ts"))).map(x => ({ d: String(x.ts).slice(0, 10), v: Number(x.value) }));
      if (!pts.length && it.kind !== "px") for (const t of ["cart_prices", it.kind === "etf" ? "etf_daily" : "stk_daily"]) {
        pts = (await pages(() => db.from(t).select("d,close").eq("code", code).gte("d", since).order("d"))).map(x => ({ d: String(x.d).slice(0, 10), v: Number(x.close) }));
        if (pts.length) break;
      }
      // 종목·ETF·지수 오늘 값(한국투자증권 당일 시세 — 공식 종가는 다음 영업일 오후에 들어와서)
      const lq = (it.kind !== "px" || /^KOS/.test(code)) && globalThis.LIVEQ?.get ? LIVEQ.get(code) : null;
      if (lq?.price > 0 && lq.ts) { const d = LIVEQ.tradeInfo ? LIVEQ.tradeInfo(Date.parse(lq.ts)).day : kst(Date.parse(lq.ts)); if (!pts.length || d > pts[pts.length - 1].d) pts.push({ d, v: Number(lq.price), live: true }); }
      return pts.filter(x => x.d >= since && Number.isFinite(x.v) && (x.v > 0 || it.rate)).sort((a, b) => (a.d < b.d ? -1 : 1));
    })();
    cache.set(it.id, { at: Date.now(), p });
    p.catch(() => cache.delete(it.id));
    return p;
  }

  // 부동산 달 값: 시·구마다 "그달 ㎡당 ÷ 처음 3달 평균"을 처음 3달 거래 수로 고정 가중(값싼 곳 거래가 늘어난 달에 전체가 내려간 것처럼 보이는 착시 막기)
  //   × 처음 3달 가중 평균 ㎡당 × 3.3058 → 대략의 평당 값. 한 달에 다룬 시·구가 기준 무게의 절반이 안 되면 그달은 뺌
  const monthKey = back => { const d = new Date(Date.now() + 9 * 3600e3); return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - back, 1)).toISOString().slice(0, 10); };
  async function reSeries(id) {
    const [, tp, kd, ar] = id.split(":");
    const from = monthKey(38), to = monthKey(2), rows = [];
    for (let off = 0; off < 6000; off += 1000) {
      const q = tp === "sale"
        ? db.from("re_monthly_stats").select("sgg_cd,ym,trades,median_price_m2").eq("kind", kd)
        : db.from("re_rent_monthly").select("sgg_cd,ym,cnt,deposit_m2_med").eq("kind", kd).eq("rent_type", "jeonse").eq("contract", "new");
      const r = await q.like("sgg_cd", `${ar}%`).gte("ym", from).lte("ym", to).order("sgg_cd").order("ym").range(off, off + 999);
      if (r.error) throw r.error;
      rows.push(...(r.data || []));
      if (!r.data || r.data.length < 1000) break;
    }
    const by = new Map(), mset = new Set();
    for (const r of rows) {
      const n = Number(tp === "sale" ? r.trades : r.cnt), v = Number(tp === "sale" ? r.median_price_m2 : r.deposit_m2_med), m = String(r.ym).slice(0, 10);
      if (!(n > 0) || !(v > 0)) continue;
      mset.add(m); (by.get(r.sgg_cd) || by.set(r.sgg_cd, new Map()).get(r.sgg_cd)).set(m, { n, v });
    }
    const months = [...mset].sort(), minBase = kd === "apt" ? 20 : 10, minN = kd === "apt" ? 5 : 3;
    if (months.length < 4) return [];
    const base = new Map();
    for (const [c, mm] of by) {
      const xs = months.slice(0, 3).map(m => mm.get(m)).filter(Boolean), n = xs.reduce((t, x) => t + x.n, 0);
      if (xs.length >= 2 && n >= minBase) base.set(c, { v: xs.reduce((t, x) => t + x.v * x.n, 0) / n, w: n });
    }
    const W0 = [...base.values()].reduce((t, b) => t + b.w, 0);
    if (!W0) return [];
    const P0 = [...base.values()].reduce((t, b) => t + b.v * b.w, 0) / W0;
    const out = [];
    for (const m of months) {
      let sum = 0, w = 0;
      for (const [c, b] of base) { const x = by.get(c).get(m); if (x && x.n >= minN) { sum += b.w * x.v / b.v; w += b.w; } }
      if (w >= W0 * 0.5) out.push({ d: `${m.slice(0, 7)}-15`, v: (P0 * sum / w) * 3.3058, month: true });
    }
    return out;
  }

  // ── 계산 ──
  const med = a => { const b = a.filter(Number.isFinite).sort((x, y) => x - y), n = b.length; return n ? (n % 2 ? b[(n - 1) / 2] : (b[n / 2 - 1] + b[n / 2]) / 2) : null; };
  function stats(pts, rate) {
    if (pts.length < 2) return null;
    const first = pts[0].v, last = pts[pts.length - 1].v;
    const ret = rate ? last - first : (last / first - 1) * 100;
    const daily = []; for (let i = 1; i < pts.length; i++) daily.push(rate ? pts[i].v - pts[i - 1].v : (pts[i].v / pts[i - 1].v - 1) * 100);
    const usual = med(daily.map(Math.abs));
    let peak = first, mdd = 0; if (!rate) for (const x of pts) { if (x.v > peak) peak = x.v; mdd = Math.min(mdd, (x.v / peak - 1) * 100); }
    const lo = Math.min(...pts.map(x => x.v)), hi = Math.max(...pts.map(x => x.v));
    return { first, last, ret, usual, mdd: rate ? null : mdd, pos: hi > lo ? Math.round(((last - lo) / (hi - lo)) * 100) : 50, from: pts[0].d, to: pts[pts.length - 1].d, live: !!pts[pts.length - 1].live };
  }
  // 달 값(부동산)이 끼면 두 쪽 모두 달 단위로(하루 값은 그달 마지막 값) 맞추고 8달 이상일 때만
  const byMonth = pts => { const m = new Map(); for (const x of pts) m.set(x.d.slice(0, 7), x.v); return [...m].map(([d, v]) => ({ d, v })); };
  function corr(a, b, rateA, rateB, mon) {
    if (mon) { a = byMonth(a); b = byMonth(b); }
    const mb = new Map(b.map(x => [x.d, x.v])), common = a.filter(x => mb.has(x.d));
    if (common.length < (mon ? 8 : 16)) return null;
    const ra = [], rb = [];
    for (let i = 1; i < common.length; i++) {
      const a0 = common[i - 1].v, a1 = common[i].v, b0 = mb.get(common[i - 1].d), b1 = mb.get(common[i].d);
      ra.push(rateA ? a1 - a0 : a1 / a0 - 1); rb.push(rateB ? b1 - b0 : b1 / b0 - 1);
    }
    const n = ra.length, ma = ra.reduce((s, x) => s + x, 0) / n, mb2 = rb.reduce((s, x) => s + x, 0) / n;
    let sab = 0, saa = 0, sbb = 0; for (let i = 0; i < n; i++) { const x = ra[i] - ma, y = rb[i] - mb2; sab += x * y; saa += x * x; sbb += y * y; }
    return saa && sbb ? sab / Math.sqrt(saa * sbb) : null;
  }
  const fmtV = (v, it) => it.monthly ? `평당 약 ${Math.round(v).toLocaleString()}만` : it.rate ? `${v.toFixed(2)}%` : Math.abs(v) >= 1000 ? Math.round(v).toLocaleString() : v.toLocaleString(undefined, { maximumFractionDigits: Math.abs(v) < 10 ? 3 : 2 });
  const sgn = (v, d = 1) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v).toFixed(d)}`;
  const retTxt = (s, it) => (it.rate ? `${sgn(s.ret, 2)}%p` : `${sgn(s.ret)}%`);
  const mn = (v, d) => (v < 0 ? "−" : "") + Math.abs(v).toFixed(d);   // 빼기 표시는 "−"
  const md = d => `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}`;
  const ym = d => `${d.slice(2, 4)}년 ${Number(d.slice(5, 7))}월`;   // 달 값(부동산)은 날짜 대신 "26년 10월"

  const corrWord = c => (c >= 0.7 ? "강하게 같이 움직여요" : c >= 0.4 ? "꽤 같이 움직여요" : c >= 0.2 ? "약하게 같이 움직여요" : c > -0.2 ? "거의 따로 움직여요" : c > -0.4 ? "약하게 반대로 움직여요" : "뚜렷하게 반대로 움직여요");
  const letterEl = i => { const b = el("b", "cmp-letter", LETTERS[i]); b.style.background = COLORS[i]; return b; };
  // ── 🔗 같이 움직이는 짝(또렷한 것부터 6쌍, 나머지는 접음) ──
  function pairsBox(its, win) {
    const box = el("div", "cmp-corr"), ok = [], miss = [];
    for (let i = 0; i < its.length; i++) for (let j = i + 1; j < its.length; j++) { const mon = its[i].monthly || its[j].monthly, c = corr(win[i], win[j], its[i].rate, its[j].rate, mon); (c == null ? miss : ok).push({ i, j, c, mon }); }
    ok.sort((x, y) => Math.abs(y.c) - Math.abs(x.c));
    const list = xs => {
      const ul = el("ul", "cmp-pairs");
      for (const p of xs) {
        const li2 = el("li"), nm = el("span", "cmp-pn"), bar = el("span", "cmp-cbar"), f = el("i");
        nm.append(letterEl(p.i), ` ${its[p.i].name} `, el("span", "cmp-arrow", "↔"), " ", letterEl(p.j), ` ${its[p.j].name}`);
        f.style.width = `${Math.round(Math.abs(p.c) * 100)}%`; f.style.background = p.c >= 0 ? "#f97316" : "#14b8a6"; bar.append(f);
        li2.append(nm, el("span", `cmp-cw ${p.c >= 0.2 ? "pos" : p.c <= -0.2 ? "neg" : ""}`, `${corrWord(p.c)} (${mn(p.c, 2)}${p.mon ? " · 달 기준" : ""})`), bar); ul.append(li2);
      }
      return ul;
    };
    box.append(el("div", "cmp-sub", "🔗 같이 움직이는 짝"));
    if (ok.length) box.append(list(ok.slice(0, 6))); else box.append(el("p", "cmp-note", "같이 움직인 정도를 셀 만큼 겹치는 날이 없어요(기간을 늘려 보세요)."));
    if (ok.length > 6) { const d = el("details", "cmp-more"); d.append(el("summary", null, `나머지 ${ok.length - 6}쌍 보기`), list(ok.slice(6))); box.append(d); }
    if (miss.length && ok.length) box.append(el("p", "cmp-note", `겹치는 날이 모자라 못 센 짝: ${miss.map(p => `${LETTERS[p.i]}·${LETTERS[p.j]}`).join(", ")}`));
    box.append(el("p", "cmp-note", "+1 에 가까우면 같이, 0 이면 따로, −1 에 가까우면 반대로 움직였다는 뜻이에요. 반대로 움직이는 것끼리 함께 두면 전체 흔들림이 줄어드는 경향이 있어요(늘 그렇진 않아요)."));
    return box;
  }
  function chart(its, win, st) {
    const box = el("div", "cmp-chart");
    box.append(el("div", "cmp-sub", "처음 값을 100 으로 맞춘 움직임"));
    const show = its.map((it, i) => ({ it, i, pts: win[i] })).filter(x => !x.it.rate && x.pts.length >= 2);
    if (!show.length) { box.append(el("p", "cmp-note", RATE_NOTE)); return box; }
    const W = innerWidth < 600 ? 380 : 640, H = 240, L = 40, R = 10, Tp = 10, B = 22;
    const days = [...new Set(show.flatMap(x => x.pts.map(p => p.d)))].sort();
    const t0 = Date.parse(days[0]), t1 = Date.parse(days[days.length - 1]) || t0 + DAY;
    const idx = show.map(x => x.pts.map(p => ({ d: p.d, v: (p.v / x.pts[0].v) * 100 })));
    let lo = Math.min(...idx.flat().map(p => p.v)), hi = Math.max(...idx.flat().map(p => p.v));
    if (hi - lo < 2) { hi += 1; lo -= 1; } const pad = (hi - lo) * 0.06; lo -= pad; hi += pad;
    const X = d => L + (W - L - R) * ((Date.parse(d) - t0) / Math.max(DAY, t1 - t0)), Y = v => Tp + (H - Tp - B) * (1 - (v - lo) / (hi - lo));
    const NS = "http://www.w3.org/2000/svg", svg = document.createElementNS(NS, "svg");
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`); svg.setAttribute("class", "cmp-svg"); svg.setAttribute("role", "img"); svg.setAttribute("aria-label", "처음 값을 100 으로 맞춘 움직임");
    const mk = (tag, a) => { const e = document.createElementNS(NS, tag); for (const k in a) e.setAttribute(k, a[k]); return e; };
    for (const v of [lo + pad, 100, hi - pad]) {
      if (v < lo || v > hi || (v !== 100 && Math.abs(v - 100) < (hi - lo) * 0.07)) continue;   // 100 과 겹치는 글자는 뺌
      svg.append(mk("line", { x1: L, x2: W - R, y1: Y(v), y2: Y(v), class: v === 100 ? "cmp-base" : "cmp-grid" }));
      const t = mk("text", { x: L - 4, y: Y(v) + 3, "text-anchor": "end", class: "cmp-ax" }); t.textContent = Math.round(v); svg.append(t);
    }
    for (const [i, d] of [[0, days[0]], [1, days[Math.floor(days.length / 2)]], [2, days[days.length - 1]]]) {
      const t = mk("text", { x: X(d), y: H - 6, "text-anchor": i === 0 ? "start" : i === 2 ? "end" : "middle", class: "cmp-ax" }); t.textContent = md(d); svg.append(t);
    }
    show.forEach((x, k) => {
      const d = idx[k].map((p, j) => `${j ? "L" : "M"}${X(p.d).toFixed(1)},${Y(p.v).toFixed(1)}`).join("");
      svg.append(mk("path", { d, fill: "none", stroke: COLORS[x.i], "stroke-width": 2.2, "stroke-linejoin": "round" }));
    });
    const vline = mk("line", { y1: Tp, y2: H - B, class: "cmp-v", visibility: "hidden" }); svg.append(vline);
    const tip = el("div", "cmp-tip"); tip.hidden = true;
    const move = e => {
      const r = svg.getBoundingClientRect(), x = ((e.clientX - r.left) / r.width) * W;
      const t = t0 + ((x - L) / (W - L - R)) * (t1 - t0);
      const near = days.reduce((a, d) => (Math.abs(Date.parse(d) - t) < Math.abs(Date.parse(a) - t) ? d : a), days[0]);
      vline.setAttribute("x1", X(near)); vline.setAttribute("x2", X(near)); vline.setAttribute("visibility", "visible");
      const rows = show.map((s, k) => { const p = [...idx[k]].reverse().find(q => q.d <= near); return p ? `<span style="color:${COLORS[s.i]}">●</span> ${LETTERS[s.i]} ${sgn(p.v - 100)}%` : null; }).filter(Boolean);
      tip.innerHTML = `<b>${md(near)}</b><br>${rows.join("<br>")}`;
      tip.hidden = false;
      const px = (X(near) / W) * r.width;
      tip.style.left = `${Math.min(Math.max(0, px + 10), r.width - 130)}px`;
    };
    svg.addEventListener("pointermove", move); svg.addEventListener("pointerdown", move);
    svg.addEventListener("pointerleave", () => { vline.setAttribute("visibility", "hidden"); tip.hidden = true; });
    const wrap = el("div", "cmp-svgw"); wrap.append(svg, tip);
    const leg = el("div", "cmp-leg");
    for (const x of show) { const s = st[x.i]; const i = el("span"); i.style.setProperty("--c", COLORS[x.i]); i.append(el("i"), `${LETTERS[x.i]} ${x.it.name} `, el("b", s && s.ret >= 0 ? "up" : "down", s ? retTxt(s, x.it) : "–")); leg.append(i); }
    box.append(wrap, leg);
    if (its.some(it => it.rate)) box.append(el("p", "cmp-note", RATE_NOTE));
    const short = its.map((it, i) => (st[i] && st[i].from > kst(Date.now() - period * DAY + 5 * DAY) ? `${LETTERS[i]} 자료 ${it.monthly ? ym(st[i].from) : md(st[i].from)}부터` : null)).filter(Boolean);
    if (short.length) box.append(el("p", "cmp-note", `자료가 기간보다 짧은 상품: ${short.join(" · ")}`));
    return box;
  }
  // 🧾 숫자로 본 핵심(짝은 위 칸에 있어서 뺌)
  function summary(its, st) {
    const pr = its.map((it, i) => ({ it, i, s: st[i] })).filter(x => x.s && !x.it.rate), per = PERIODS.find(p => p[0] === period)[1], ul = el("ul"), lab = x => `${LETTERS[x.i]} ${x.it.name}`;
    if (pr.length < 2) return null;
    const up = [...pr].sort((a, b) => b.s.ret - a.s.ret), top = up[0], low = up[up.length - 1];
    ul.append(el("li", null, `${per} 동안 ${top.s.ret > 0 ? "가장 많이 오른 것" : "모두 내렸고, 가장 덜 내린 것"}: ${lab(top)} (${retTxt(top.s, top.it)}) · ${low.s.ret < 0 ? "가장 많이 내린 것" : "가장 덜 오른 것"}: ${lab(low)} (${retTxt(low.s, low.it)})`));
    const day = pr.filter(x => !x.it.monthly), calm = day.filter(x => x.s.usual != null).sort((a, b) => a.s.usual - b.s.usual), dd = day.filter(x => x.s.mdd != null).sort((a, b) => a.s.mdd - b.s.mdd)[0];
    if (calm.length >= 2) ul.append(el("li", null, `가장 덜 흔들린 것: ${lab(calm[0])} (하루 보통 ±${calm[0].s.usual.toFixed(2)}%) · 가장 크게 흔들린 것: ${lab(calm[calm.length - 1])} (±${calm[calm.length - 1].s.usual.toFixed(2)}%)`));
    if (dd && dd.s.mdd < -3) ul.append(el("li", null, `가장 크게 빠졌던 것: ${lab(dd)} (꼭대기에서 ${mn(dd.s.mdd, 1)}%)`));
    const box = el("div", "cmp-sum"); box.append(el("div", "cmp-sub", "🧾 숫자로 본 핵심"), ul); return box;
  }

  // ── 칸 ── 같은 고르기면 그려 둔 것을 그대로 돌려줌(다시 그릴 때 화면이 튀지 않게)
  let last = null;
  function box(items, opt = {}) {
    const its = [...items.slice(0, MAX), ...base.map(id => { const [, tp, kd, ar] = id.split(":"); return { id, kind: "idx", tp, kd, ar, monthly: true, name: RE_NAME.get(id) }; })].slice(0, MAX);
    const sig = `${period}|${its.map(x => x.id).join(",")}|${opt.sig || ""}`;
    if (last?.sig === sig && Date.now() - last.at < 10 * 60e3) return last.node;
    const node = el("div", "cmp-box"), body = el("div", "cmp-body");
    const again = () => { last = null; node.replaceWith(box(items, opt)); };
    const seg = el("div", "cmp-seg");
    for (const [d, t] of PERIODS) { const b = el("button", d === period ? "on" : null, t); b.type = "button"; b.setAttribute("aria-pressed", String(d === period)); b.onclick = () => { period = d; store.set("cmpPeriod", d); again(); }; seg.append(b); }
    const re = el("details", "cmp-more cmp-re"); re.open = reOpen; re.ontoggle = () => { reOpen = re.open; };
    re.append(el("summary", null, `🏠 집값 지수 같이 보기${base.length ? ` (${base.length})` : ""}`));
    const row = el("div", "cmp-seg");
    for (const [id, nm] of RE_ITEMS) { const on = base.includes(id), b = el("button", on ? "on" : null, nm); b.type = "button"; b.setAttribute("aria-pressed", String(on)); b.disabled = !on && (base.length >= 4 || its.length >= MAX); b.onclick = () => { base = on ? base.filter(x => x !== id) : [...base, id]; store.set("cmpBase", base); again(); }; row.append(b); }
    re.append(row); if (base.length && its.filter(x => x.monthly).length < base.length) re.append(el("p", "cmp-note", `한 번에 ${MAX}개까지 그려요 — 위 카드에서 체크를 줄이면 집값 지수가 함께 나와요.`));
    node.append(seg, re, body); last = { sig, node, at: Date.now() };
    if (!its.length) return node;
    body.append(el("p", "cmp-note", "불러오는 중…"));
    Promise.all(its.map(series)).then(all => {
      const from = kst(Date.now() - period * DAY), fromM = kst(Date.now() - (period + 31) * DAY);
      const win = all.map((p, i) => p.filter(x => x.d >= (its[i].monthly ? fromM : from))), st = its.map((it, i) => stats(win[i], it.rate));
      const rows = its.map((it, i) => ({ it, s: st[i], all: all[i], letter: letterEl(i), now: st[i] ? fmtV(st[i].last, it) : "–", ret: st[i] ? retTxt(st[i], it) : null }));
      const y1 = its.some(it => it.monthly) && period < 91 ? el("p", "cmp-note", "🏠 집값은 한 달에 한 번 값이라 3달 이상에서 보여요.") : null;
      body.replaceChildren(...[chart(its, win, st), y1, opt.table?.(rows, PERIODS.find(p => p[0] === period)[1]), summary(its, st), its.length > 1 ? pairsBox(its, win) : null].filter(Boolean));
      if (base.length) body.append(el("p", "cmp-note", "🏠 집값 지수 = 국토교통부 실거래가의 시·구 ㎡당 중간값을 거래 수로 고정 가중한 달 값(평당, 대략). 신고가 다 모인 달(이번·지난달 빼고)까지, 전세는 신규 계약만."));
    }).catch(e => { last = null; body.replaceChildren(el("p", "cmp-note", `비교할 값을 불러오지 못했어요: ${e.message || e}`)); });
    return node;
  }
  let reOpen = false;
  globalThis.CMPTAB = { box, series, stats, corr, MAX };

  const css = document.createElement("style");
  css.textContent = `
.cmp-box, .cmp-body { display: grid; grid-template-columns: minmax(0, 1fr); gap: 10px; font-size: 14px; line-height: 1.6; }
.cmp-sub { font-size: 13.5px; font-weight: 800; color: var(--text); margin-bottom: 4px; }
.cmp-re > .cmp-seg { margin-top: 6px; } .cmp-seg button:disabled { opacity: .45; cursor: default; }
.cmp-seg { display: flex; gap: 4px; flex-wrap: wrap; }
.cmp-seg button { font: inherit; font-size: 12.5px; padding: 4px 12px; border-radius: 999px; border: 1px solid var(--line); background: transparent; color: var(--muted); cursor: pointer; }
.cmp-seg button.on { color: var(--text); font-weight: 800; border-color: var(--accent, #6366f1); background: color-mix(in srgb, var(--accent, #6366f1) 18%, transparent); }
.cmp-chart, .cmp-corr, .cmp-sum { border: 1px solid var(--line); border-radius: 12px; padding: 10px 12px; }
.cmp-svgw { position: relative; } .cmp-svg { width: 100%; height: auto; display: block; touch-action: pan-y; }
.cmp-grid { stroke: var(--line); stroke-width: 1; } .cmp-base { stroke: var(--muted); stroke-width: 1; stroke-dasharray: 4 3; } .cmp-ax { fill: var(--muted); font-size: 11px; }
.cmp-v { stroke: var(--muted); stroke-width: 1; }
.cmp-tip { position: absolute; top: 4px; background: var(--panel); border: 1px solid var(--line); border-radius: 8px; padding: 4px 8px; font-size: 12px; line-height: 1.5; pointer-events: none; min-width: 110px; box-shadow: 0 2px 8px rgba(0,0,0,.2); }
.cmp-leg { display: flex; flex-wrap: wrap; gap: 4px 12px; font-size: 12.5px; margin-top: 4px; }
.cmp-leg i { display: inline-block; width: 14px; height: 3px; border-radius: 2px; background: var(--c); margin-right: 5px; vertical-align: middle; }
.cmp-letter { display: inline-grid; place-items: center; width: 18px; height: 18px; border-radius: 50%; color: #fff; font-size: 10.5px; }
.cmp-sum ul { margin: 0; padding-left: 18px; display: grid; gap: 5px; font-size: 13.5px; line-height: 1.55; }
.cmp-note { margin: 4px 0 0; font-size: 11.5px; color: var(--muted); line-height: 1.5; }
.cmp-pairs { margin: 0; padding: 0; list-style: none; display: grid; gap: 8px; }
.cmp-pairs li { display: grid; grid-template-columns: 1fr auto; gap: 2px 10px; align-items: center; }
.cmp-pn { font-size: 13.5px; } .cmp-arrow { color: var(--muted); } .cmp-cw { font-size: 12.5px; font-weight: 700; color: var(--muted); text-align: right; } .cmp-cw.pos { color: #f97316; } .cmp-cw.neg { color: #14b8a6; }
.cmp-cbar { grid-column: 1 / -1; height: 5px; border-radius: 3px; background: var(--line); overflow: hidden; } .cmp-cbar i { display: block; height: 100%; border-radius: 3px; }
.cmp-more { margin-top: 2px; } .cmp-more > summary { cursor: pointer; font-size: 13px; font-weight: 700; color: var(--muted); padding: 4px 0; }
.cmp-leg .up { color: var(--up); font-weight: 700; } .cmp-leg .down { color: var(--down); font-weight: 700; }
@media (max-width: 767px) { .cmp-pairs li { grid-template-columns: 1fr; } .cmp-cw { text-align: left; } }`;
  document.head.append(css);
})();
