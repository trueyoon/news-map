// 📊 [비교] 탭 (사용자 2026-12-03 "세계 뉴스 지도에서 시세로 보고 있는 상품들을 사람들이 비교 분석할 수 있도록 탭을") — 최종 목표(세계 흐름 → 투자 상품 판단)의 한 갈래
// - list-sort.js 가 불러옴(index.html 수정 없음). 옆 칸 탭 줄에 [비교]를 붙이고 showTab 을 감쌈(반영 탭과 같은 방식, 기억 cmpTab·cmpItems·cmpPeriod)
// - 고르기: 최대 5개 — 지수(코스피·코스닥·코스피200) · 환율 · 금리 · 원자재·금 · 코인 + 종목(시총 상위 200) · ETF(뉴스 주제 61개) 이름 찾기
// - 자료(새로 받는 표 없음, SQL 없음): 지수·ETF = hist_series(10년, KIS) · 종목 = stk_daily(1년) · 그 밖 = price_daily(환율·금리·원자재 약 5~6달, 코스피 등 1년) · 종목·ETF 오늘 값 = live_quotes(LIVEQ)
// - 보여 주는 것: ① 기간 [1달|3달|6달|1년|3년] ② 처음을 100 으로 맞춘 선 그래프(금리는 % 가 아니라 %p 라 그래프 대신 표) ③ 표: 기간 수익률·보통 하루 움직임·가장 크게 빠졌던 폭·기간 중 위치·지금 값
//   ④ 같이 움직이는 정도(하루 움직임 상관계수, 겹치는 날 15일 이상) ⑤ 한눈에 정리(규칙 문장 — 가장 많이 오른 것·덜 흔들린 것·반대로 움직인 짝) ⑥ 최근 24시간 관련 뉴스 수·AI 예측(내일·1주·1달, AINOTE)
// - 🏠 부동산 지수(2026-12-03 사용자 "비교 탭에 부동산 지수도"): re_monthly_stats(매매)·re_rent_monthly(신규 전세) 시·구 ㎡당 중간값을 처음 3달 거래 수로 고정 가중한 달 값(평당), 신고 다 모인 달(이번·지난달 빼고)까지.
//   달 값이라 같이 움직이는 정도는 달 단위(8달 이상)로 셈, 흔들림은 "한 달" 기준이라 하루 값 상품과 비교에서 뺌
// - 투자 권유 아님(과거 움직임일 뿐 앞으로를 보장하지 않음) — 화면에 늘 적음
(() => {
  if (typeof db === "undefined" || typeof el !== "function" || typeof showTab !== "function" || typeof $ !== "function") return;
  const DAY = 864e5;
  const store = {
    get(k, d) { try { const v = JSON.parse(localStorage.getItem(k) || "null"); return v == null ? d : v; } catch { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* 기억 없음 */ } },
  };
  const lang = () => (typeof LANG === "string" ? LANG : "ko");
  const TX = {
    ko: { tab: "비교", head: "📊 상품 비교", pick: "비교할 상품 (최대 5개)", add: "＋ 상품 더하기", close: "닫기", search: "종목·ETF 이름 찾기 (예: 삼성전자, 반도체)", max: "5개까지 고를 수 있어요 — 하나를 빼고 더하세요.",
      loading: "불러오는 중…", none: "비교할 상품을 2개 이상 골라 주세요.", chart: "처음 값을 100 으로 맞춘 움직임", rateNote: "금리는 % 가 아니라 %p(포인트)로 움직여서 그래프 대신 표에서 봐요.",
      cols: ["상품", "지금 값", "기간 수익률", "보통 하루 움직임", "가장 크게 빠졌던 폭", "기간 중 위치", "최근 24시간 뉴스", "AI 예측"],
      corr: "같이 움직이는 정도 (하루 움직임 상관계수)", corrHow: "+1 에 가까우면 같이 오르내리고, 0 이면 따로, −1 에 가까우면 반대로 움직였다는 뜻. 겹치는 날이 15일 안 되면 –. 🏠 부동산이 끼면 달 단위(같은 달 8달 이상, 1년보다 긴 기간에서)로 셈.",
      sum: "🧾 한눈에 정리", warn: "⚠ 지난 움직임을 나란히 놓은 것이지 앞으로를 보장하지 않아요. 투자 권유가 아니에요.", from: d => `자료 ${d}부터` },
    en: { tab: "Compare", head: "📊 Compare", pick: "Items to compare (up to 5)", add: "+ Add item", close: "Close", search: "Search stocks/ETFs", max: "Up to 5 — remove one first.",
      loading: "Loading…", none: "Pick at least 2 items.", chart: "Moves indexed to 100 at start", rateNote: "Rates move in %p, so they are in the table instead of the chart.",
      cols: ["Item", "Now", "Return", "Usual daily move", "Max drawdown", "Position in period", "News (24h)", "AI forecast"],
      corr: "Move together? (correlation of daily moves)", corrHow: "+1 together, 0 unrelated, −1 opposite. – if fewer than 15 shared days.",
      sum: "🧾 Summary", warn: "⚠ Past moves side by side — no guarantee for the future. Not investment advice.", from: d => `data from ${d}` },
    ja: { tab: "比較", head: "📊 商品比較", pick: "比較する商品（最大5つ）", add: "＋ 商品を追加", close: "閉じる", search: "銘柄・ETF名を検索", max: "5つまでです。1つ外してから追加してください。",
      loading: "読み込み中…", none: "2つ以上選んでください。", chart: "最初を100とした動き", rateNote: "金利は%pで動くため、グラフではなく表で見ます。",
      cols: ["商品", "現在値", "期間騰落率", "普段の1日の動き", "最大下落幅", "期間内の位置", "24時間ニュース", "AI予測"],
      corr: "一緒に動く度合い（1日の動きの相関）", corrHow: "+1に近いほど一緒に、0は無関係、−1に近いほど逆に動いた。共通日が15日未満なら–。",
      sum: "🧾 まとめ", warn: "⚠ 過去の動きを並べたもので、将来を保証しません。投資の勧めではありません。", from: d => `データ ${d}から` },
  };
  const tx = k => (TX[lang()] || TX.ko)[k];
  const COLORS = ["#3b82f6", "#f97316", "#22c55e", "#a855f7", "#e11d48"], LETTERS = ["A", "B", "C", "D", "E"];
  const GROUPS = [
    ["📈 지수", ["KOSPI", "KOSDAQ", "KOSPI200"]],
    ["💱 환율", ["USDKRW", "JPYKRW", "CNYKRW", "EURKRW", "DXY_CALC"]],
    ["🏦 금리", ["UST10Y", "UST2Y", "KTB10Y", "KTB3Y", "JGB10Y"]],
    ["🛢 원자재·금", ["WTI", "BRENT", "HENRYHUB", "KRXGOLD", "XAUTKRW"]],
    ["🪙 코인", ["BTCKRW", "ETHKRW"]],
  ];
  // 🏠 부동산(달 값) — id re:종류:집:시도(11 서울·41 경기)
  const RE_ITEMS = [
    ["re:sale:apt:11", "서울 아파트"], ["re:sale:apt:41", "경기 아파트"], ["re:jeonse:apt:11", "서울 아파트 전세"], ["re:jeonse:apt:41", "경기 아파트 전세"],
    ["re:sale:villa:11", "서울 빌라"], ["re:sale:villa:41", "경기 빌라"], ["re:sale:offi:11", "서울 오피스텔"], ["re:sale:offi:41", "경기 오피스텔"],
  ];
  const RE_NAME = new Map(RE_ITEMS);
  const RE_KIND_RE = { apt: /아파트|집값|주택|부동산|재건축|매매/, villa: /빌라|다세대|연립/, offi: /오피스텔/ };
  const RE_AREA_RE = { 11: /서울|강남|수도권/, 41: /경기|수도권|분당|판교|동탄|수원|용인|고양|성남|화성/ };
  const HIST_IDX = new Set(["KOSPI", "KOSDAQ", "KOSPI200"]);
  const PERIODS = [[30, "1달"], [91, "3달"], [182, "6달"], [365, "1년"], [1095, "3년"]];
  // 최근 24시간 관련 뉴스: 시세 품목은 제목 낱말, 종목은 이름, ETF 는 뉴스 주제(ETFX.themesOf)
  const NEWS_RE = {
    KOSPI: /코스피|KOSPI/i, KOSDAQ: /코스닥|KOSDAQ/i, KOSPI200: /코스피\s?200|KOSPI\s?200/i, USDKRW: /환율|원\/달러|원·달러|원화 가치/, JPYKRW: /엔화|엔\/|원\/엔|yen/i, CNYKRW: /위안/,
    EURKRW: /유로화|원\/유로/, DXY_CALC: /달러\s?지수|달러 가치|dollar index/i, UST10Y: /미\s?국채|미국 국채|Treasury yield|10-year yield/i, UST2Y: /미\s?국채|2년물|2-year yield/i,
    KTB10Y: /국고채/, KTB3Y: /국고채/, JGB10Y: /일본 국채|JGB/, WTI: /유가|원유|WTI|oil price|crude/i, BRENT: /유가|브렌트|Brent|crude/i, HENRYHUB: /천연가스|LNG|natural gas/i,
    KRXGOLD: /금값|금 가격|국제 금|gold price/i, XAUTKRW: /금값|금 가격|gold price/i, BTCKRW: /비트코인|bitcoin|BTC/i, ETHKRW: /이더리움|ethereum/i,
  };
  // AI 예측이 있는 시세 품목(ai-brief 의 pid)
  const AI_PX = new Set(["USDKRW", "KOSPI", "KTB10Y", "UST10Y", "WTI", "KRXGOLD", "BTCKRW"]);

  let picks = store.get("cmpItems", ["px:KOSPI", "px:USDKRW", "px:KRXGOLD", "px:WTI", "px:BTCKRW"]);
  if (!Array.isArray(picks)) picks = [];
  picks = picks.slice(0, 5);
  let period = store.get("cmpPeriod", 91); if (!PERIODS.some(p => p[0] === period)) period = 91;

  // ── 탭·칸 ──
  for (const k of Object.keys(TX)) if (typeof T !== "undefined" && T[k]) T[k].tabCompare = TX[k].tab;
  const tabBtn = el("button", null, tx("tab"));
  tabBtn.id = "tabCompare"; tabBtn.type = "button"; tabBtn.dataset.i18n = "tabCompare";
  tabBtn.setAttribute("role", "tab"); tabBtn.setAttribute("aria-controls", "compare"); tabBtn.setAttribute("aria-selected", "false");
  ($("tabReflect") || $("tabMarket")).after(tabBtn);
  const panel = el("section");
  panel.id = "compare"; panel.setAttribute("role", "tabpanel"); panel.setAttribute("aria-labelledby", "tabCompare");
  $("side").append(panel);
  const onTab = () => $("side").dataset.tab === "compare";
  const baseShow = showTab;
  // eslint-disable-next-line no-global-assign
  showTab = function (tab, symbol) {
    baseShow.call(this, tab, symbol);
    const on = tab === "compare";
    tabBtn.setAttribute("aria-selected", String(on));
    if (on) { $("tabNews")?.setAttribute("aria-selected", "false"); $("tabMarket")?.setAttribute("aria-selected", "false"); $("tabReflect")?.setAttribute("aria-selected", "false"); }
    store.set("cmpTab", on);
    if (on) { if ($("filterPanel") && !$("filterPanel").hidden && typeof toggleFilter === "function") toggleFilter(false); render(); }
    requestAnimationFrame(() => { try { map?.resize(); } catch { /* 지도 준비 전 */ } });
  };
  tabBtn.addEventListener("click", () => showTab("compare"));

  // ── 이름·단위 ──
  let stkList = null, etfList = null, latest = null;
  async function lists() {
    if (stkList && etfList && latest) return;
    const [s, e, l] = await Promise.all([
      db.from("stk_items").select("code,name,market,rank").eq("active", true).order("rank").limit(300),
      db.from("etf_items").select("code,name,themes").eq("active", true).limit(200),
      db.from("latest_prices").select("symbol,name_ko,unit,category"),
    ]);
    if (s.error || e.error || l.error) throw s.error || e.error || l.error;   // 못 받았으면 기억하지 않고 다음에 다시
    stkList = s.data || []; etfList = e.data || []; latest = new Map((l.data || []).map(r => [r.symbol, r]));
  }
  const symName = c => (typeof SYM !== "undefined" && SYM[c]?.[typeof li === "function" ? li() : 0]) || latest?.get(c)?.name_ko || c;
  const liveName = c => (typeof LIVEQ !== "undefined" && LIVEQ.get?.(c)?.name) || c;   // 목록에서 빠진 종목·ETF 는 당일 시세 이름으로
  function info(id) {
    const [k, c] = id.split(":");
    if (k === "re") { const [, tp, kd, ar] = id.split(":"); return { id, kind: k, code: c, tp, kd, ar, monthly: true, name: RE_NAME.get(id) || id, unit: "평당 만원" }; }
    if (k === "px") { const u = latest?.get(c)?.unit; return { id, kind: k, code: c, name: symName(c), rate: u === "%", unit: u }; }
    if (k === "stk") { const s = stkList?.find(x => x.code === c); return { id, kind: k, code: c, name: s?.name || liveName(c), unit: "KRW" }; }
    const e = etfList?.find(x => x.code === c); return { id, kind: k, code: c, name: e?.name || liveName(c), themes: e?.themes || [], unit: "KRW" };
  }

  // ── 값 받기(상품마다 3년치까지, 10분 기억) ──
  const cache = new Map();
  const ymd = s => `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}`;
  const kst = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 10);
  function series(id) {
    const c0 = cache.get(id);
    if (c0 && Date.now() - c0.at < 10 * 60e3) return c0.p;
    const p = (async () => {
      const [k, code] = id.split(":"), since = kst(Date.now() - 3 * 365.25 * DAY);
      let pts = [];
      if (k === "re") return reSeries(id);
      if ((k === "px" && HIST_IDX.has(code)) || k === "etf") {
        const r = await db.from("hist_series").select("d,c").eq("code", code).maybeSingle();
        if (!r.error && r.data?.d?.length) pts = r.data.d.map((d, i) => ({ d: ymd(d), v: Number(r.data.c[i]) }));
      }
      if (!pts.length && k === "px") {
        for (let off = 0; off < 3000; off += 1000) {
          const r = await db.from("price_daily").select("ts,value").eq("symbol", code).gte("ts", since).order("ts").range(off, off + 999);
          if (r.error) throw r.error;
          pts.push(...(r.data || []).map(x => ({ d: String(x.ts).slice(0, 10), v: Number(x.value) })));
          if (!r.data || r.data.length < 1000) break;
        }
      }
      if (!pts.length && (k === "stk" || k === "etf")) {
        const r = await db.from(k === "stk" ? "stk_daily" : "etf_daily").select("d,close").eq("code", code).gte("d", since).order("d").limit(1000);
        if (r.error) throw r.error;
        pts = (r.data || []).map(x => ({ d: String(x.d).slice(0, 10), v: Number(x.close) }));
      }
      // 종목·ETF 오늘 값(한국투자증권 당일 시세 — 공식 종가는 다음 영업일 오후에 들어와서)
      const lq = (k === "stk" || k === "etf") && globalThis.LIVEQ?.get ? LIVEQ.get(code) : null;
      if (lq?.price && lq.ts) { const d = kst(Date.parse(lq.ts)); if (!pts.length || d > pts[pts.length - 1].d) pts.push({ d, v: Number(lq.price), live: true }); }
      return pts.filter(x => x.d >= since && Number.isFinite(x.v) && (x.v > 0 || info(id).rate)).sort((a, b) => (a.d < b.d ? -1 : 1));
    })();
    cache.set(id, { at: Date.now(), p });
    p.catch(() => cache.delete(id));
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

  // 최근 24시간 관련 뉴스(화면이 받아 둔 items)
  function newsOf(it) {
    const list = typeof items !== "undefined" && Array.isArray(items) ? items : [];
    const since = Date.now() - DAY, out = [];
    for (const n of list) {
      if (Date.parse(n.published_at) < since) continue;
      const t = String(n.title || "") + " " + String(n.tr || "");
      let hit = false;
      if (it.kind === "px") hit = !!NEWS_RE[it.code]?.test(t);
      else if (it.kind === "re") hit = RE_AREA_RE[it.ar].test(t) && (it.tp === "jeonse" ? /전세/.test(t) : RE_KIND_RE[it.kd].test(t));
      else if (it.kind === "stk") hit = it.name.length >= 2 && t.includes(it.name);
      else if (it.kind === "etf" && globalThis.ETFX?.themesOf) { const th = ETFX.themesOf(n) || []; hit = th.some(x => it.themes.includes(x.id || x)); }
      if (hit) out.push(n);
    }
    return out.sort((a, b) => Date.parse(b.published_at) - Date.parse(a.published_at));
  }

  // ── 그리기 ──
  let pickerOpen = false, seq = 0;
  async function render() {
    if (!onTab()) return;
    const my = ++seq;
    panel.replaceChildren(el("p", "empty", tx("loading")));
    try { await lists(); } catch { /* 이름만 못 받음 */ }
    if (my !== seq) return;
    const its = picks.map(info);
    const parts = [el("h3", "cmp-h", tx("head"))];
    // 고른 상품 칩
    const chips = el("div", "cmp-chips");
    its.forEach((it, i) => {
      const c = el("span", "cmp-chip"); c.style.setProperty("--c", COLORS[i]);
      const x = el("button", "cmp-x", "✕"); x.type = "button"; x.title = "빼기"; x.addEventListener("click", () => { picks.splice(i, 1); store.set("cmpItems", picks); render(); });
      c.append(el("b", null, LETTERS[i]), ` ${it.name}`, x); chips.append(c);
    });
    const addB = el("button", "cmp-add", tx("add")); addB.type = "button"; addB.setAttribute("aria-expanded", String(pickerOpen));
    addB.addEventListener("click", () => { pickerOpen = !pickerOpen; render(); });
    chips.append(addB);
    parts.push(el("div", "cmp-lbl", tx("pick")), chips);
    if (pickerOpen) parts.push(picker());
    // 기간
    const per = el("div", "cmp-seg");
    for (const [d, lab] of PERIODS) { const b = el("button", d === period ? "on" : null, lab); b.type = "button"; b.addEventListener("click", () => { period = d; store.set("cmpPeriod", d); render(); }); per.append(b); }
    parts.push(per);
    if (its.length < 2) { parts.push(el("p", "empty", tx("none"))); panel.replaceChildren(...parts); return; }
    panel.replaceChildren(...parts, el("p", "empty", tx("loading")));
    let all;
    try { all = await Promise.all(its.map(it => series(it.id))); } catch (e) { if (my === seq) panel.replaceChildren(...parts, el("p", "empty", `불러오지 못했어요: ${e.message || e}`)); return; }
    if (my !== seq) return;
    const startD = kst(Date.now() - period * DAY);
    const startM = kst(Date.now() - period * DAY - 31 * DAY);
    const win = all.map((p, i) => p.filter(x => x.d >= (its[i].monthly ? startM : startD)));
    const st = its.map((it, i) => stats(win[i], it.rate));
    parts.push(chart(its, win, st));
    parts.push(table(its, win, st));
    parts.push(corrTable(its, win));
    parts.push(summary(its, win, st));
    parts.push(el("p", "cmp-note", `값: 지수·ETF = 한국투자증권 기간별 시세(10년) · 종목 = 금융위원회 주식시세(1년, 오늘 값은 한국투자증권 당일 시세) · 환율·금리·원자재·코인 = ECB·미 재무부·EIA·KRX·빗썸 등(이 사이트가 모은 하루 값, 약 5~6달). 기간보다 자료가 짧은 상품은 자료가 있는 날부터 셈.${its.some(it => it.monthly) ? " 🏠 부동산 = 국토교통부 실거래가(아파트 3년·빌라·오피스텔 2년)를 이 사이트가 모아 시·구 ㎡당 중간값을 처음 3달 거래 수로 고정 가중한 달 값(평당, 대략) — 신고가 다 모인 달(이번·지난달 빼고)까지라 최근 두 달은 아직 없어요. 전세는 신규 계약만." : ""}`));
    parts.push(el("p", "cmp-warn", tx("warn")));
    panel.replaceChildren(...parts);
    // AI 예측은 늦게 붙임
    if (globalThis.AINOTE?.load) AINOTE.load().then(n => { if (my !== seq || !n?.fc) return; its.forEach((it, i) => { const pid = it.kind === "px" && AI_PX.has(it.code) ? it.code : it.kind === "etf" ? `etf:${it.code}` : it.kind === "re" && it.tp === "sale" && it.kd === "apt" ? `re:${it.ar === "11" ? "서울" : "경기"}` : null; const td = panel.querySelector(`[data-ai="${i}"]`); const fcl = pid && n.fc.get(pid); if (td && fcl && AINOTE.fcLine) { const l = AINOTE.fcLine(fcl); if (l) td.replaceChildren(l); } }); }).catch(() => {});
  }
  function picker() {
    const box = el("div", "cmp-pick");
    for (const [g, codes] of GROUPS) {
      const row = el("div", "cmp-grp"); row.append(el("span", "cmp-gl", g));
      for (const c of codes) {
        const id = `px:${c}`, on = picks.includes(id);
        const b = el("button", on ? "on" : null, symName(c)); b.type = "button";
        b.addEventListener("click", () => toggle(id)); row.append(b);
      }
      box.append(row);
    }
    const rrow = el("div", "cmp-grp"); rrow.append(el("span", "cmp-gl", "🏠 부동산 (달 값)"));
    for (const [id, nm] of RE_ITEMS) { const b = el("button", picks.includes(id) ? "on" : null, nm); b.type = "button"; b.addEventListener("click", () => toggle(id)); rrow.append(b); }
    box.append(rrow);
    const inp = el("input", "cmp-q"); inp.type = "search"; inp.placeholder = tx("search"); inp.setAttribute("aria-label", tx("search"));
    const res = el("div", "cmp-res");
    const draw = () => {
      const q = inp.value.trim().replace(/\s+/g, "").toLowerCase();
      const norm = s => String(s).replace(/\s+/g, "").toLowerCase();
      const hits = q ? [...(stkList || []).filter(s => norm(s.name).includes(q) || s.code.includes(q)).slice(0, 10).map(s => ({ id: `stk:${s.code}`, name: s.name, tag: "종목" })),
        ...(etfList || []).filter(e => norm(e.name).includes(q) || e.code.includes(q)).slice(0, 10).map(e => ({ id: `etf:${e.code}`, name: e.name, tag: "ETF" }))]
        : (stkList || []).slice(0, 8).map(s => ({ id: `stk:${s.code}`, name: s.name, tag: "종목" }));
      res.replaceChildren(...hits.map(h => { const b = el("button", picks.includes(h.id) ? "on" : null); b.type = "button"; b.append(el("small", null, h.tag), ` ${h.name}`); b.addEventListener("click", () => toggle(h.id)); return b; }));
      if (!q) res.prepend(el("small", "cmp-gl", "시총 큰 종목 — 이름을 쳐서 더 찾기"));
    };
    inp.addEventListener("input", draw); draw();
    box.append(inp, res);
    const cl = el("button", "cmp-close", tx("close")); cl.type = "button"; cl.addEventListener("click", () => { pickerOpen = false; render(); });
    box.append(cl);
    return box;
  }
  function toggle(id) {
    const i = picks.indexOf(id);
    if (i >= 0) picks.splice(i, 1);
    else { if (picks.length >= 5) { alert(tx("max")); return; } picks.push(id); }
    store.set("cmpItems", picks);
    render();
  }
  function chart(its, win, st) {
    const box = el("div", "cmp-chart");
    box.append(el("div", "cmp-sub", tx("chart")));
    const show = its.map((it, i) => ({ it, i, pts: win[i] })).filter(x => !x.it.rate && x.pts.length >= 2);
    if (!show.length) { box.append(el("p", "cmp-note", tx("rateNote"))); return box; }
    const W = 640, H = 240, L = 40, R = 10, Tp = 10, B = 22;
    const days = [...new Set(show.flatMap(x => x.pts.map(p => p.d)))].sort();
    const t0 = Date.parse(days[0]), t1 = Date.parse(days[days.length - 1]) || t0 + DAY;
    const idx = show.map(x => x.pts.map(p => ({ d: p.d, v: (p.v / x.pts[0].v) * 100 })));
    let lo = Math.min(...idx.flat().map(p => p.v)), hi = Math.max(...idx.flat().map(p => p.v));
    if (hi - lo < 2) { hi += 1; lo -= 1; } const pad = (hi - lo) * 0.06; lo -= pad; hi += pad;
    const X = d => L + (W - L - R) * ((Date.parse(d) - t0) / Math.max(DAY, t1 - t0)), Y = v => Tp + (H - Tp - B) * (1 - (v - lo) / (hi - lo));
    const NS = "http://www.w3.org/2000/svg", svg = document.createElementNS(NS, "svg");
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`); svg.setAttribute("class", "cmp-svg"); svg.setAttribute("role", "img"); svg.setAttribute("aria-label", tx("chart"));
    const mk = (tag, a) => { const e = document.createElementNS(NS, tag); for (const k in a) e.setAttribute(k, a[k]); return e; };
    for (const v of [lo + pad, 100, hi - pad]) {
      if (v < lo || v > hi) continue;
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
    if (its.some(it => it.rate)) box.append(el("p", "cmp-note", tx("rateNote")));
    const short = its.map((it, i) => (st[i] && st[i].from > kst(Date.now() - period * DAY + 5 * DAY) ? `${LETTERS[i]} ${tx("from")(it.monthly ? ym(st[i].from) : md(st[i].from))}` : null)).filter(Boolean);
    if (short.length) box.append(el("p", "cmp-note", `자료가 기간보다 짧은 상품: ${short.join(" · ")}`));
    return box;
  }
  function table(its, win, st) {
    const wrap = el("div", "cmp-tw"), t = el("table", "cmp-t");
    const hr = el("tr"); for (const c of tx("cols")) hr.append(el("th", null, c)); t.append(hr);
    its.forEach((it, i) => {
      const s = st[i], tr = el("tr"), nws = newsOf(it);
      const nm = el("td", "cmp-nm"); const tag = el("b", "cmp-letter", LETTERS[i]); tag.style.background = COLORS[i]; nm.append(tag, ` ${it.name}`);
      const posBar = el("span", "cmp-pos"); if (s) { const f = el("i"); f.style.left = `${s.pos}%`; posBar.append(f); }
      const newsTd = el("td");
      if (nws.length) { const d = el("details"); d.append(el("summary", null, `${nws.length}건`)); const ul = el("ul"); for (const n of nws.slice(0, 4)) { const li2 = el("li"); const a = el("a", null, n.tr || n.title); a.href = n.url; a.target = "_blank"; a.rel = "noopener noreferrer"; li2.append(a); ul.append(li2); } d.append(ul); newsTd.append(d); }
      else newsTd.textContent = "0건";
      const aiTd = el("td", "cmp-ai", "–"); aiTd.dataset.ai = i;
      tr.append(nm,
        el("td", null, s ? `${fmtV(s.last, it)}${s.live ? " 📡" : ""}${it.monthly ? ` (${ym(s.to)})` : ""}` : "–"),
        el("td", s ? (s.ret > 0 ? "up" : s.ret < 0 ? "down" : null) : null, s ? retTxt(s, it) : "–"),
        el("td", null, s?.usual != null ? (it.rate ? `±${s.usual.toFixed(3)}%p` : it.monthly ? `±${s.usual.toFixed(2)}% /달` : `±${s.usual.toFixed(2)}%`) : "–"),
        el("td", s?.mdd != null && s.mdd <= -10 ? "down" : null, s?.mdd != null ? `${mn(s.mdd, 1)}%` : "–"),
        (() => { const td = el("td"); if (s) td.append(posBar, el("small", null, ` ${s.pos}%`)); else td.textContent = "–"; return td; })(),
        newsTd, aiTd);
      t.append(tr);
    });
    wrap.append(t);
    wrap.append(el("p", "cmp-note", `보통 하루 움직임 = 하루 등락폭의 중간값(클수록 많이 흔들림). 가장 크게 빠졌던 폭 = 기간 중 꼭대기에서 바닥까지 가장 크게 내린 폭. 기간 중 위치 = 기간 최저 0% ~ 최고 100% 사이 어디쯤인지. 📡 = 오늘 장중·종가(한국투자증권).${its.some(it => it.monthly) ? " 🏠 부동산은 한 달에 한 번 값이라 움직임이 \"/달\" 기준이고, 1달 기간에서는 값이 없어요(3달 이상에서 봐요)." : ""}`));
    return wrap;
  }
  function corrTable(its, win) {
    const box = el("div", "cmp-corr");
    box.append(el("div", "cmp-sub", tx("corr")));
    const t = el("table", "cmp-ct"), hr = el("tr"); hr.append(el("th"));
    its.forEach((it, i) => { const th = el("th"); const b = el("b", "cmp-letter", LETTERS[i]); b.style.background = COLORS[i]; th.append(b); hr.append(th); });
    t.append(hr);
    its.forEach((a, i) => {
      const tr = el("tr"); const th = el("th"); const b = el("b", "cmp-letter", LETTERS[i]); b.style.background = COLORS[i]; th.append(b, ` ${a.name}`); tr.append(th);
      its.forEach((b2, j) => {
        if (i === j) { tr.append(el("td", "cmp-self", "—")); return; }
        const c = corr(win[i], win[j], a.rate, b2.rate, a.monthly || b2.monthly);
        const td = el("td", null, c == null ? "–" : mn(c, 2));
        if (c != null) td.style.background = c >= 0 ? `color-mix(in srgb, #f97316 ${Math.round(Math.abs(c) * 55)}%, transparent)` : `color-mix(in srgb, #14b8a6 ${Math.round(Math.abs(c) * 55)}%, transparent)`;
        tr.append(td);
      });
      t.append(tr);
    });
    const w = el("div", "cmp-tw"); w.append(t);
    box.append(w, el("p", "cmp-note", tx("corrHow")));
    return box;
  }
  function summary(its, win, st) {
    const box = el("div", "cmp-sum"); box.append(el("div", "cmp-sub", tx("sum")));
    const ul = el("ul");
    const lab = i => `${LETTERS[i]} ${its[i].name}`;
    const pr = its.map((it, i) => ({ it, i, s: st[i] })).filter(x => x.s && !x.it.rate);
    const per = PERIODS.find(p => p[0] === period)?.[1] || "";
    if (pr.length >= 2) {
      const up = [...pr].sort((a, b) => b.s.ret - a.s.ret);
      const topW = up[0].s.ret > 0 ? "가장 많이 오른 것" : "모두 내렸고, 가장 덜 내린 것", lowW = up[up.length - 1].s.ret < 0 ? "가장 많이 내린 것" : "가장 덜 오른 것";
      ul.append(el("li", null, `${per} 동안 ${topW}: ${lab(up[0].i)} (${retTxt(up[0].s, up[0].it)}) · ${lowW}: ${lab(up[up.length - 1].i)} (${retTxt(up[up.length - 1].s, up[up.length - 1].it)})`));
      const calm = [...pr].filter(x => x.s.usual != null && !x.it.monthly).sort((a, b) => a.s.usual - b.s.usual);
      if (calm.length >= 2) ul.append(el("li", null, `가장 덜 흔들린 것: ${lab(calm[0].i)} (하루 보통 ±${calm[0].s.usual.toFixed(2)}%) · 가장 크게 흔들린 것: ${lab(calm[calm.length - 1].i)} (±${calm[calm.length - 1].s.usual.toFixed(2)}%)`));
      const dd = [...pr].filter(x => x.s.mdd != null && !x.it.monthly).sort((a, b) => a.s.mdd - b.s.mdd)[0];
      if (dd && dd.s.mdd < -3) ul.append(el("li", null, `기간 중 가장 크게 빠졌던 것: ${lab(dd.i)} (꼭대기에서 ${mn(dd.s.mdd, 1)}%)`));
      const eff = pr.filter(x => x.s.usual > 0 && !x.it.monthly).map(x => ({ ...x, e: x.s.ret / x.s.usual })).sort((a, b) => b.e - a.e)[0];
      if (eff && eff.e > 0) ul.append(el("li", null, `흔들림에 비해 가장 많이 오른 것: ${lab(eff.i)} (수익률 ÷ 하루 보통 움직임 = ${eff.e.toFixed(1)})`));
    }
    let best = null, worst = null;
    for (let i = 0; i < its.length; i++) for (let j = i + 1; j < its.length; j++) {
      const c = corr(win[i], win[j], its[i].rate, its[j].rate, its[i].monthly || its[j].monthly); if (c == null) continue;
      if (!best || c > best.c) best = { i, j, c }; if (!worst || c < worst.c) worst = { i, j, c };
    }
    if (best && best.c >= 0.3) ul.append(el("li", null, `가장 같이 움직인 짝: ${lab(best.i)} · ${lab(best.j)} (${mn(best.c, 2)})`));
    if (worst && worst.c <= -0.2) ul.append(el("li", null, `서로 반대로 움직인 짝: ${lab(worst.i)} · ${lab(worst.j)} (${mn(worst.c, 2)}) — 반대로 움직이는 것끼리는 함께 들고 있으면 전체 흔들림이 줄어드는 경향이 있어요(늘 그렇진 않아요).`));
    else if (best) ul.append(el("li", null, `서로 뚜렷하게 반대로 움직인 짝은 없었어요.`));
    for (const r of its.map((it, i) => ({ it, i, s: st[i] })).filter(x => x.it.monthly && x.s))
      ul.append(el("li", null, `${lab(r.i)}: ${ym(r.s.from)} → ${ym(r.s.to)} ${retTxt(r.s, r.it)} (지금 ${fmtV(r.s.last, r.it)}) — 집값은 거래가 모인 달 값이라 주식·환율보다 늦게, 천천히 움직여요.`));
    const rates = its.map((it, i) => ({ it, i, s: st[i] })).filter(x => x.it.rate && x.s);
    for (const r of rates) ul.append(el("li", null, `${lab(r.i)}: ${per} 동안 ${retTxt(r.s, r.it)} (지금 ${r.s.last.toFixed(2)}%) — 금리가 오르면 보통 채권·성장주·부동산에 부담이 돼요.`));
    if (!ul.childElementCount) ul.append(el("li", null, "자료가 충분하지 않아요."));
    box.append(ul);
    return box;
  }

  globalThis.CMPTAB = { render, series, stats, corr };
  if (store.get("cmpTab", false)) setTimeout(() => showTab("compare"), 0);

  const css = document.createElement("style");
  css.textContent = `
#side:not([data-tab="compare"]) #compare { display: none; }
#side[data-tab="compare"] > :not(.side-top):not(#compare) { display: none !important; }
#side[data-tab="compare"] #filterBtn { display: none; }
#compare { padding: 10px 12px 16px; overflow-y: auto; display: grid; gap: 10px; align-content: start; }
#compare, #compare * { word-break: keep-all; overflow-wrap: anywhere; }
.cmp-h { margin: 0; font-size: 17px; }
.cmp-lbl, .cmp-sub { font-size: 12.5px; font-weight: 800; color: var(--muted); }
.cmp-sub { font-size: 13.5px; color: var(--text); margin-bottom: 4px; }
.cmp-chips { display: flex; flex-wrap: wrap; gap: 5px; }
.cmp-chip { display: inline-flex; align-items: center; gap: 4px; padding: 3px 4px 3px 4px; border-radius: 999px; border: 1px solid color-mix(in srgb, var(--c) 60%, var(--line)); background: color-mix(in srgb, var(--c) 12%, transparent); font-size: 12.5px; }
.cmp-chip > b { width: 20px; height: 20px; border-radius: 50%; background: var(--c); color: #fff; display: grid; place-items: center; font-size: 11px; }
.cmp-x { border: 0; background: transparent; color: var(--muted); cursor: pointer; font-size: 12px; padding: 0 4px; }
.cmp-add, .cmp-close { font: inherit; font-size: 12.5px; padding: 3px 12px; border-radius: 999px; border: 1px dashed var(--accent, #6366f1); background: transparent; color: var(--text); cursor: pointer; }
.cmp-pick { border: 1px solid var(--line); border-radius: 12px; padding: 10px; display: grid; gap: 8px; background: color-mix(in srgb, var(--accent, #6366f1) 5%, transparent); }
.cmp-grp { display: flex; flex-wrap: wrap; gap: 4px; align-items: center; }
.cmp-gl { font-size: 12px; color: var(--muted); font-weight: 700; margin-right: 4px; }
.cmp-grp button, .cmp-res button { font: inherit; font-size: 12px; padding: 3px 9px; border-radius: 999px; border: 1px solid var(--line); background: transparent; color: var(--text); cursor: pointer; }
.cmp-grp button.on, .cmp-res button.on { border-color: var(--accent, #6366f1); background: color-mix(in srgb, var(--accent, #6366f1) 20%, transparent); font-weight: 700; }
.cmp-res { display: flex; flex-wrap: wrap; gap: 4px; align-items: center; } .cmp-res small { color: var(--muted); font-size: 10.5px; }
.cmp-q { width: 100%; box-sizing: border-box; padding: 7px 10px; border-radius: 8px; border: 1px solid var(--line); background: var(--bg); color: var(--text); font: inherit; font-size: 14px; }
.cmp-close { justify-self: end; border-style: solid; border-color: var(--line); }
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
.cmp-tw { overflow-x: auto; }
.cmp-t, .cmp-ct { border-collapse: collapse; font-size: 12.5px; min-width: 100%; }
.cmp-t th, .cmp-t td, .cmp-ct th, .cmp-ct td { padding: 6px 8px; border-bottom: 1px solid var(--line); text-align: right; white-space: nowrap; vertical-align: top; }
.cmp-t th:first-child, .cmp-t td:first-child, .cmp-ct th:first-child { text-align: left; white-space: normal; min-width: 110px; }
.cmp-t th { color: var(--muted); font-weight: 700; font-size: 11.5px; white-space: normal; }
.cmp-letter { display: inline-grid; place-items: center; width: 18px; height: 18px; border-radius: 50%; color: #fff; font-size: 10.5px; }
.cmp-t .up, .cmp-leg .up { color: var(--up, #ef4444); font-weight: 700; } .cmp-t .down, .cmp-leg .down { color: var(--down, #3b82f6); font-weight: 700; }
.cmp-pos { display: inline-block; position: relative; width: 50px; height: 6px; border-radius: 3px; background: var(--line); vertical-align: middle; } .cmp-pos i { position: absolute; top: -3px; width: 4px; height: 12px; margin-left: -2px; border-radius: 2px; background: var(--accent, #6366f1); }
.cmp-t details summary { cursor: pointer; } .cmp-t details ul { margin: 4px 0 0; padding-left: 14px; text-align: left; white-space: normal; max-width: 260px; } .cmp-t details a { color: var(--text); font-size: 12px; }
.cmp-ai { white-space: normal !important; text-align: left !important; min-width: 160px; font-size: 11.5px; }
.cmp-ct td { text-align: center; min-width: 44px; } .cmp-self { color: var(--muted); }
.cmp-sum ul { margin: 0; padding-left: 18px; display: grid; gap: 5px; font-size: 13.5px; line-height: 1.55; }
.cmp-note { margin: 4px 0 0; font-size: 11.5px; color: var(--muted); line-height: 1.5; } .cmp-warn { margin: 0; font-size: 12px; color: #f59e0b; font-weight: 700; }
@media (max-width: 767px) { #compare { overflow: visible; } .cmp-t, .cmp-ct { font-size: 12px; } }`;
  document.head.append(css);
})();
