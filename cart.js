// 🛒 상품담기 및 비교 탭 (2026-12-04 사용자 "쇼핑몰 담기처럼 내 상품을 담고, AI 가 골라서 분석 + 1일·3일·1주일·한 달 예측" — 옛 "내 자산"(수량·단가 기록)을 바꿈)
// - list-sort.js 가 불러옴(index.html 수정 없음). 옆 칸 탭 줄 [비교] 뒤에 [상품담기 및 비교]를 붙이고 showTab 을 감쌈(기억 cartTab·cartSel·cartKind·cartRun)
// - 담는 것: 📈 주식·ETF(이름·코드 찾기 — 서버 함수 cart 가 금융위원회 공공데이터로 찾고 3년 종가를 받아 둠) · 💱 시세 상품(코스피·환율·금리·원자재·금·코인) · 🏠 부동산 단지(부동산 지도와 같은 단지·건물)
// - 표: cart_items(로그인한 본인만 읽고 쓰고 지움) · cart_prices(담은 주식·ETF 종가) · cart_runs(AI 분석 기록) · cart_forecasts(예측 + 채점)
// - 담은 것 중 골라서(최대 8개) [🤖 AI 분석·예측] → 상품마다 지금 상태 + 다음 거래일·3거래일·1주·1달 뒤 상승/하락 확률(부동산은 3개월) + 이유·틀리는 조건·과거 통계 근거
//   예측은 저장되고 기한이 지나면 매일 밤 채점(🎯 성적표). 사라·팔라는 말 없음 — 확률은 "100번 중 몇 번꼴".
(() => {
  if (typeof db === "undefined" || typeof el !== "function" || typeof showTab !== "function" || typeof $ !== "function") return;
  const DAY = 864e5, H = 36e5, MAX_PICK = 8, MAX_CART = 40;
  const store = {
    get(k, d) { try { const v = JSON.parse(localStorage.getItem(k) || "null"); return v == null ? d : v; } catch { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* 기억 없음 */ } },
  };
  const LBL = { ko: "상품담기 및 비교", en: "Cart & compare", ja: "カート・比較" };
  for (const k of Object.keys(LBL)) if (typeof T !== "undefined" && T[k]) T[k].tabCart = LBL[k];
  const lang = () => (typeof LANG === "string" ? LANG : "ko");

  // ── 탭·칸 ──
  const tabBtn = el("button", null, LBL[lang()] || LBL.ko);
  tabBtn.id = "tabCart"; tabBtn.type = "button"; tabBtn.dataset.i18n = "tabCart";
  tabBtn.setAttribute("role", "tab"); tabBtn.setAttribute("aria-controls", "cart"); tabBtn.setAttribute("aria-selected", "false");
  ($("tabCompare") || $("tabReflect") || $("tabMarket")).after(tabBtn);
  const panel = el("section");
  panel.id = "cart"; panel.setAttribute("role", "tabpanel"); panel.setAttribute("aria-labelledby", "tabCart");
  $("side").append(panel);
  const onTab = () => $("side").dataset.tab === "cart";
  const baseShow = showTab;
  // eslint-disable-next-line no-global-assign
  showTab = function (tab, symbol) {
    baseShow.call(this, tab, symbol);
    const on = tab === "cart";
    tabBtn.setAttribute("aria-selected", String(on));
    if (on) for (const id of ["tabNews", "tabMarket", "tabReflect", "tabCompare"]) $(id)?.setAttribute("aria-selected", "false");
    store.set("cartTab", on);
    if (on) { if ($("filterPanel") && !$("filterPanel").hidden && typeof toggleFilter === "function") toggleFilter(false); load(); }
    requestAnimationFrame(() => { try { map?.resize(); } catch { /* 지도 준비 전 */ } });
  };
  tabBtn.addEventListener("click", () => showTab("cart"));

  // ── 담을 수 있는 시세 상품 ──
  const PX_GROUPS = [
    ["📈 지수", ["KOSPI", "KOSDAQ", "KOSPI200"]],
    ["💱 환율", ["USDKRW", "JPYKRW", "CNYKRW", "EURKRW", "DXY_CALC"]],
    ["🏦 금리", ["UST3M", "UST2Y", "UST10Y", "TIPS10Y", "JGB10Y", "KTB3Y", "KTB10Y"]],
    ["🛢 원자재·금", ["WTI", "BRENT", "HENRYHUB", "KRXGOLD", "XAUTKRW"]],
    ["🪙 코인", ["BTCKRW", "ETHKRW"]],
  ];
  const HIST_PX = new Set(["KOSPI", "KOSDAQ", "KOSPI200"]);
  const isRate = it => it.kind === "px" && /^(UST|TIPS|JGB|KTB)/.test(it.code);
  const isCoin = it => it.kind === "px" && ["BTCKRW", "ETHKRW", "XAUTKRW"].includes(it.code);
  const NEWS_RE = {
    KOSPI: /코스피|KOSPI/i, KOSDAQ: /코스닥|KOSDAQ/i, KOSPI200: /코스피\s?200|KOSPI\s?200/i, USDKRW: /환율|원\/달러|원·달러|원화 가치/, JPYKRW: /엔화|원\/엔|yen/i, CNYKRW: /위안/,
    EURKRW: /유로화|원\/유로/, DXY_CALC: /달러\s?지수|달러 가치|dollar index/i, UST3M: /미\s?국채|Treasury/i, UST2Y: /미\s?국채|2년물|2-year yield/i, UST10Y: /미\s?국채|미국 국채|Treasury yield|10-year yield/i,
    TIPS10Y: /실질금리|TIPS/, JGB10Y: /일본 국채|JGB/, KTB3Y: /국고채/, KTB10Y: /국고채/, WTI: /유가|원유|WTI|oil price|crude/i, BRENT: /유가|브렌트|Brent|crude/i, HENRYHUB: /천연가스|LNG|natural gas/i,
    KRXGOLD: /금값|금 가격|국제 금|gold price/i, XAUTKRW: /금값|금 가격|gold price/i, BTCKRW: /비트코인|bitcoin|BTC/i, ETHKRW: /이더리움|ethereum/i,
  };
  const RE_KO = { apt: "아파트", villa: "빌라", offi: "오피스텔" };
  const KIND_KO = { stock: "주식", etf: "ETF", px: "시세", re: "부동산" };
  const HZ = [["1d", "내일", "다음 거래일"], ["3d", "3일 뒤", "3거래일 뒤"], ["1w", "1주 뒤", "5거래일 뒤"], ["1m", "1달 뒤", "21거래일 뒤"], ["3m", "3개월 뒤", "3개월 뒤(달 통계)"]];
  const HZ_KO = Object.fromEntries(HZ.map(h => [h[0], h[1]]));
  const hzList = it => (it.kind === "re" ? ["3m"] : ["1d", "3d", "1w", "1m"]);

  // ── 숫자 ──
  const sgn = (v, d = 1) => (v == null || !isFinite(v) ? "–" : `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v).toFixed(d)}`);
  const chgTxt = (v, it) => (v == null ? "–" : isRate(it) ? `${sgn(v, 2)}%p` : `${sgn(v)}%`);
  const dirCls = v => (v > 0 ? "up" : v < 0 ? "down" : "flat");
  const fmtV = (v, it) => (v == null ? "–" : isRate(it) ? `${Number(v).toFixed(2)}%` : Math.abs(v) >= 1000 ? Math.round(v).toLocaleString() : Number(v).toLocaleString(undefined, { maximumFractionDigits: Math.abs(v) < 10 ? 3 : 2 }));
  const man = v => { if (v == null || !isFinite(v)) return "–"; const a = Math.round(v); if (a >= 1e4) { const e = Math.floor(a / 1e4), m = a % 1e4; return `${e}억${m ? ` ${m.toLocaleString()}만` : ""}`; } return `${a.toLocaleString()}만`; };
  const md = d => `${Number(String(d).slice(5, 7))}/${Number(String(d).slice(8, 10))}`;
  const kstDay = t => new Date(t + 9 * H).toISOString().slice(0, 10);
  const med = a => { const b = a.filter(Number.isFinite).sort((x, y) => x - y), n = b.length; return n ? (n % 2 ? b[(n - 1) / 2] : (b[n / 2 - 1] + b[n / 2]) / 2) : null; };
  function tradeDay(ts) {   // 받은 시각 → 거래일(평일 09:00 전·주말이면 마지막 평일) — live-quotes.js·서버와 같은 규칙
    const k = new Date(Date.parse(ts) + 9 * H), wd = k.getUTCDay(), mins = k.getUTCHours() * 60 + k.getUTCMinutes();
    let d = new Date(Date.UTC(k.getUTCFullYear(), k.getUTCMonth(), k.getUTCDate()));
    if (wd === 0 || wd === 6 || mins < 540) { do d = new Date(d.getTime() - DAY); while ([0, 6].includes(d.getUTCDay())); }
    return { day: d.toISOString().slice(0, 10), live: wd >= 1 && wd <= 5 && mins >= 540 && mins < 930 };
  }
  // 값 줄 → 숫자(최근 1년)
  function stats(pts, it) {
    if (!pts || pts.length < 2) return null;
    const rate = isRate(it), n = pts.length, last = pts[n - 1].v;
    const ch = k => (n > k ? (rate ? last - pts[n - 1 - k].v : (last / pts[n - 1 - k].v - 1) * 100) : null);
    const t1 = Date.parse(pts[n - 1].d) - 365 * DAY, y = pts.filter(p => Date.parse(p.d) >= t1);
    const lo = Math.min(...y.map(p => p.v)), hi = Math.max(...y.map(p => p.v));
    const dm = []; for (let i = Math.max(1, n - 61); i < n; i++) dm.push(rate ? Math.abs(pts[i].v - pts[i - 1].v) : Math.abs(pts[i].v / pts[i - 1].v - 1) * 100);
    const wk = isCoin(it) ? 7 : 5, mo = isCoin(it) ? 30 : 21;
    return { last, d: pts[n - 1].d, live: !!pts[n - 1].live, c1: ch(1), c5: ch(wk), c21: ch(mo), c1y: y.length > 1 ? (rate ? last - y[0].v : (last / y[0].v - 1) * 100) : null,
      pos: hi > lo ? Math.round((last - lo) / (hi - lo) * 100) : null, usual: med(dm), spark: y };
  }

  // 시·구 같은 종류 평당: 최근 3달 vs 1년 전 같은 3달(거래 수 가중) — 한 달 값은 팔린 집 구성에 많이 흔들려서
  function reTrend(mon) {
    if (!mon || mon.length < 13) return null;
    const w = xs => { const n = xs.reduce((t, x) => t + x.n, 0); return n ? xs.reduce((t, x) => t + x.v * x.n, 0) / n : null; };
    const a = w(mon.slice(-3)), b = w(mon.slice(-15, -12).length ? mon.slice(-15, -12) : mon.slice(0, 3));
    return a && b ? { pct: (a / b - 1) * 100, until: mon.at(-1).d, n3: mon.slice(-3).reduce((t, x) => t + x.n, 0) } : null;
  }
  const areaName = it => { const r = S.regions.get(it.meta?.sgg_cd) || ""; return `${r.split(" ").slice(1).join(" ") || r || "이 시·구"} ${RE_KO[it.meta?.re_kind] || ""}`.trim(); };

  // 🚦 신호 종합 — 지난 숫자와 AI 확률을 규칙으로 센 것(사라·팔라가 아님). 긍정/주의 신호 수로 4가지 중 하나.
  const VERDICT = {
    pos: { t: "긍정 신호 우세", i: "🟢", c: "v-pos" }, neg: { t: "주의 신호 우세", i: "🟠", c: "v-neg" },
    mix: { t: "신호 엇갈림", i: "🟡", c: "v-mix" }, thin: { t: "판단 근거 부족", i: "⚪", c: "v-thin" } };
  function signals(it) {
    const d = S.data.get(it.id) || {}, pos = [], neg = [], info = [];
    const fs = lastFc(it), fc = h => fs.find(f => f.horizon === h);
    const aiSig = (h, ko) => {
      const f = fc(h); if (!f) return;
      if (f.hold) info.push(`AI ${ko} 방향은 모르겠음 — 근거가 약해요`);
      else if (f.prob >= 55) (f.call === "up" ? pos : neg).push(`AI ${ko} 예측 ${f.call === "up" ? "▲ 상승" : "▼ 하락"} ${f.prob}% (${md(f.day)} 분석)`);
      else info.push(`AI ${ko} 예측은 반반에 가까워요 (${f.call === "up" ? "상승" : "하락"} ${f.prob}%)`);
    };
    if (it.kind === "re") {
      const p = d.place, t = reTrend(d.mon), jr = d.jr, kind = RE_KO[it.meta?.re_kind] || "집";
      if (p) {
        if (!p.trades_12m) neg.push(`이 집 최근 12개월 거래 0건 — 지금 시세를 알기 어렵고 되팔 때 시간이 걸릴 수 있어요`);
        else if (p.trades_12m <= 2) neg.push(`이 집 거래가 드물어요 (12개월 ${p.trades_12m}건)`);
        else if (p.trades_12m >= 6) pos.push(`이 집 거래가 꾸준해요 (12개월 ${p.trades_12m}건)`);
        else info.push(`이 집 12개월 거래 ${p.trades_12m}건`);
        if (p.build_year) { const age = new Date().getFullYear() - p.build_year; if (age >= 30) info.push(`준공 ${age}년 — 오래된 건물(재건축 기대와 노후 부담이 함께)`); else if (age <= 5) info.push(`준공 ${age}년 — 새 건물`); }
      }
      if (t) {
        if (t.pct >= 3) pos.push(`${areaName(it)} 전체 평당값이 1년 전보다 ${sgn(t.pct)}% (이 집이 아닌 지역 흐름)`);
        else if (t.pct <= -3) neg.push(`${areaName(it)} 전체 평당값이 1년 전보다 ${sgn(t.pct)}% (이 집이 아닌 지역 흐름)`);
        else info.push(`${areaName(it)} 전체 평당값은 1년 전과 비슷해요 (${sgn(t.pct)}%)`);
      }
      if (jr) {
        const r = Number(jr.ratio_med), s80 = Number(jr.share80);
        if (r >= 80) neg.push(`${areaName(it)} 전세가율 중간값 ${r.toFixed(0)}% — 깡통전세 위험이 높은 편`);
        else if (s80 >= 30) neg.push(`${areaName(it)} 집 중 ${s80.toFixed(0)}%가 전세가율 80% 넘음 — 깡통전세 주의`);
        else if (r && r < 60) info.push(`${areaName(it)} 전세가율 중간값 ${r.toFixed(0)}% — 낮은 편`);
        if (jr.chg_med != null && Number(jr.chg_med) <= -3) neg.push(`${areaName(it)} 같은 집 신규 전세값이 내리는 중 (${sgn(Number(jr.chg_med))}%)`);
      }
      aiSig("3m", "3개월");
    } else {
      const s = stats(d.pts, it);
      if (s) {
        const rate = isRate(it), mo = isCoin(it) ? 30 : 21, u = s.usual;
        if (rate) {
          info.push(`금리는 '좋고 나쁨'이 보는 사람마다 달라 방향 신호로 세지 않아요 — 1달 ${chgTxt(s.c21, it)}, 1년 ${chgTxt(s.c1y, it)}`);
        } else {
          const thr = u ? u * Math.sqrt(mo) * 0.5 : 2;
          if (s.c21 != null) { if (s.c21 > thr) pos.push(`최근 1달 오름세 (${chgTxt(s.c21, it)})`); else if (s.c21 < -thr) neg.push(`최근 1달 내림세 (${chgTxt(s.c21, it)})`); else info.push(`최근 1달은 보통 범위 안 (${chgTxt(s.c21, it)})`); }
          if (s.c1y != null) { if (s.c1y >= 15) pos.push(`1년 동안 ${chgTxt(s.c1y, it)} 오름`); else if (s.c1y <= -15) neg.push(`1년 동안 ${chgTxt(s.c1y, it)} 내림`); }
          if (s.pos != null) { if (s.pos >= 90) neg.push(`1년 중 가장 높은 쪽 (위치 ${s.pos}%) — 되돌림이 나올 수 있어요`); else if (s.pos <= 10) info.push(`1년 중 가장 낮은 쪽 (위치 ${s.pos}%) — 싸 보일 수도, 내림세가 이어질 수도`); }
          if (u != null) { if (u >= (isCoin(it) ? 4 : 2.5)) neg.push(`하루 흔들림이 큰 편 (보통 ±${u.toFixed(1)}%)`); else if (u <= 0.6) pos.push(`하루 흔들림이 작은 편 (보통 ±${u.toFixed(2)}%)`); }
        }
      }
      aiSig("1m", "1달"); aiSig("1w", "1주");
    }
    const nw = newsOf(it).length; if (nw) info.push(`최근 24시간 관련 소식 ${nw}건`);
    const sc = pos.length - neg.length, tot = pos.length + neg.length;
    const v = tot < 2 ? "thin" : sc >= 2 ? "pos" : sc <= -2 ? "neg" : "mix";
    return { v, ...VERDICT[v], pos, neg, info };
  }
  function verdictChip(g, big) {
    const c = el("span", `ct-verdict ${g.c}${big ? " big" : ""}`);
    c.append(el("b", null, `${g.i} ${g.t}`), el("small", null, ` 긍정 ${g.pos.length} · 주의 ${g.neg.length}`));
    return c;
  }
  function sigList(g) {
    const w = el("div", "ct-sigs");
    for (const [xs, cls, ic] of [[g.pos, "s-pos", "＋"], [g.neg, "s-neg", "！"], [g.info, "s-info", "·"]]) for (const t of xs) { const r = el("div", `ct-sig ${cls}`); r.append(el("i", null, ic), el("span", null, t)); w.append(r); }
    if (!w.children.length) w.append(el("small", "ct-muted", "아직 셀 신호가 없어요."));
    return w;
  }

  // ── 자료 ──
  let S = { items: null, data: new Map(), runs: [], fcs: [], names: new Map(), regions: new Map(), error: null, at: 0, loading: false };
  let sel = store.get("cartSel", null), runSel = store.get("cartRun", null), running = false, runErr = null;
  let addKind = store.get("cartKind", "stock"), picked = null;
  const noTable = e => /PGRST205|42P01|does not exist|Could not find the table/i.test(`${e?.code || ""} ${e?.message || ""}`);
  async function pages(q, n = 3) {
    const out = [];
    for (let off = 0; off < n * 1000; off += 1000) { const r = await q().range(off, off + 999); if (r.error) throw r.error; out.push(...(r.data || [])); if (!r.data || r.data.length < 1000) break; }
    return out;
  }
  async function seriesOf(it) {
    const since = kstDay(Date.now() - 400 * DAY);
    let pts = [];
    if (it.kind === "re") {
      const m = it.meta || {};
      const p = await db.from("re_places").select("name,build_year,trades,trades_12m,pyeong_12m,last_date,last_price,last_area").eq("kind", m.re_kind).eq("sgg_cd", m.sgg_cd).eq("umd_nm", m.umd_nm).eq("place_key", m.place_key).maybeSingle();
      const from = new Date(Date.now() + 9 * H); const f0 = new Date(Date.UTC(from.getUTCFullYear(), from.getUTCMonth() - 17, 1)).toISOString().slice(0, 10);
      const ms = await db.from("re_monthly_stats").select("ym,trades,median_price_m2").eq("kind", m.re_kind).eq("sgg_cd", m.sgg_cd).gte("ym", f0).order("ym");
      const last = new Date(Date.UTC(from.getUTCFullYear(), from.getUTCMonth() - 2, 1)).toISOString().slice(0, 10);
      const mon = (ms.data || []).filter(x => x.ym <= last && x.trades > 0).map(x => ({ d: x.ym, v: Number(x.median_price_m2) * 3.3058, n: x.trades }));
      const js = await db.from("re_jeonse_stats").select("day,ratio_med,share80,chg_med,places").eq("kind", m.re_kind).eq("sgg_cd", m.sgg_cd).order("day", { ascending: false }).limit(1);
      return { place: p.data || null, mon, jr: js.data?.[0] || null };
    }
    if (it.kind === "px") {
      if (HIST_PX.has(it.code)) { const r = await db.from("hist_series").select("d,c").eq("code", it.code).maybeSingle(); if (!r.error && r.data?.d?.length) pts = r.data.d.map((d, i) => ({ d: `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}`, v: Number(r.data.c[i]) })).filter(p => p.d >= since); }
      if (!pts.length) pts = (await pages(() => db.from("price_daily").select("ts,value").eq("symbol", it.code).gte("ts", since).order("ts"))).map(x => ({ d: String(x.ts).slice(0, 10), v: Number(x.value) }));
    } else {
      pts = (await pages(() => db.from("cart_prices").select("d,close").eq("code", it.code).gte("d", since).order("d"))).map(x => ({ d: String(x.d).slice(0, 10), v: Number(x.close) }));
      if (!pts.length) {   // 막 담아 아직 종가를 못 받았으면 사이트가 이미 가진 상위 종목·ETF 값으로
        const r = await db.from(it.kind === "etf" ? "etf_daily" : "stk_daily").select("d,close").eq("code", it.code).gte("d", since).order("d").limit(1000);
        pts = (r.data || []).map(x => ({ d: String(x.d).slice(0, 10), v: Number(x.close) }));
      }
    }
    pts = pts.filter(p => Number.isFinite(p.v) && (p.v > 0 || isRate(it)));
    const lq = (it.kind !== "px" || HIST_PX.has(it.code)) && globalThis.LIVEQ?.get ? LIVEQ.get(it.code) : null;
    if (lq?.price > 0 && lq.ts) { const t = tradeDay(lq.ts); if (!pts.length || t.day > pts.at(-1).d) pts.push({ d: t.day, v: Number(lq.price), live: true, open: t.live }); }
    return { pts };
  }
  async function load(force = false) {
    if (S.loading || (!force && S.items && Date.now() - S.at < 5 * 60e3)) { render(); return; }
    S.loading = true; S.error = null; render();
    try {
      const r = await db.from("cart_items").select("id,kind,code,name,meta,added_at").order("added_at").limit(MAX_CART);
      if (r.error) throw r.error;
      S.items = r.data || [];
      if (sel == null) sel = S.items.slice(0, MAX_PICK).map(x => x.id);
      sel = sel.filter(id => S.items.some(x => x.id === id));
      const [lp, rg, runs, fcs] = await Promise.all([
        S.names.size ? null : db.from("latest_prices").select("symbol,name_ko,unit"),
        S.regions.size ? null : db.from("re_regions").select("sgg_cd,sido,name"),
        db.from("cart_runs").select("id,at,day,items,note,dropped,cost_usd,model").order("at", { ascending: false }).limit(15),
        pages(() => db.from("cart_forecasts").select("id,run_id,day,made_at,kind,code,name,horizon,call,prob,exp_move,reason,flip,anchor,basis,unit,base_date,base_value,steps,target_date,target_value,move,band,outcome").order("made_at", { ascending: false }), 5)]);
      for (const x of lp?.data || []) S.names.set(x.symbol, x.name_ko);
      for (const x of rg?.data || []) S.regions.set(x.sgg_cd, `${x.sido.replace(/특별시|광역시|도$/, "")} ${x.name}`);
      S.runs = runs.data || []; S.fcs = fcs || [];
      // 2026-12-17 새 방식: 근거가 약하면 "모르겠음"(hold, 채점 뒤 outcome 3) + 80% 범위. 예전 방식은 무승부(2) — fc-rules.js 와 같은 셈
      for (const f of S.fcs) { f.v2 = Number(f.basis?.v) === 2; if (f.v2) f.hold = !!f.basis.hold; FCR.mark(f); f.range = f.v2 && f.basis.range != null ? Number(f.basis.range) : null; }
      if (globalThis.LIVEQ?.load) await LIVEQ.load().catch(() => {});
      const got = await Promise.all(S.items.map(it => seriesOf(it).catch(e => ({ error: e.message }))));
      S.items.forEach((it, i) => S.data.set(it.id, got[i]));
      S.at = Date.now();
    } catch (e) { S.error = e; }
    S.loading = false; render();
  }
  async function callFn(mode, params = {}, body = {}) {
    const token = (await db.auth.getSession()).data.session?.access_token;
    if (!token) throw new Error("로그인이 필요해요");
    const r = await fetch(`${SUPABASE_URL}/functions/v1/cart?mode=${mode}&${new URLSearchParams(params)}`, { method: "POST",
      headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || j.error) throw new Error(j.error || `서버 ${r.status}`);
    return j;
  }

  // 최근 24시간 관련 뉴스(화면이 받아 둔 items)
  const ETF_BRAND = /^(KODEX|TIGER|ACE|RISE|SOL|KBSTAR|HANARO|PLUS|KIWOOM|1Q|TIME|WON|BNK|ITF|KoAct|TRUSTON|UNICORN|마이다스|에셋플러스|파워|히어로즈|DAISHIN343|FOCUS|마이티)\s*/i;
  function newsOf(it) {
    const list = typeof items !== "undefined" && Array.isArray(items) ? items : [];
    const since = Date.now() - DAY, out = [];
    let test;
    if (it.kind === "px") test = t => !!NEWS_RE[it.code]?.test(t);
    else if (it.kind === "stock") { const n = it.name.replace(/\s/g, ""); test = t => n.length >= 2 && t.replace(/\s/g, "").includes(n); }
    else if (it.kind === "re") { const n = (it.name || "").replace(/\s/g, ""), dong = it.meta?.umd_nm; test = t => (n.length >= 3 && t.replace(/\s/g, "").includes(n)) || (dong && t.includes(dong) && /아파트|집값|부동산|재건축|재개발|전세|분양|빌라|오피스텔/.test(t)); }
    else {
      const th = (globalThis.ETFX?.THEMES || []).filter(t => t.etf?.test(it.name) && !(t.excl && t.excl.test(it.name))).map(t => t.id);
      const core = it.name.replace(ETF_BRAND, "").replace(/\(.*?\)|액티브|합성|레버리지|인버스|커버드콜/g, " ").trim();
      test = (t, n) => (th.length && globalThis.ETFX?.themesOf ? (ETFX.themesOf(n) || []).some(x => th.includes(x.id || x)) : false) || (core.length >= 4 && t.includes(core));
    }
    for (const n of list) {
      if (Date.parse(n.published_at) < since) continue;
      const t = `${n.title || ""} ${n.tr || ""}`;
      if (test(t, n)) out.push(n);
    }
    const rank = n => (/^\(유가\)|^\(코\)/.test(n.title) ? 0 : /[가-힣]/.test(n.title) ? 1 : 2);
    return out.sort((a, b) => rank(a) - rank(b) || Date.parse(b.published_at) - Date.parse(a.published_at));
  }
  const agoTxt = iso => { const m = Math.round((Date.now() - Date.parse(iso)) / 60e3); return m < 60 ? `${m}분 전` : `${Math.round(m / 60)}시간 전`; };

  // ── 작은 그림 ──
  function spark(pts, w = 120, h = 30) {
    const NS = "http://www.w3.org/2000/svg", svg = document.createElementNS(NS, "svg");
    svg.setAttribute("viewBox", `0 0 ${w} ${h}`); svg.setAttribute("class", "ct-spark");
    if (!pts || pts.length < 2) return svg;
    const vs = pts.map(p => p.v), lo = Math.min(...vs), hi = Math.max(...vs), sx = w / (pts.length - 1), sy = hi > lo ? (h - 4) / (hi - lo) : 0;
    const pl = document.createElementNS(NS, "polyline");
    pl.setAttribute("points", pts.map((p, i) => `${(i * sx).toFixed(1)},${(h - 2 - (p.v - lo) * sy).toFixed(1)}`).join(" "));
    pl.setAttribute("fill", "none"); pl.setAttribute("stroke", vs.at(-1) >= vs[0] ? "var(--up)" : "var(--down)"); pl.setAttribute("stroke-width", "1.5");
    svg.append(pl);
    return svg;
  }

  // ── 그리기 ──
  function render() {
    if (!onTab()) return;
    const keepY = panel.scrollTop, open = new Set([...panel.querySelectorAll("details[data-k][open]")].map(d => d.dataset.k));
    panel.replaceChildren();
    const hero = el("div", "ct-hero");
    hero.append(el("div", "ct-h", "🛒 상품담기 및 비교"),
      el("p", null, "주식·ETF·시세·부동산을 담아 두고 나란히 비교해요. 신호를 모아 보고, AI 에게 앞으로(내일~1달, 부동산 3개월)를 물어봐요."));
    if (S.items) {
      const g = S.fcs.filter(f => f.outcome === 0 || f.outcome === 1), h = g.filter(f => f.outcome === 1).length;
      const st = el("div", "ct-stats");
      for (const [n, t] of [[S.items.length, "담은 상품"], [`${sel.length}/${MAX_PICK}`, "체크"], [S.runs.length, "AI 분석"], [g.length ? `${Math.round(h / g.length * 100)}%` : "–", g.length ? `채점 ${g.length}번 적중률` : "채점 전"]]) { const b = el("div", "ct-stat"); b.append(el("b", null, String(n)), el("small", null, t)); st.append(b); }
      hero.append(st);
    }
    panel.append(hero);
    if (S.error) {
      panel.append(el("p", "ct-err", noTable(S.error) ? "표가 아직 없어요 — SQL(cart_setup.sql)을 먼저 실행해야 해요." : `불러오지 못했어요: ${S.error.message || S.error}`));
      return;
    }
    panel.append(addBox());
    if (!S.items) { panel.append(el("p", "empty", S.loading ? "불러오는 중…" : "")); return; }
    panel.append(cartBox());
    if (S.items.length) panel.append(signalBox(), compareBox(), aiBox());
    panel.append(resultBox(), scoreBox(),
      el("p", "ct-muted", "ⓘ 값: 금융위원회 공공데이터(주식·ETF 종가 — 다음 영업일 오후), 한국투자증권(당일 시세), 이 사이트가 모은 시세, 국토교통부 실거래. AI 예측의 방향은 과거로 시험한 계산식이 정하고(근거가 약하면 '모르겠음'), 투자 권유가 아니에요."));
    for (const d of panel.querySelectorAll("details[data-k]")) if (open.has(d.dataset.k)) d.open = true;
    panel.scrollTop = keepY;
  }

  // 담기: [주식·ETF | 시세 | 부동산] + 찾기
  let qText = "", reKind = store.get("cartReKind", "apt");
  function addBox() {
    const box = el("div", "ct-box ct-add");
    const top = el("div", "ct-row");
    top.append(el("span", "ct-sec", "＋ 담기"));
    const seg = el("div", "ct-seg");
    for (const [k, t] of [["stock", "📈 주식·ETF"], ["px", "💱 시세"], ["re", "🏠 부동산"]]) {
      const b = el("button", addKind === k ? "on" : null, t); b.type = "button";
      b.onclick = () => { addKind = k; store.set("cartKind", k); qText = ""; picked = null; render(); };
      seg.append(b);
    }
    top.append(seg);
    box.append(top);
    const full = (S.items?.length || 0) >= MAX_CART;
    if (full) { box.append(el("small", "ct-muted", `최대 ${MAX_CART}개까지 담을 수 있어요 — 하나를 빼고 담아 주세요.`)); return box; }
    const has = (kind, code) => S.items?.some(x => x.kind === kind && x.code === code);
    if (addKind === "px") {
      const q = el("input"); q.type = "search"; q.placeholder = "이름으로 거르기 (예: 환율, 금, 비트코인)"; q.value = qText;
      const list = el("div", "ct-pxlist");
      const draw = () => {
        list.replaceChildren();
        const f = qText.trim().toLowerCase();
        for (const [g, cs] of PX_GROUPS) {
          const row = el("div", "ct-pxg"); row.append(el("small", "ct-muted", g));
          let n = 0;
          for (const c of cs) {
            const name = (typeof SYM !== "undefined" && SYM[c]?.[0]) || S.names.get(c) || c;
            if (f && !`${name} ${c}`.toLowerCase().includes(f)) continue;
            const b = el("button", has("px", c) ? "in" : null, `${has("px", c) ? "✓ " : "＋ "}${name}`); b.type = "button"; b.disabled = has("px", c);
            b.onclick = () => add({ kind: "px", code: c, name });
            row.append(b); n++;
          }
          if (n) list.append(row);
        }
      };
      q.oninput = () => { qText = q.value; draw(); };
      draw();
      box.append(q, list);
      return box;
    }
    if (addKind === "re") {
      const ks = el("div", "ct-seg ct-seg-s");
      for (const [k, t] of Object.entries(RE_KO)) { const b = el("button", reKind === k ? "on" : null, t); b.type = "button"; b.onclick = () => { reKind = k; store.set("cartReKind", k); picked = null; render(); }; ks.append(b); }
      box.append(ks);
    }
    const q = el("input"); q.type = "search"; q.value = qText;
    q.placeholder = addKind === "stock" ? "종목·ETF 이름이나 6자리 코드 (예: 삼성전자, 360750)" : "단지·건물 이름 (예: 메가트리아, 헬리오시티)";
    const res = el("div", "ct-res");
    let t = null, seq = 0;
    const go = () => {
      clearTimeout(t);
      const v = q.value.trim().replace(/[%_,()]/g, " "); qText = q.value;
      if (v.replace(/\s/g, "").length < (addKind === "stock" ? 1 : 2)) { res.replaceChildren(); return; }
      t = setTimeout(async () => {
        const my = ++seq;
        res.replaceChildren(el("small", "ct-muted", "찾는 중…"));
        try {
          if (addKind === "stock") {
            const j = await callFn("search", { q: v });
            if (my !== seq) return;
            res.replaceChildren();
            if (!j.items?.length) res.append(el("small", "ct-muted", "못 찾았어요 — 이름 일부만 넣어 보세요(최근 7일 거래된 종목·ETF)."));
            for (const it of j.items || []) {
              const k = it.kind, inn = has(k, it.code);
              const b = el("button", inn ? "in" : null); b.type = "button"; b.disabled = inn;
              b.append(el("b", null, `${inn ? "✓ " : "＋ "}${it.name}`), el("small", null, ` ${it.code} · ${it.kind === "etf" ? "ETF" : it.market} · ${Number(it.close).toLocaleString()}원 (${md(it.d)})`));
              b.onclick = () => add({ kind: k, code: it.code, name: it.name, meta: { market: it.market } });
              res.append(b);
            }
          } else {
            const pat = `%${v.replace(/\s+/g, "").split("").join("%")}%`;
            const r = await db.from("re_places").select("kind,sgg_cd,umd_nm,place_key,name,build_year,trades,trades_12m,pyeong_12m").eq("kind", reKind).ilike("name", pat).order("trades", { ascending: false }).limit(30);
            if (my !== seq) return;
            res.replaceChildren();
            if (r.error) throw r.error;
            if (!r.data?.length) res.append(el("small", "ct-muted", "못 찾았어요 — 이름 일부만 넣어 보세요. 실거래가 없던 집은 목록에 없어요."));
            for (const p of r.data || []) {
              const code = `${p.kind}|${p.sgg_cd}|${p.umd_nm}|${p.place_key}`, inn = has("re", code);
              const b = el("button", inn ? "in" : null); b.type = "button"; b.disabled = inn;
              b.append(el("b", null, `${inn ? "✓ " : "＋ "}${p.name || p.place_key}`), el("small", null, ` ${S.regions.get(p.sgg_cd) || p.sgg_cd} ${p.umd_nm}${p.build_year ? ` · ${p.build_year}년` : ""} · 12개월 거래 ${p.trades_12m}건${p.pyeong_12m ? ` · 평당 ${man(p.pyeong_12m)}` : ""}`));
              b.onclick = () => add({ kind: "re", code, name: `${p.name || p.place_key}`, meta: { re_kind: p.kind, sgg_cd: p.sgg_cd, umd_nm: p.umd_nm, place_key: p.place_key, area: null } });
              res.append(b);
            }
          }
        } catch (e) { if (my === seq) res.replaceChildren(el("small", "ct-err", `찾지 못했어요: ${e.message}`)); }
      }, 350);
    };
    q.oninput = go;
    box.append(q, res);
    if (qText) setTimeout(go, 0);
    return box;
  }
  let addMsg = null;
  async function add(row) {
    const r = await db.from("cart_items").insert(row).select("id").maybeSingle();
    if (r.error) { addMsg = { at: Date.now(), t: /23505|duplicate/.test(`${r.error.code} ${r.error.message}`) ? "이미 담겨 있어요." : `담지 못했어요: ${r.error.message}` }; render(); return; }
    addMsg = { at: Date.now(), ok: true, t: `🛒 ${row.name} 담았어요.` };
    if (r.data?.id && sel.length < MAX_PICK) { sel.push(r.data.id); store.set("cartSel", sel); }
    await load(true);
    if (row.kind === "stock" || row.kind === "etf") callFn("refresh", { codes: row.code }).then(() => load(true)).catch(() => {});   // 3년 종가 받기(처음 몇 초)
  }
  async function remove(it) {
    if (!confirm(`장바구니에서 "${it.name}"을(를) 뺄까요?\n(지난 AI 예측·채점 기록은 남아요)`)) return;
    const r = await db.from("cart_items").delete().eq("id", it.id);
    if (r.error) { alert(`빼지 못했어요: ${r.error.message}`); return; }
    sel = sel.filter(x => x !== it.id); store.set("cartSel", sel);
    load(true);
  }

  // 장바구니 카드
  function cartBox() {
    const box = el("div", "ct-box");
    const head = el("div", "ct-row");
    head.append(el("span", "ct-sec", `🛒 장바구니 ${S.items.length}개`), el("small", "ct-muted", `체크한 것 ${sel.length}/${MAX_PICK} — 신호·비교·AI 분석 대상`));
    box.append(head);
    if (addMsg && Date.now() - addMsg.at < 8000) box.append(el("small", addMsg.ok ? "ct-ok" : "ct-err", addMsg.t));
    if (!S.items.length) { box.append(el("p", "ct-muted", "아직 비어 있어요. 위 [＋ 담기]에서 주식·ETF·시세·부동산을 담아 보세요.")); return box; }
    const list = el("div", "ct-cards");
    for (const it of S.items) {
      const d = S.data.get(it.id) || {}, on = sel.includes(it.id);
      const c = el("div", `ct-card${on ? " on" : ""}`);
      const cb = el("input"); cb.type = "checkbox"; cb.checked = on; cb.title = "비교·AI 분석에 넣기";
      cb.onchange = () => {
        if (cb.checked) { if (sel.length >= MAX_PICK) { cb.checked = false; alert(`한 번에 ${MAX_PICK}개까지 고를 수 있어요.`); return; } sel.push(it.id); } else sel = sel.filter(x => x !== it.id);
        store.set("cartSel", sel); render();
      };
      const x = el("button", "ct-x", "✕"); x.type = "button"; x.title = "장바구니에서 빼기"; x.onclick = () => remove(it);
      const top = el("div", "ct-ctop"), nm = el("div", "ct-nm");
      nm.append(el("b", null, it.name), el("small", "ct-tag", it.kind === "re" ? RE_KO[it.meta?.re_kind] || "부동산" : KIND_KO[it.kind]));
      top.append(cb, nm, x);
      c.classList.add(`k-${it.kind === "re" ? "re" : it.kind}`);
      c.append(top);
      { const g = signals(it), dd = el("details", "ct-sigd"); dd.dataset.k = `s${it.id}`;
        const sm = el("summary"); sm.append(verdictChip(g)); dd.append(sm, sigList(g)); c.append(dd); }
      if (it.kind === "re") {
        const p = d.place, m = it.meta || {};
        c.append(el("small", "ct-muted", `${S.regions.get(m.sgg_cd) || m.sgg_cd} ${m.umd_nm}${p?.build_year ? ` · ${p.build_year}년` : ""}`));
        const v = el("div", "ct-val");
        v.append(el("b", null, p?.pyeong_12m ? `평당 ${man(p.pyeong_12m)}` : "최근 1년 거래 없음"));
        c.append(v);
        const mine = el("div", "ct-mine");
        mine.append(el("small", "ct-lab", "🏠 이 집"), el("span", null, p ? `12개월 거래 ${p.trades_12m}건 · 3년 ${p.trades ?? "–"}건` : "거래 기록 없음"));
        if (p?.last_date && p.last_price) mine.append(el("small", "ct-muted", `마지막 거래 ${String(p.last_date).slice(0, 7).replace("-", "년 ")}월 · ${man(Number(p.last_price))}원${p.last_area ? ` (전용 ${Number(p.last_area).toFixed(0)}㎡)` : ""}`));
        c.append(mine);
        const mon = d.mon || [], t = reTrend(mon);
        if (t) {
          const rg = el("div", "ct-mine ct-region");
          rg.append(el("small", "ct-lab", `📍 ${areaName(it)} 전체 (이 집 아님)`),
            el("span", null, `평당 중간값 1년 전 대비 `), el("b", dirCls(t.pct), `${sgn(t.pct)}%`),
            el("small", "ct-muted", ` · 최근 3달 거래 ${t.n3.toLocaleString()}건 · ${t.until.slice(2, 7).replace("-", "년 ")}월까지`), spark(mon));
          c.append(rg);
        }
      } else {
        const s = stats(d.pts, it);
        if (d.error) c.append(el("small", "ct-err", `값을 못 읽었어요: ${d.error}`));
        else if (!s) c.append(el("small", "ct-muted", "값을 받는 중이에요(처음 담으면 몇 초 걸려요)."));
        else {
          const v = el("div", "ct-val");
          v.append(el("b", null, fmtV(s.last, it)), el("span", dirCls(s.c1), ` ${chgTxt(s.c1, it)}`), el("small", s.live ? "ct-live" : "ct-muted", ` ${s.live ? "📡 " : ""}${md(s.d)}${s.live ? " 당일" : ""}`));
          c.append(v, spark(s.spark));
        }
      }
      const nw = newsOf(it);
      if (nw.length) {
        const dd = el("details"); dd.dataset.k = `n${it.id}`;
        dd.append(el("summary", null, `📰 최근 24시간 소식 ${nw.length}건`));
        for (const n of nw.slice(0, 5)) { const a = el("a", null, n.tr || n.title); a.href = "#"; a.onclick = e => { e.preventDefault(); if (typeof openItem === "function") { showTab("news"); openItem(n); } }; const li = el("div", "ct-news"); li.append(a, el("small", "ct-muted", ` ${n.source_name} · ${agoTxt(n.published_at)}`)); dd.append(li); }
        c.append(dd);
      }
      const lf = lastFc(it);
      if (lf.length) c.append(fcStrip(lf, it, true));
      list.append(c);
    }
    box.append(list);
    return box;
  }
  // 이 상품의 가장 최근 예측(분석 한 번 것)
  function lastFc(it) {
    const xs = S.fcs.filter(f => f.kind === it.kind && f.code === it.code);
    if (!xs.length) return [];
    const rid = xs[0].run_id;
    return xs.filter(f => f.run_id === rid);
  }
  const fcTxt = f => (f.hold ? "🤷 모르겠음" : `${f.call === "up" ? "▲ 상승" : "▼ 하락"} ${f.prob}%`);
  function fcCell(f, it) {
    const c = el("div", `ct-fc ${f.call}`);
    if (f.hold) c.className = "ct-fc";
    c.append(el("small", "ct-muted", HZ_KO[f.horizon] || f.horizon), el("b", null, fcTxt(f)));
    if (f.range != null) c.append(el("small", "ct-muted", `80% 범위 ${FCR.rangeTxt(f.range, f.unit)}`));
    if (f.exp_move != null) c.append(el("small", null, `예상 ${f.unit === "%p" ? `${sgn(Number(f.exp_move), 2)}%p` : `${sgn(Number(f.exp_move))}%`}`));
    if (f.outcome === 3) c.append(el("small", "ct-muted", `결과 ${f.unit === "%p" ? `${sgn(Number(f.move), 2)}%p` : `${sgn(Number(f.move))}%`}${f.inR == null ? "" : f.inR ? " · 범위 안" : " · 범위 밖"}`));
    else if (f.outcome === 2) c.append(el("small", "ct-muted", `🤝 무승부 — 작은 움직임 (${f.unit === "%p" ? `${sgn(Number(f.move), 2)}%p` : `${sgn(Number(f.move))}%`})`));
    else if (f.outcome != null) c.append(el("small", f.outcome ? "ct-hit" : "ct-miss", `${f.outcome ? "✅ 맞음" : "❌ 틀림"} (${f.unit === "%p" ? `${sgn(Number(f.move), 2)}%p` : `${sgn(Number(f.move))}%`})`));
    else c.append(el("small", "ct-muted", "채점 전"));
    return c;
  }
  function fcStrip(fs, it, small) {
    const order = hzList(it), w = el("div", `ct-fcs${small ? " small" : ""}`);
    if (small) w.append(el("small", "ct-muted", `🔮 ${md(fs[0].day)} AI 예측`));
    const row = el("div", "ct-fcrow");
    for (const h of order) { const f = fs.find(x => x.horizon === h); if (f) row.append(fcCell(f, it)); }
    w.append(row);
    return w;
  }

  // 🚦 신호 종합(체크한 것)
  function signalBox() {
    const its = S.items.filter(x => sel.includes(x.id));
    const box = el("details", "ct-box ct-sigbox"); box.dataset.k = "sig"; box.open = store.get("cartSigOpen", true);
    box.ontoggle = () => store.set("cartSigOpen", box.open);
    const sm = el("summary"); sm.append(el("span", "ct-sec", "🚦 신호 종합"), el("small", "ct-muted", ` 체크한 ${its.length}개`)); box.append(sm);
    if (!its.length) { box.append(el("p", "ct-muted", "카드의 네모 칸을 체크하면 여기서 신호를 모아 봐요.")); return box; }
    const ORDER = { pos: 0, mix: 1, neg: 2, thin: 3 };
    const rows = its.map(it => ({ it, g: signals(it) })).sort((a, b) => ORDER[a.g.v] - ORDER[b.g.v] || (b.g.pos.length - b.g.neg.length) - (a.g.pos.length - a.g.neg.length));
    const cnt = { pos: 0, mix: 0, neg: 0, thin: 0 }; for (const r of rows) cnt[r.g.v]++;
    const bar = el("div", "ct-sigbar");
    for (const k of ["pos", "mix", "neg", "thin"]) if (cnt[k]) { const b = el("span", VERDICT[k].c); b.style.flex = String(cnt[k]); b.title = `${VERDICT[k].t} ${cnt[k]}개`; b.textContent = `${VERDICT[k].i} ${cnt[k]}`; bar.append(b); }
    box.append(bar);
    for (const { it, g } of rows) {
      const r = el("details", `ct-sigrow ${g.c}`); r.dataset.k = `sr${it.id}`;
      const s = el("summary"); s.append(el("b", null, it.name), el("small", "ct-tag", it.kind === "re" ? RE_KO[it.meta?.re_kind] || "부동산" : KIND_KO[it.kind]), verdictChip(g));
      const top = [...g.pos.slice(0, 1).map(t => `＋ ${t}`), ...g.neg.slice(0, 1).map(t => `！ ${t}`)];
      r.append(s);
      if (top.length) s.append(el("small", "ct-muted ct-sigtop", top.join("   ")));
      r.append(sigList(g));
      box.append(r);
    }
    box.append(el("small", "ct-muted", "🟢 긍정 신호가 주의 신호보다 2개 이상 많음 · 🟠 주의 신호가 2개 이상 많음 · 🟡 비슷함 · ⚪ 셀 신호가 2개 미만. 오름세·흔들림·1년 위치·AI 확률(55% 이상만)·거래 수·지역 전세가율을 규칙으로 센 거예요. 사라·팔라는 뜻이 아니고 투자 자문이 아니에요 — 결정 전에는 전문가와 확인하세요."));
    return box;
  }

  // 비교 표(체크한 것)
  function compareBox() {
    const its = S.items.filter(x => sel.includes(x.id) && x.kind !== "re");
    const res = S.items.filter(x => sel.includes(x.id) && x.kind === "re");
    const box = el("details", "ct-box"); box.dataset.k = "cmp"; box.open = store.get("cartCmpOpen", true);
    box.ontoggle = () => store.set("cartCmpOpen", box.open);
    { const sm = el("summary"); sm.append(el("span", "ct-sec", "📊 나란히 비교"), el("small", "ct-muted", ` 체크한 ${its.length + res.length}개`)); box.append(sm); }
    if (!its.length && !res.length) { box.append(el("p", "ct-muted", "카드의 네모 칸을 체크하면 여기서 나란히 비교해요.")); return box; }
    if (its.length) {
      const wrap = el("div", "ct-tw"), t = el("table", "ct-table");
      const hr = t.createTHead().insertRow();
      for (const h of ["상품", "지금 값", "하루", "1주", "1달", "1년", "보통 하루 움직임", "1년 중 위치"]) hr.append(el("th", null, h));
      const tb = t.createTBody();
      const ss = its.map(it => stats(S.data.get(it.id)?.pts, it));
      its.forEach((it, i) => {
        const s = ss[i], r = tb.insertRow();
        r.append(el("th", null, it.name));
        if (!s) { const td = el("td", "ct-muted", "값 없음"); td.colSpan = 7; r.append(td); return; }
        r.append(el("td", null, fmtV(s.last, it)));
        for (const v of [s.c1, s.c5, s.c21, s.c1y]) r.append(el("td", dirCls(v), chgTxt(v, it)));
        r.append(el("td", null, s.usual == null ? "–" : isRate(it) ? `±${s.usual.toFixed(2)}%p` : `±${s.usual.toFixed(2)}%`));
        const pos = el("td"); if (s.pos != null) { const bar = el("span", "ct-pos"); const dot = el("i"); dot.style.left = `${s.pos}%`; bar.append(dot); pos.append(bar, el("small", null, ` ${s.pos}%`)); } else pos.textContent = "–"; r.append(pos);
      });
      wrap.append(t); box.append(wrap);
      // 한 줄 정리
      const ok = its.map((it, i) => ({ it, s: ss[i] })).filter(x => x.s && !isRate(x.it));
      if (ok.length >= 2) {
        const best = ok.reduce((a, b) => (b.s.c1y ?? -1e9) > (a.s.c1y ?? -1e9) ? b : a), calm = ok.reduce((a, b) => (b.s.usual ?? 1e9) < (a.s.usual ?? 1e9) ? b : a), wild = ok.reduce((a, b) => (b.s.usual ?? -1) > (a.s.usual ?? -1) ? b : a);
        const lines = [];
        if (best.s.c1y != null) lines.push(`1년 동안 가장 많이 오른 건 ${best.it.name}(${sgn(best.s.c1y)}%)`);
        if (calm !== wild) lines.push(`하루 흔들림은 ${calm.it.name}(±${calm.s.usual.toFixed(2)}%)이 가장 작고 ${wild.it.name}(±${wild.s.usual.toFixed(2)}%)이 가장 커요`);
        box.append(el("p", "ct-sum", `🧾 ${lines.join(", ")}.`));
      }
      box.append(el("small", "ct-muted", "하루·1주·1달은 거래일 기준(코인은 1·7·30일), 금리는 %p. '보통 하루 움직임' = 최근 약 3달 하루 등락 크기의 중간값, '1년 중 위치' = 1년 최저 0% ~ 최고 100%."));
    }
    for (const it of res) {
      const d = S.data.get(it.id) || {}, p = d.place;
      const t = reTrend(d.mon);
      box.append(el("p", "ct-sum", `🏠 ${it.name}: 이 집 ${p?.pyeong_12m ? `평당 ${man(p.pyeong_12m)}, 12개월 거래 ${p.trades_12m}건` : `최근 12개월 거래 없음${p?.last_date ? `(마지막 ${String(p.last_date).slice(0, 7)} ${man(Number(p.last_price))}원)` : ""}`}${t ? ` · ${areaName(it)} 전체 평당 1년 ${sgn(t.pct)}%` : ""} — 부동산은 달 단위 통계라 표 대신 따로 봐요.`));
    }
    return box;
  }

  // AI 분석 단추
  function aiBox() {
    const box = el("div", "ct-box ct-ai");
    const n = sel.length;
    const b = el("button", "ct-go", running ? "🤖 분석 중… (1~2분 걸려요)" : `🤖 체크한 ${n}개 AI 분석·예측`); b.type = "button";
    b.disabled = running || !n;
    b.onclick = runAi;
    box.append(b, el("small", "ct-muted", "상품마다 지금 상태 + 내일·3일 뒤 방향(뚜렷할 때만)과 1주·1달까지의 범위(부동산은 3개월). 한 번에 약 100~300원(API 비용), 다른 AI 기능과 합쳐 하루 횟수 제한(회원은 하루 5번). 결과는 저장돼 기한이 지나면 자동 채점돼요."));
    if (runErr) box.append(el("small", "ct-err", runErr));
    return box;
  }
  async function runAi() {
    if (running || !sel.length) return;
    running = true; runErr = null; render();
    try {
      const news = {};
      for (const id of sel) { const it = S.items.find(x => x.id === id); if (it) news[id] = newsOf(it).slice(0, 4).map(n => ({ t: n.title, s: n.source_name, ago: agoTxt(n.published_at) })); }
      const j = await callFn("run", {}, { picks: sel, news });
      runSel = j.run_id; store.set("cartRun", runSel);
    } catch (e) { runErr = `분석하지 못했어요: ${e.message}`; }
    running = false;
    await load(true);
    panel.querySelector(".ct-result")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  // AI 결과(고른 회차)
  function resultBox() {
    const box = el("div", "ct-box ct-result");
    if (!S.runs.length) { box.append(el("span", "ct-sec", "🤖 AI 분석 결과"), el("p", "ct-muted", "아직 분석한 적이 없어요. 상품을 체크하고 [🤖 AI 분석·예측]을 눌러 보세요.")); return box; }
    const run = S.runs.find(r => r.id === runSel) || S.runs[0], note = run.note || {};
    const head = el("div", "ct-row");
    head.append(el("span", "ct-sec", "🤖 AI 분석 결과"));
    if (S.runs.length > 1) {
      const s = el("select");
      for (const r of S.runs) { const o = el("option", null, `${md(r.day)} ${new Date(Date.parse(r.at) + 9 * H).toISOString().slice(11, 16)} · ${(r.items || []).map(x => x.name).slice(0, 3).join(", ")}${(r.items || []).length > 3 ? " 외" : ""}`); o.value = r.id; if (r.id === run.id) o.selected = true; s.append(o); }
      s.onchange = () => { runSel = Number(s.value); store.set("cartRun", runSel); render(); };
      head.append(s);
    }
    box.append(head);
    if (note.headline?.text) box.append(el("p", "ct-hl", note.headline.text));
    if (note.overview?.text) box.append(el("p", null, note.overview.text));
    box.append(el("small", "ct-muted", "읽는 법: \"▲ 상승 65%\" = 비슷한 날 100번이면 65번꼴로 올랐다는 뜻(0.65배 오른다는 뜻 아님). 근거가 약하면 \"모르겠음\"이라고 하고 범위만 보여 줘요. 주식의 '내일' 방향은 밤사이 미국 시장을 보고 정해서, 아침 7시~장 열리기 전에 분석하면 가장 잘 나와요(장중·저녁엔 대부분 모르겠음)."));
    const fcs = S.fcs.filter(f => f.run_id === run.id), facts = new Map();
    for (const it of run.items || []) {
      const card = el("div", "ct-rcard");
      const rh = el("div", "ct-nm"); rh.append(el("b", "ct-rname", it.name), el("small", "ct-tag", KIND_KO[it.kind])); card.append(rh);
      card.classList.add(`k-${it.kind}`);
      const sum = (note.items || []).find(x => x.key === it.key);
      if (sum) card.append(el("p", null, sum.text));
      const mine = fcs.filter(f => f.kind === it.kind && f.code === it.code);
      if (mine.length) {
        card.append(fcStrip(mine, it, false));
        const dd = el("details"); dd.dataset.k = `w${run.id}${it.key}`;
        dd.append(el("summary", null, "왜 이렇게 봤나 · 틀리는 경우 · 과거 근거"));
        for (const h of hzList(it)) {
          const f = mine.find(x => x.horizon === h); if (!f) continue;
          const b = el("div", "ct-why");
          b.append(el("b", null, `${HZ.find(x => x[0] === h)?.[2] || h}: ${fcTxt(f)}`));
          if (f.reason) b.append(el("div", null, f.reason));
          if (f.flip) b.append(el("div", "ct-muted", `↩ 틀리게 되는 경우: ${f.flip}`));
          const bs = f.basis, sim = bs?.similar;
          if (sim?.n) b.append(el("small", "ct-muted", `📊 과거 ${bs.years ? `${bs.years}년` : ""}, ${bs.from || "전체 기간"}: ${sim.n}번 중 ${sim.up ?? Math.round(sim.n * sim.up_pct / 100)}번 상승(${sim.up_pct}%)${sim.median_pct != null ? `, 중간값 ${sgn(Number(sim.median_pct))}%` : ""}`));
          else if (f.v2 && f.basis.proof?.hit) b.append(el("small", "ct-muted", `🧪 ${f.basis.proof.own ? `이 종목의 최근 1년으로 시험: 방향을 말한 ${f.basis.proof.n}번 중 ${f.basis.proof.hit}% 맞음` : `지난 시험: 이 정도로 뚜렷한 날 100번 중 ${f.basis.proof.hit}번꼴로 맞음`}`));
          else if (f.v2) { /* 모르겠음 — 근거 없음 */ }
          else if (f.anchor == null) b.append(el("small", "ct-muted", "📊 과거 통계 없음(자료가 짧거나 금리·부동산) — 확률을 낮게 잡았어요."));
          b.append(el("small", "ct-muted", `기준: ${f.base_value == null ? "그날 종가(들어오면 채움)" : f.kind === "re" ? `시·구 ㎡당 중간값 ${Math.round(Number(f.base_value)).toLocaleString()}만원` : fmtV(Number(f.base_value), f)} · ${f.kind === "re" ? String(f.base_date).slice(0, 7) : md(f.base_date)}`));
          dd.append(b);
        }
        card.append(dd);
      } else card.append(el("small", "ct-muted", it.kind === "re" ? "이 집은 시·구 월 통계가 없어 예측하지 않았어요." : "이 상품 예측은 검사에서 빠졌어요."));
      box.append(card);
    }
    if (note.compare?.length) { const c = el("div", "ct-list"); c.append(el("b", null, "⚖️ 나란히 보면")); for (const x of note.compare) c.append(el("div", null, `• ${x.text}`)); box.append(c); }
    if (note.watch?.length) { const c = el("div", "ct-list"); c.append(el("b", null, "👀 지켜볼 것")); for (const x of note.watch) c.append(el("div", null, `• ${x.text}`)); box.append(c); }
    const foot = [`확신 ${note.confidence || "–"}`, run.cost_usd != null ? `비용 약 $${Number(run.cost_usd).toFixed(3)}` : null, run.dropped?.length ? `검사에서 뺀 줄 ${run.dropped.length}개` : null].filter(Boolean).join(" · ");
    box.append(el("small", "ct-muted", `${note.caution ? `⚠ ${note.caution} · ` : ""}${foot}`));
    return box;
  }

  // 🎯 성적표
  function scoreBox() {
    const box = el("details", "ct-box"); box.dataset.k = "score";
    const U = FCR.dedupe(S.fcs, f => `${f.kind}|${f.code}`).rows;   // 같은 상품·기준일을 여러 번 분석한 것은 마지막 하나만
    const g = U.filter(f => f.outcome === 0 || f.outcome === 1), wait = U.filter(f => f.outcome == null), draws = U.filter(f => f.outcome === 2 || f.outcome === 3);
    const hits = g.filter(f => f.outcome === 1).length;
    { const sm = el("summary"); sm.append(el("span", "ct-sec", "🎯 AI 예측 성적표"), el("small", "ct-muted", ` ${g.length ? `${g.length}번 중 ${hits}번 맞음 (${Math.round(hits / g.length * 100)}%)` : "아직 채점된 예측 없음"}`)); box.append(sm); }
    if (!S.fcs.length) { box.append(el("p", "ct-muted", "예측이 쌓이면 기간마다 얼마나 맞았는지 보여 줘요(동전 던지기 50%와 비교).")); return box; }
    const t = el("table", "ct-table"), hr = t.createTHead().insertRow();
    for (const h of ["기간", "채점", "맞음", "맞은 비율", "무승부·모르겠음", "채점 기다림"]) hr.append(el("th", null, h));
    const tb = t.createTBody();
    for (const [h, ko] of HZ) {
      const gg = g.filter(f => f.horizon === h), ww = wait.filter(f => f.horizon === h), dd = draws.filter(f => f.horizon === h);
      if (!gg.length && !ww.length && !dd.length) continue;
      const hh = gg.filter(f => f.outcome === 1).length, r = tb.insertRow();
      r.append(el("th", null, ko), el("td", null, `${gg.length}번`), el("td", null, `${hh}번`), el("td", gg.length >= 10 ? (hh / gg.length > 0.5 ? "up" : "down") : "ct-muted", gg.length ? `${Math.round(hh / gg.length * 100)}%` : "–"), el("td", "ct-muted", `${dd.length}번`), el("td", null, `${ww.length}개`));
    }
    box.append(t);
    // 확률별
    const bands = [[50, 55], [55, 60], [60, 101]].map(([a, b]) => { const xs = g.filter(f => f.prob >= a && f.prob < b); return { a, b, n: xs.length, h: xs.filter(f => f.outcome === 1).length }; }).filter(x => x.n);
    if (bands.length) box.append(el("p", null, `말한 확률별: ${bands.map(x => `${x.a}${x.b > 100 ? "% 이상" : `~${x.b - 1}%`} → ${x.n}번 중 ${x.h}번(${Math.round(x.h / x.n * 100)}%)`).join(" · ")}`));
    box.append(el("small", "ct-muted", `모르겠음 = 근거가 약해 방향을 말하지 않은 것(맞음·틀림에서 뺌). 무승부(12/16 이전) = 실제 변화가 그 기간 보통 움직임의 절반도 안 돼 방향이 거의 우연으로 갈린 것 — 맞음·틀림에서 빼요. 30번 넘게 쌓여야 우연과 구별돼요. 같은 날 여러 상품이 함께 움직여서 실제로 따로 센 기회는 이보다 적어요. 채점은 매일 밤 9시 50분(공식 종가 기준, 부동산은 신고가 다 모인 달).`));
    return box;
  }

  globalThis.CARTTAB = { load, state: () => S, render, newsOf, stats };
  if (store.get("cartTab", false) || store.get("myTab", false)) { try { localStorage.removeItem("myTab"); } catch { /* 없음 */ } setTimeout(() => showTab("cart"), 0); }
  setInterval(() => { if (onTab() && !document.hidden && !running && Date.now() - S.at > 10 * 60e3) load(true); }, 60e3);

  const css = document.createElement("style");
  css.textContent = `
#side:not([data-tab="cart"]) #cart { display: none; }
#side[data-tab="cart"] > :not(.side-top):not(#cart) { display: none !important; }
#side[data-tab="cart"] #filterBtn { display: none; }
#cart { --ct-line: var(--line, #2a3340); --k-stock: #3b82f6; --k-etf: #8b5cf6; --k-px: #f59e0b; --k-re: #14b8a6; --ct-pos: #22c55e; --ct-neg: #f97316; --ct-mix: #eab308; --ct-thin: #94a3b8;
  padding: 10px 12px 18px; overflow-y: auto; overflow-x: hidden; display: grid; grid-template-columns: minmax(0, 1fr); gap: 12px; align-content: start; }
#cart .ct-box, #cart .ct-card, #cart .ct-rcard { min-width: 0; }
#cart, #cart * { word-break: keep-all; overflow-wrap: anywhere; }
.ct-muted { color: var(--muted); } small.ct-muted, .ct-muted small { font-size: 11.5px; }
.ct-err { color: #f87171; font-size: 12.5px; } .ct-ok { color: #34d399; font-size: 12.5px; font-weight: 700; }
/* 머리 */
.ct-hero { border-radius: 14px; padding: 14px 16px; display: grid; gap: 8px; color: #fff;
  background: linear-gradient(135deg, #4f46e5 0%, #7c3aed 55%, #0d9488 120%); box-shadow: 0 6px 18px rgba(79, 70, 229, .25); }
.ct-hero .ct-h { font-size: 20px; font-weight: 800; letter-spacing: -.2px; }
.ct-hero p { margin: 0; font-size: 13px; line-height: 1.55; opacity: .92; }
.ct-stats { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 6px; }
.ct-stat { background: rgba(255, 255, 255, .14); border: 1px solid rgba(255, 255, 255, .22); border-radius: 10px; padding: 6px 8px; display: grid; }
.ct-stat b { font-size: 17px; } .ct-stat small { font-size: 11px; opacity: .85; }
/* 칸 */
.ct-box { grid-template-columns: minmax(0, 1fr); background: var(--panel); border: 1px solid var(--ct-line); border-radius: 14px; padding: 12px 14px; display: grid; gap: 9px; box-shadow: 0 1px 0 rgba(255, 255, 255, .03), 0 4px 14px rgba(0, 0, 0, .12); }
details.ct-box > summary { cursor: pointer; list-style: none; display: flex; align-items: baseline; gap: 6px; flex-wrap: wrap; }
details.ct-box > summary::-webkit-details-marker { display: none; }
details.ct-box > summary::after { content: "▾"; margin-left: auto; color: var(--muted); transition: transform .15s; } details.ct-box:not([open]) > summary::after { transform: rotate(-90deg); }
.ct-sec { font-size: 15.5px; font-weight: 800; letter-spacing: -.2px; }
.ct-row { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; justify-content: space-between; }
.ct-seg { display: flex; gap: 4px; flex-wrap: wrap; background: var(--bg); border: 1px solid var(--ct-line); border-radius: 999px; padding: 3px; }
.ct-seg button, .ct-pxg button { border: 1px solid transparent; background: transparent; color: var(--text); border-radius: 999px; padding: 5px 12px; font-size: 13px; cursor: pointer; }
.ct-pxg button { border-color: var(--ct-line); }
.ct-seg button.on { background: linear-gradient(135deg, #6366f1, #8b5cf6); color: #fff; font-weight: 700; box-shadow: 0 2px 8px rgba(99, 102, 241, .35); }
.ct-seg-s { align-self: start; } .ct-seg-s button { padding: 3px 10px; font-size: 12.5px; }
.ct-add input[type=search] { width: 100%; box-sizing: border-box; padding: 10px 12px; border-radius: 10px; border: 1px solid var(--ct-line); background: var(--bg); color: var(--text); font-size: 14px; }
.ct-add input[type=search]:focus { outline: none; border-color: #8b5cf6; box-shadow: 0 0 0 3px rgba(139, 92, 246, .22); }
.ct-res { display: grid; gap: 5px; max-height: 300px; overflow-y: auto; }
.ct-res button { text-align: left; border: 1px solid var(--ct-line); background: transparent; color: var(--text); border-radius: 10px; padding: 7px 10px; cursor: pointer; }
.ct-res button small { color: var(--muted); }
.ct-res button:hover:not(:disabled), .ct-pxg button:hover:not(:disabled) { border-color: #8b5cf6; background: rgba(139, 92, 246, .08); }
.ct-res button.in, .ct-pxg button.in { opacity: .55; cursor: default; }
.ct-pxlist { display: grid; gap: 6px; } .ct-pxg { display: flex; flex-wrap: wrap; gap: 5px; align-items: center; } .ct-pxg > small { min-width: 70px; }
/* 장바구니 카드 — 종류마다 색 */
.ct-cards { display: grid; gap: 10px; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); }
.ct-card { --kc: #6366f1; position: relative; border: 1px solid var(--ct-line); border-radius: 12px; padding: 12px 12px 10px; display: grid; gap: 6px; align-content: start; overflow: hidden;
  background: linear-gradient(180deg, rgba(255, 255, 255, .035), transparent 60%), var(--panel); transition: transform .12s, box-shadow .12s, border-color .12s; }
.ct-card::before { content: ""; position: absolute; inset: 0 0 auto 0; height: 4px; background: var(--kc); }
.ct-card:hover { transform: translateY(-1px); box-shadow: 0 6px 16px rgba(0, 0, 0, .18); }
.ct-card.on { border-color: var(--kc); box-shadow: 0 0 0 1px var(--kc); }
.k-stock { --kc: var(--k-stock); } .k-etf { --kc: var(--k-etf); } .k-px { --kc: var(--k-px); } .k-re { --kc: var(--k-re); }
.ct-ctop { display: flex; gap: 8px; align-items: flex-start; } .ct-ctop input { margin-top: 3px; width: 17px; height: 17px; accent-color: var(--kc, var(--accent)); cursor: pointer; }
.ct-nm { flex: 1; display: flex; flex-wrap: wrap; gap: 6px; align-items: baseline; } .ct-nm b { font-size: 15px; }
.ct-tag { font-size: 11px; font-weight: 700; color: var(--kc, var(--muted)); border: 1px solid var(--kc, var(--ct-line)); border-radius: 999px; padding: 0 8px; background: rgba(127, 127, 127, .06); }
.ct-x { border: 0; background: transparent; color: var(--muted); cursor: pointer; font-size: 14px; padding: 0 2px; } .ct-x:hover { color: #f87171; }
.ct-val b { font-size: 21px; font-weight: 800; letter-spacing: -.3px; } .ct-val span { font-weight: 800; margin-left: 5px; font-size: 14px; }
.ct-live { color: #34d399; font-weight: 700; font-size: 11.5px; }
.ct-spark { width: 100%; height: 34px; display: block; }
.ct-mine { display: flex; flex-wrap: wrap; gap: 4px 6px; align-items: baseline; font-size: 13px; padding: 7px 9px; border-radius: 9px; background: rgba(127, 127, 127, .07); }
.ct-mine .ct-lab { width: 100%; font-weight: 800; font-size: 11.5px; color: var(--kc); }
.ct-region { background: transparent; border: 1px dashed var(--ct-line); } .ct-region .ct-lab { color: var(--muted); } .ct-region .ct-spark { width: 100%; }
.ct-card details summary, .ct-result details summary { cursor: pointer; font-size: 12.5px; color: var(--muted); }
.ct-news { font-size: 12.5px; padding: 2px 0; } .ct-news a { color: var(--text); }
#cart .up { color: var(--up); } #cart .down { color: var(--down); } #cart .flat { color: var(--muted); }
/* 신호 */
.ct-verdict { display: inline-flex; align-items: baseline; gap: 4px; border-radius: 999px; padding: 2px 10px; font-size: 12.5px; border: 1px solid var(--vc); background: var(--vb); color: var(--text); }
.ct-verdict b { color: var(--vc); } .ct-verdict small { color: var(--muted); font-size: 11px; }
.ct-verdict.big { font-size: 14px; padding: 4px 12px; }
.v-pos { --vc: var(--ct-pos); --vb: rgba(34, 197, 94, .12); } .v-neg { --vc: var(--ct-neg); --vb: rgba(249, 115, 22, .12); }
.v-mix { --vc: var(--ct-mix); --vb: rgba(234, 179, 8, .12); } .v-thin { --vc: var(--ct-thin); --vb: rgba(148, 163, 184, .1); }
.ct-card .ct-sigd > summary { list-style: none; color: var(--text); } .ct-card .ct-sigd > summary::-webkit-details-marker { display: none; }
.ct-sigs { display: grid; gap: 3px; margin-top: 6px; }
.ct-sig { display: flex; gap: 7px; font-size: 12.5px; line-height: 1.5; align-items: baseline; }
.ct-sig i { flex: none; width: 17px; height: 17px; border-radius: 50%; display: inline-grid; place-items: center; font-style: normal; font-weight: 900; font-size: 11px; color: #fff; }
.s-pos i { background: var(--ct-pos); } .s-neg i { background: var(--ct-neg); } .s-info i { background: transparent; color: var(--muted); border: 1px solid var(--ct-line); }
.s-info span { color: var(--muted); }
.ct-sigbar { display: flex; gap: 3px; border-radius: 999px; overflow: hidden; font-size: 12px; font-weight: 800; }
.ct-sigbar span { padding: 4px 10px; background: var(--vb); color: var(--vc); border: 1px solid var(--vc); border-radius: 999px; text-align: center; min-width: 46px; }
.ct-sigrow { border: 1px solid var(--ct-line); border-left: 4px solid var(--vc); border-radius: 10px; padding: 8px 10px; background: rgba(127, 127, 127, .03); }
.ct-sigrow > summary { cursor: pointer; display: flex; flex-wrap: wrap; gap: 6px; align-items: center; list-style: none; }
.ct-sigrow > summary::-webkit-details-marker { display: none; }
.ct-sigrow > summary > b { font-size: 14px; } .ct-sigrow > summary .ct-verdict { margin-left: auto; }
.ct-sigtop { width: 100%; }
/* 표 */
.ct-tw { overflow-x: auto; } .ct-table { border-collapse: collapse; font-size: 12.5px; width: 100%; white-space: nowrap; }
.ct-table th, .ct-table td { padding: 6px 8px; border-bottom: 1px solid var(--ct-line); text-align: right; } .ct-table th:first-child { text-align: left; } .ct-table thead th { color: var(--muted); font-weight: 600; }
.ct-table tbody tr:hover { background: rgba(127, 127, 127, .06); }
.ct-pos { display: inline-block; position: relative; width: 52px; height: 6px; border-radius: 3px; background: linear-gradient(90deg, var(--down), var(--muted), var(--up)); opacity: .8; vertical-align: middle; }
.ct-pos i { position: absolute; top: -3px; width: 4px; height: 12px; margin-left: -2px; background: var(--text); border-radius: 2px; }
.ct-sum { margin: 0; font-size: 13px; line-height: 1.55; padding: 8px 10px; border-radius: 9px; background: rgba(127, 127, 127, .07); }
/* AI */
.ct-ai { background: linear-gradient(135deg, rgba(99, 102, 241, .14), rgba(13, 148, 136, .08)), var(--panel); border-color: rgba(99, 102, 241, .45); }
.ct-go { font-size: 16px; font-weight: 800; padding: 13px 16px; border-radius: 12px; border: 0; color: #fff; cursor: pointer;
  background: linear-gradient(135deg, #6366f1, #8b5cf6 60%, #a855f7); box-shadow: 0 6px 18px rgba(99, 102, 241, .35); transition: transform .12s, box-shadow .12s; }
.ct-go:hover:not(:disabled) { transform: translateY(-1px); box-shadow: 0 8px 22px rgba(99, 102, 241, .45); } .ct-go:disabled { opacity: .55; cursor: default; box-shadow: none; }
.ct-result { border-color: rgba(139, 92, 246, .4); }
.ct-hl { font-size: 17px; font-weight: 800; margin: 0; padding: 10px 12px; border-radius: 10px; background: linear-gradient(90deg, rgba(139, 92, 246, .16), transparent); border-left: 4px solid #8b5cf6; }
.ct-rcard { --kc: #8b5cf6; border: 1px solid var(--ct-line); border-left: 4px solid var(--kc); border-radius: 10px; padding: 10px 12px; display: grid; gap: 6px; } .ct-rname { font-size: 15px; }
.ct-rcard p { margin: 0; font-size: 13.5px; line-height: 1.65; }
.ct-fcrow { display: grid; grid-template-columns: repeat(auto-fit, minmax(92px, 1fr)); gap: 6px; }
.ct-fc { border: 1px solid var(--ct-line); border-radius: 10px; padding: 6px 8px; display: grid; gap: 1px; background: rgba(127, 127, 127, .05); }
.ct-fc.up { background: color-mix(in srgb, var(--up) 12%, transparent); border-color: color-mix(in srgb, var(--up) 45%, transparent); }
.ct-fc.down { background: color-mix(in srgb, var(--down) 12%, transparent); border-color: color-mix(in srgb, var(--down) 45%, transparent); }
.ct-fc b { font-size: 14.5px; } .ct-fc.up b { color: var(--up); } .ct-fc.down b { color: var(--down); } .ct-fc small { font-size: 11.5px; }
.ct-fcs.small .ct-fcrow { grid-template-columns: repeat(auto-fit, minmax(54px, 1fr)); gap: 3px; } .ct-fcs.small .ct-fc { padding: 3px 5px; } .ct-fcs.small .ct-fc b { font-size: 12.5px; }
.ct-hit { color: #34d399; } .ct-miss { color: #f87171; }
.ct-why { display: grid; gap: 2px; font-size: 12.5px; padding: 6px 0; border-bottom: 1px dashed var(--ct-line); }
.ct-list { display: grid; gap: 4px; font-size: 13px; padding: 8px 10px; border-radius: 10px; background: rgba(127, 127, 127, .06); }
.ct-result select { max-width: 60%; background: var(--bg); color: var(--text); border: 1px solid var(--ct-line); border-radius: 8px; padding: 4px 8px; font-size: 12px; }
html[data-theme="light"] .ct-box { box-shadow: 0 1px 3px rgba(15, 23, 42, .06), 0 4px 14px rgba(15, 23, 42, .05); }
html[data-theme="light"] .ct-card { background: #fff; }
html[data-theme="light"] #cart { --ct-pos: #15803d; --ct-neg: #c2410c; --ct-mix: #a16207; --ct-thin: #64748b; }
@media (prefers-reduced-motion: reduce) { .ct-card, .ct-go { transition: none; } .ct-card:hover, .ct-go:hover { transform: none; } }
@media (max-width: 600px) { .ct-cards { grid-template-columns: 1fr; } .ct-seg button { padding: 4px 9px; font-size: 12.5px; } .ct-result select { max-width: 100%; }
  .ct-stats { grid-template-columns: repeat(2, minmax(0, 1fr)); } .ct-hero .ct-h { font-size: 18px; } .ct-sigrow > summary .ct-verdict { margin-left: 0; } }
`;
  document.head.append(css);
})();
