// 🧾 [예측] 탭(옛 이름 "AI 판단 결과") — 안쪽 두 탭 [AI 예측 결과 | 향후 예측] + "AI 예측 결과"의 내용
// - 2026-12-05 사용자 "AI 예측이 맞았는지 확인하는 칸으로 — 1일 전·3일 전·1주일 전·한 달 전"
// - 2026-12-21 사용자 "예전 방식을 제거하고 AI 예측 결과와 향후 예측 탭으로 나눠줄래?" → 새 방식(12/17~, fc-rules.js NEW) 기록만 보여 줌.
//   예전 기록은 DB 에 그대로 있음(화면에는 없음). 향후 예측 = ai-future.js.
// - 같은 날 저녁 "화면이 너무 많고 겹친다" → 위쪽 [🎯 성적] 창(scorecard.js)을 없애고, 거기만 있던 "말한 확률이 맞았나·실력 범위·상품별 성적"을 맨 아래 접는 칸으로 옮김.
// - list-sort.js 가 불러옴(index.html 수정 없음). 탭과 빈 칸(#reflect)은 reflect.js 가 만듦.
// - 자료: ai_forecasts(사이트 AI — 매일 07:25 예측, 21:30 채점) · cart_forecasts(🛒 상품담기 — 누를 때 예측, 21:50 채점) · ai_reviews(🧠 틀린 줄의 돌아보기, 매일 22:05).
//   Claude 안 부름(비용 0)
// - 기간 탭 [1일 전 | 3일 전 | 1주 전 | 1달 전] = 그 기간 예측(1d·3d·1w·1m). 날짜 칩으로 "언제 한 예측"을 고름(처음엔 채점이 끝난 가장 최근 날)
(() => {
  if (typeof db === "undefined" || typeof el !== "function" || typeof $ !== "function") return;
  const H = 36e5, DAY = 24 * H;
  const store = {
    get(k, d) { try { const v = JSON.parse(localStorage.getItem(k) || "null"); return v == null ? d : v; } catch { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* 기억 없음 */ } },
  };
  const HZ = [
    { h: "1d", tab: "1일 전", what: "내일(다음 거래일)", ex: "어제 \"내일 오를까?\"라고 한 예측" },
    { h: "3d", tab: "3일 전", what: "3거래일 뒤", ex: "3일 전 \"3일 뒤 오를까?\"라고 한 예측" },
    { h: "1w", tab: "1주 전", what: "1주(5거래일) 뒤", ex: "1주 전 \"1주 뒤 오를까?\"라고 한 예측" },
    { h: "1m", tab: "1달 전", what: "1달(21거래일) 뒤", ex: "1달 전 \"1달 뒤 오를까?\"라고 한 예측" },
  ];
  const COIN = new Set(["BTCKRW", "ETHKRW", "XAUTKRW"]);
  const kstDay = t => new Date(t + 9 * H).toISOString().slice(0, 10);
  const WD = ["일", "월", "화", "수", "목", "금", "토"];
  const md = d => `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}`;
  const mdw = d => `${md(d)}(${WD[new Date(`${d}T00:00:00Z`).getUTCDay()]})`;
  const sgn = (v, d = 1) => (v == null || !isFinite(v) ? "–" : `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v).toFixed(d)}`);
  const fmtV = (v, unit) => (v == null || !isFinite(v) ? "–" : unit === "%p" ? `${Number(v).toFixed(2)}%` : Math.abs(v) >= 1000 ? Math.round(v).toLocaleString() : Number(v).toLocaleString(undefined, { maximumFractionDigits: Math.abs(v) < 10 ? 3 : 2 }));
  const moveTxt = (v, unit) => (v == null ? "–" : unit === "%p" ? `${sgn(Number(v), 2)}%p` : `${sgn(Number(v), 2)}%`);
  // 채점 예정일(대략): 기준일 + 걸음 수(거래일 — 주말·아래 쉬는 날 건너뜀, 코인은 달력 날). 그 밖의 공휴일은 모름(해마다 고칠 것)
  const OFF = new Set(["2026-12-25", "2026-12-31", "2027-01-01"]);
  function dueOf(r) {
    const base = String(r.base_date || r.day).slice(0, 10), steps = Number(r.steps) || { "1d": 1, "3d": 3, "1w": 5, "1m": 21 }[r.horizon] || 1;
    let t = Date.parse(`${base}T00:00:00Z`), n = 0;
    while (n < steps) { t += DAY; const w = new Date(t).getUTCDay(); if (r.coin || (w !== 0 && w !== 6 && !OFF.has(new Date(t).toISOString().slice(0, 10)))) n++; }
    return new Date(t).toISOString().slice(0, 10);
  }
  // 채점 예정 글: 결과 날이 지났는데 아직이면 공식 값(주식·지수는 다음 영업일 오후)이 들어온 뒤 밤에 채점
  function dueTxt(r) {
    const d = dueOf(r), today = kstDay(Date.now());
    if (d < today) return "값이 들어오면 오늘 밤 채점";
    if (d === today) return r.coin ? "오늘 밤 채점" : "오늘 값 → 다음 영업일 밤 채점";
    return `${md(d)} 값으로 채점`;
  }

  // ── 틀린 원인(규칙, 비용 0) ── 2026-12-05 사용자 "틀렸다면 틀린 원인이 함께 표기되면 좋겠어"
  // 첫 원인(태그) 순서: ① 작은 움직임(band = 보통 움직임의 절반 안 — 방향이 거의 우연) ② 시장 전체 흐름(같은 기간 코스피가 크게 같은 쪽, 또는 같은 날 예측한 상품 대부분이 같은 쪽)
  //   ③ 예상 밖 큰 움직임(보통 움직임의 2배 넘게) ④ 방향 판단 빗나감. 덧붙임: AI 확신이 낮았음(53% 이하) · 하락 예측의 지금까지 성적 · AI 가 미리 적은 '틀리는 경우' · 그 기간 관련 소식(화면에 받아 둔 기사만)
  const EQ = r => (r.src === "ai" ? r.pid === "KOSPI" || String(r.pid).startsWith("etf:") : r.kind === "stock" || r.kind === "etf" || ["KOSPI", "KOSDAQ", "KOSPI200"].includes(r.code));
  const NEWS = {
    KOSPI: /코스피|KOSPI/i, KOSDAQ: /코스닥|KOSDAQ/i, KOSPI200: /코스피\s?200/i, USDKRW: /환율|원\/달러|원·달러|원화/, JPYKRW: /엔화|yen/i, CNYKRW: /위안/, EURKRW: /유로화/,
    UST3M: /미\s?국채|Treasury/i, UST2Y: /미\s?국채|Treasury/i, UST10Y: /미\s?국채|미국 국채|Treasury|10-year yield/i, TIPS10Y: /실질금리|TIPS/, JGB10Y: /일본 국채|JGB/, KTB3Y: /국고채/, KTB10Y: /국고채/,
    WTI: /유가|원유|WTI|crude|oil price/i, BRENT: /유가|브렌트|Brent|crude/i, HENRYHUB: /천연가스|LNG|natural gas/i, KRXGOLD: /금값|금 가격|국제 금|gold price/i, XAUTKRW: /금값|gold price/i,
    BTCKRW: /비트코인|bitcoin|BTC/i, ETHKRW: /이더리움|ethereum/i };
  const symOf = r => (r.src === "ai" ? (String(r.pid).startsWith("etf:") ? null : r.pid) : r.kind === "px" ? r.code : null);
  function newsIn(r) {
    const list = typeof items !== "undefined" && Array.isArray(items) ? items : [];
    if (!list.length) return [];
    const from = Date.parse(`${String(r.base_date || r.day).slice(0, 10)}T06:30:00Z`), to = Date.parse(`${String(r.target_date || dueOf(r)).slice(0, 10)}T09:00:00Z`);
    const sym = symOf(r), nm = String(r.name || "").replace(/\s/g, "");
    let test;
    if (sym && NEWS[sym]) test = n => NEWS[sym].test(`${n.title} ${n.tr || ""}`);
    else if ((r.src === "cart" && r.kind === "stock") && nm.length >= 2) test = n => String(n.title).replace(/\s/g, "").includes(nm);
    else if (globalThis.ETFX?.THEMES && globalThis.ETFX?.themesOf) {
      const th = ETFX.THEMES.filter(t => t.etf?.test(r.name || "") && !(t.excl && t.excl.test(r.name || ""))).map(t => t.id);
      if (!th.length) return [];
      test = n => (ETFX.themesOf(n) || []).some(x => th.includes(x.id || x));
    } else return [];
    const rank = n => (/^(연합뉴스|뉴시스)$/.test(n.source_name || "") ? 0 : /[가-힣]/.test(n.title) ? 1 : 2);
    return list.filter(n => { const t = Date.parse(n.published_at); return t >= from && t <= to && test(n); }).sort((a, b) => rank(a) - rank(b) || Date.parse(b.published_at) - Date.parse(a.published_at)).slice(0, 2);
  }
  let callStat = null;                                  // 상승·하락 예측별 지금까지 성적(불러온 50일, 모든 기간)
  function causeOf(r) {
    if (r.outcome !== 0) return null;
    const mv = Number(r.move), band = Number(r.band), u = r.unit === "%p" ? "%p" : "%", lines = [];
    const batch = rows.filter(x => x.src === "ai" && x.day === r.day && x.horizon === r.horizon && x.outcome != null && x !== r);
    const kospi = batch.find(x => x.pid === "KOSPI");
    const same = batch.filter(x => Math.sign(Number(x.move)) === Math.sign(mv) && Number(x.move) !== 0).length;
    let tag;
    if (Number.isFinite(band) && band > 0 && Math.abs(mv) < band) {
      tag = "작은 움직임";
      lines.push(`실제 변화 ${moveTxt(mv, r.unit)}는 이 기간 보통 움직임(±${(band * 2).toFixed(u === "%p" ? 2 : 1)}${u})의 절반도 안 돼요 — 방향이 거의 우연으로 갈린 경우예요.`);
    } else if (EQ(r) && kospi && !(r.src === "ai" && r.pid === "KOSPI") && Math.sign(Number(kospi.move)) === Math.sign(mv) && Math.abs(Number(kospi.move)) > Number(kospi.band || 1)) {
      tag = "시장 전체 흐름";
      lines.push(`그 기간 코스피가 ${moveTxt(kospi.move, "%")} 크게 ${Number(kospi.move) > 0 ? "올라" : "내려"} 이 상품도 함께 움직였어요 — 개별 판단보다 시장 전체 흐름이 컸어요.`);
    } else if (batch.length >= 6 && same / batch.length >= 0.75) {
      tag = "시장 전체 흐름";
      lines.push(`같은 날 예측한 다른 ${batch.length}개 중 ${same}개도 함께 ${mv > 0 ? "올랐어요" : "내렸어요"} — 시장 전체가 한쪽으로 움직인 기간이었어요.`);
    } else if (Number.isFinite(band) && band > 0 && Math.abs(mv) > band * 4) {
      tag = "예상 밖 큰 움직임";
      lines.push(`이 기간 보통 움직임(±${(band * 2).toFixed(u === "%p" ? 2 : 1)}${u})의 약 ${Math.round(Math.abs(mv) / band / 2)}배나 되는 큰 움직임(${moveTxt(mv, r.unit)})이었어요 — 예측할 때 없던 큰 소식이 있었을 수 있어요.`);
    } else {
      tag = "방향 판단 빗나감";
      lines.push(`실제로는 ${moveTxt(mv, r.unit)} ${mv > 0 ? "올랐는데" : "내렸는데"} 예측은 반대였어요 — 밤사이 미국 시장과 다르게 움직인 날이에요.`);
    }
    if (r.prob <= 53) lines.push(`AI 도 확신이 낮았던(${r.prob}%) 반반 예측이었어요.`);
    if (r.call === "down" && callStat && callStat.down.n >= 10 && callStat.down.k / callStat.down.n < 0.5)
      lines.push(`하락 예측은 지금까지 ${callStat.down.n}번 중 ${callStat.down.k}번(${Math.round(callStat.down.k / callStat.down.n * 100)}%)만 맞았어요 — 상승 예측(${Math.round(callStat.up.k / Math.max(1, callStat.up.n) * 100)}%)보다 약해요.`);
    if (r.flip) lines.push(`AI 가 미리 적어 둔 '틀리는 경우': ${r.flip}`);
    return { tag, lines, news: newsIn(r) };
  }

  // ── 자료(10분 기억) ──
  let rows = null, at = 0, loading = false, err = null, reviews = new Map();
  const isG = r => r.outcome === 0 || r.outcome === 1;          // 맞음·틀림이 갈린 것(모르겠음 3·채점 전 빼고)
  const isDone = r => r.outcome != null;                        // 채점 끝(모르겠음 포함)
  async function pages(q, n = 5) {
    const out = [];
    for (let off = 0; off < n * 1000; off += 1000) { const r = await q().range(off, off + 999); if (r.error) throw r.error; out.push(...(r.data || [])); if (!r.data || r.data.length < 1000) break; }
    return out;
  }
  const fresh = () => rows && Date.now() - at < 10 * 60e3;
  let pending = null;
  const ensure = force => pending || (!force && fresh() ? Promise.resolve() : (pending = get().finally(() => { pending = null; })));   // 향후 예측 탭도 같은 기록을 씀
  async function load(force = false) {
    if (!force && fresh()) return draw();
    const p = ensure(force); draw(); await p; draw();
  }
  async function get() {
    loading = true; err = null;
    const d50 = kstDay(Date.now() - 50 * DAY), since = d50 > FCR.NEW ? d50 : FCR.NEW;      // 새 방식 기록만
    try {
      const [a, c, rv] = await Promise.all([
        pages(() => db.from("ai_forecasts").select("day,slot,pid,horizon,name,call,prob,reason,flip,unit,band,base_value,base_date,steps,target_date,target_value,move,outcome").in("horizon", ["1d", "3d", "1w", "1m"]).gte("day", since).order("day", { ascending: false }).order("slot").order("pid").order("horizon")),
        pages(() => db.from("cart_forecasts").select("id,day,made_at,kind,code,name,horizon,call,prob,reason,flip,unit,band,base_value,base_date,steps,target_date,target_value,move,outcome").in("horizon", ["1d", "3d", "1w", "1m"]).gte("day", since).order("made_at", { ascending: false }), 3).catch(() => []),
        db.from("ai_reviews").select("src,fid,review,made_at").gte("day", since).limit(3000).then(r => (r.error ? [] : r.data || []), () => []),
      ]);
      reviews = new Map(rv.map(x => [`${x.src}|${x.fid}`, x]));
      const out = a.map(r => ({ ...r, src: "ai", wide: r.slot === "wide", key: `ai|${r.pid}`, fid: `${r.day}|${r.slot}|${r.pid}|${r.horizon}`, coin: COIN.has(r.pid) }));
      const seen = new Set();   // 상품담기: 같은 날 같은 상품을 여러 번 분석했으면 가장 늦은 것 하나만
      for (const r of c) { const k = `${r.day}|${r.kind}|${r.code}|${r.horizon}`; if (seen.has(k)) continue; seen.add(k); out.push({ ...r, src: "cart", key: `cart|${r.kind}|${r.code}`, fid: String(r.id), coin: r.kind === "px" && COIN.has(r.code) }); }
      // 되풀이·이미 지난 날 빼고, 모르겠음(3) 표시 — fc-rules.js(성적표·예측 창과 같은 셈)
      const dd = FCR.dedupe(out, r => r.key); dd.rows.forEach(FCR.mark); out.length = 0; out.push(...dd.rows);
      rows = out; at = Date.now();
      const g = out.filter(r => isG(r) && !r.wide), st = c => { const x = g.filter(r => r.call === c); return { n: x.length, k: x.filter(r => r.outcome === 1).length }; };
      callStat = { up: st("up"), down: st("down") };
    } catch (e) { err = e; }
    loading = false;
  }

  const TAGC = { "작은 움직임": "t-small", "시장 전체 흐름": "t-mkt", "예상 밖 큰 움직임": "t-big", "방향 판단 빗나감": "t-dir" };
  // ── 상자 ──
  const box = el("section", "av-box"); box.id = "aiVerdict";
  let hz = store.get("aiVdHz", "1d"); if (!HZ.some(x => x.h === hz)) hz = "1d";
  // 확신 나누기(사용자 2026-12-05 "A + B 먼저" — A): 또렷한 예측(65% 이상)과 모르겠음(54% 이하)을 따로 채점
  const CONF = [
    { c: "all", tab: "전체", hint: "모든 예측" },
    { c: "sure", tab: "🎯 또렷한 예측", hint: "확률 65% 이상" },
    { c: "hold", tab: "🤷 모르겠음", hint: "확률 54% 이하 — 방향을 말할 근거가 약했던 것" },
  ];
  const confOf = r => (r.prob >= 65 ? "sure" : r.prob <= 54 ? "hold" : "mid");
  let conf = store.get("aiVdConf", "all"); if (!CONF.some(x => x.c === conf)) conf = "all";
  // 대표(아침 AI 예측 13개 + 상품담기) / 넓게(ETF 전체·지수 — 방향을 말한 것만 기록, 2026-12-21)
  let wideOn = store.get("aiVdWide", false) === true;
  const scope = r => (wideOn ? r.src === "ai" && (r.wide || String(r.pid).startsWith("etf:") || r.pid === "KOSPI") && !r.hold : !r.wide);
  const pass = r => scope(r) && (conf === "all" || confOf(r) === conf);
  const daySel = {};                                   // 기간마다 고른 날(이번 화면에서만)
  const open = new Set();                              // 펼친 줄

  function draw() {
    box.replaceChildren();
    const R = rows;
    const head = el("div", "av-head");
    head.append(el("div", "av-title", "🧾 AI 예측, 맞았을까?"),
      el("p", null, "AI 가 그때 \"오를까, 내릴까\"라고 한 예측을 실제 값과 맞춰 봐요. 기간 뒤 값이 예측할 때보다 높으면 상승이 맞음, 낮으면 하락이 맞음이에요. (새 계산 방식을 쓴 12월 17일 예측부터)"));
    if (R?.some(r => r.wide)) {
      const sc = el("div", "av-scope"); sc.setAttribute("role", "tablist");
      for (const [v, t, s] of [[false, "🤖 대표 상품", "아침 AI 예측 · 내 상품"], [true, "🔭 ETF 전체·지수", "계산식이 방향을 말한 것"]]) { const b = el("button", v === wideOn ? "on" : ""); b.type = "button"; b.setAttribute("role", "tab"); b.setAttribute("aria-selected", String(v === wideOn)); b.append(el("b", null, t), el("small", null, s)); b.onclick = () => { wideOn = v; store.set("aiVdWide", v); draw(); }; sc.append(b); }
      head.append(sc);
    } else wideOn = false;
    if (wideOn && conf === "hold") conf = "all";
    const tabs = el("div", "av-tabs"); tabs.setAttribute("role", "tablist");
    for (const x of HZ) {
      const n = R ? R.filter(r => r.horizon === x.h && pass(r)) : [], g = n.filter(isG), k = g.filter(r => r.outcome === 1).length;
      const b = el("button", hz === x.h ? "on" : null); b.type = "button"; b.setAttribute("role", "tab"); b.setAttribute("aria-selected", String(hz === x.h));
      b.append(el("b", null, x.tab), el("small", null, g.length ? `${k}/${g.length} 맞음` : n.some(isDone) ? "방향 예측 없음" : n.length ? "채점 전" : "기록 없음"));
      b.onclick = () => { hz = x.h; store.set("aiVdHz", hz); draw(); };
      tabs.append(b);
    }
    head.append(tabs);
    // 확신 나누기 줄: 지금 기간 안에서 묶음마다 맞은 수
    const seg = el("div", "av-conf"); seg.setAttribute("role", "tablist");
    const inHz = R ? R.filter(r => r.horizon === hz && scope(r)) : [];
    for (const x of CONF) {
      if (wideOn && x.c === "hold") continue;
      const xs = inHz.filter(r => x.c === "all" || confOf(r) === x.c), g = xs.filter(isG), k = g.filter(r => r.outcome === 1).length;
      const b = el("button", `${conf === x.c ? "on " : ""}c-${x.c}`); b.type = "button"; b.title = x.hint; b.setAttribute("role", "tab"); b.setAttribute("aria-selected", String(conf === x.c));
      b.append(el("b", null, x.tab), el("small", null, g.length ? `${k}/${g.length} 맞음 · ${Math.round(k / g.length * 100)}%` : xs.length ? `${xs.length}개 채점 전` : "없음"));
      b.onclick = () => { conf = x.c; store.set("aiVdConf", conf); draw(); };
      seg.append(b);
    }
    head.append(seg);
    if (conf !== "all") head.append(el("small", "av-muted", conf === "sure"
      ? "🎯 확률이 65% 이상이었던 예측만 모았어요. 이런 날이 드물어도, 맞는 비율이 높으면 쓸 만한 신호예요."
      : "🤷 방향을 말할 근거가 약했던 것이에요. 맞음·틀림에 세지 않고, 80% 범위 안에 들었는지만 봐요."));
    box.append(head);
    if (err) { box.append(el("p", "av-err", `불러오지 못했어요: ${err.message || err}`)); return; }
    if (!rows) { box.append(el("p", "av-muted", loading ? "불러오는 중…" : "")); return; }
    const X = HZ.find(x => x.h === hz), mine = R.filter(r => r.horizon === hz && pass(r));
    if (!mine.length && conf !== "all" && inHz.length) {
      const p = el("p", "av-empty", `'${X.what}' 예측 중 ${conf === "sure" ? "또렷한 예측" : "모르겠음"}은 아직 없어요. `);
      const b = el("button", "av-link", "전체 보기"); b.type = "button"; b.onclick = () => { conf = "all"; store.set("aiVdConf", conf); draw(); };
      p.append(b); box.append(p); return;
    }
    if (!mine.length) {
      box.append(el("p", "av-empty", `아직 채점할 '${X.what}' 예측이 없어요. 매일 아침 7시 반에 새 예측이 쌓여요.`));
      return;
    }
    // 날짜 칩
    const days = [...new Set(mine.map(r => r.day))].sort().reverse();
    const stat = d => { const xs = mine.filter(r => r.day === d), g = xs.filter(isG); return { n: xs.length, g: g.length, k: g.filter(r => r.outcome === 1).length, done: xs.filter(isDone).length }; };
    let day = daySel[hz];
    if (!days.includes(day)) day = days.find(d => { const x = stat(d); return x.g > 0 && x.done * 2 >= x.n; }) || days.find(d => stat(d).g > 0) || days[0];   // 처음엔 절반 넘게 채점된 가장 최근 날
    const chips = el("div", "av-days");
    chips.append(el("small", "av-muted", "예측한 날"));
    for (const d of days.slice(0, 14)) {
      const s = stat(d), b = el("button", `${d === day ? "on " : ""}${s.g ? (s.k / s.g >= 0.5 ? "good" : "bad") : "wait"}`); b.type = "button";
      b.append(el("b", null, mdw(d)), el("small", null, s.g ? `${s.k}/${s.g}${s.done < s.n ? ` +${s.n - s.done}⏳` : ""}` : s.done ? "방향 없음" : "⏳ 채점 전"));
      b.onclick = () => { daySel[hz] = d; draw(); };
      chips.append(b);
    }
    box.append(chips);

    // 고른 날 요약
    const xs = mine.filter(r => r.day === day), g = xs.filter(isG), k = g.filter(r => r.outcome === 1).length, w = xs.filter(r => r.outcome == null).length, un = xs.filter(r => r.outcome === 3).length;
    const sum = el("div", "av-sum");
    const big = el("div", "av-big");
    big.append(el("small", null, `${mdw(day)}에 한 '${X.what}' 예측${conf === "sure" ? " · 🎯 또렷한 예측만" : conf === "hold" ? " · 🤷 모르겠음만" : ""}`),
      el("b", null, g.length ? `${g.length}개 중 ${k}개 맞음` : un && !w ? `모두 모르겠음 (${un}개)` : `${xs.length}개 — 아직 채점 전`),
      el("span", g.length ? (k / g.length > 0.5 ? "av-good" : k / g.length < 0.5 ? "av-bad" : "av-muted") : "av-muted", g.length ? `맞은 비율 ${Math.round(k / g.length * 100)}%${un ? ` · 모르겠음 ${un}개는 빼고 셈` : ""}${w ? ` · ${w}개는 채점 기다리는 중` : ""}` : w ? `채점: ${dueTxt(xs.find(r => r.outcome == null))}` : un ? "방향을 말하지 않은 날이에요 — 범위 안에 들었는지만 봐요" : ""));
    sum.append(big);
    const bar = el("div", "av-bar");
    for (const [n, c, t] of [[k, "hit", "맞음"], [g.length - k, "miss", "틀림"], [un, "draw", "모르겠음"], [w, "wait", "채점 전"]]) if (n) { const s = el("span", c, `${t} ${n}`); s.style.flex = String(n); bar.append(s); }
    sum.append(bar);
    const inr = xs.filter(r => r.inR != null);
    if (inr.length) sum.append(el("small", "av-muted", `📏 80% 범위: ${inr.length}개 중 ${inr.filter(r => r.inR).length}개가 범위 안에서 끝났어요.`));
    const allG = mine.filter(isG), allK = allG.filter(r => r.outcome === 1).length;
    sum.append(el("small", "av-muted", `동전 던지기라면 50%예요. 이 기간${conf === "sure" ? " 또렷한 예측" : conf === "hold" ? " 모르겠음" : " 예측"} 전체(12/17부터): ${allG.length ? `${allG.length}번 중 ${allK}번 맞음 (${Math.round(allK / allG.length * 100)}%)` : "아직 채점된 것 없음"}.`));
    // 이 기간(최근 50일) 틀린 이유 모아 보기
    const miss = allG.filter(r => r.outcome === 0);
    if (miss.length) {
      const cnt = new Map(); for (const r of miss) { const c = causeOf(r)?.tag; if (c) cnt.set(c, (cnt.get(c) || 0) + 1); }
      const why = el("div", "av-whysum");
      why.append(el("small", "av-muted", `틀린 ${miss.length}번의 첫 원인`));
      for (const [t, n] of [...cnt].sort((a, b) => b[1] - a[1])) why.append(el("span", `av-tag ${TAGC[t] || ""}`, `${t} ${n}`));
      const up = allG.filter(r => r.call === "up"), dn = allG.filter(r => r.call === "down"), hi = allG.filter(r => confOf(r) === "sure");
      const pc = xs => `${xs.filter(r => r.outcome === 1).length}/${xs.length}`;
      why.append(el("small", "av-muted av-wide", `상승 예측 ${pc(up)} 맞음 · 하락 예측 ${pc(dn)} 맞음${hi.length ? ` · 또렷한 예측만 ${pc(hi)} 맞음` : ""}`));
      sum.append(why);
    }
    box.append(sum); { const o = conf !== "hold" && FCR.openBox?.(hz); if (o) box.append(o); }

    // 줄
    const groups = [["ai", wideOn ? "🔭 ETF 전체·지수 (화~토 아침 7시 10분, 계산식)" : "🔮 사이트 AI 예측 (매일 아침 7시 25분)"], ["cart", "🛒 [내 상품]에서 한 예측"]];
    for (const [src, title] of groups) {
      const gx = xs.filter(r => r.src === src);
      if (!gx.length) continue;
      const order = r => (r.outcome === 1 ? 0 : r.outcome === 0 ? 1 : r.outcome == null && !r.hold ? 2 : 3);
      gx.sort((a, b) => order(a) - order(b) || b.prob - a.prob);
      const sec = el("div", "av-sec");
      const gg = gx.filter(isG), gk = gg.filter(r => r.outcome === 1).length;
      sec.append(el("div", "av-sech", `${title} · ${gg.length ? `${gg.length}개 중 ${gk}개 맞음` : gx.some(isDone) ? "방향을 말한 것 없음" : `${gx.length}개 채점 전`}`));
      for (const r of gx) sec.append(rowEl(r));
      box.append(sec);
    }
    box.append(el("small", "av-muted", "읽는 법: \"▲ 상승 65%\" = 비슷한 날 100번이면 65번꼴로 올랐다는 뜻. 맞음이 곧 수익은 아니에요(위 ⏰ 칸). 채점은 종가끼리 견준 것(주식·지수는 다음 영업일 오후에 들어와서 하루 늦게 채점될 수 있어요). 같은 날 여러 상품이 함께 움직이므로 하루 성적만으로 실력을 판단하긴 어려워요 — 위 '전체' 숫자와 아래 '이 성적, 믿어도 될까?'를 함께 보세요. 투자 권유가 아니에요."), trustBox(R), ...(globalThis.NEWSTEST ? [NEWSTEST.box()] : []));
  }
  // ── 이 성적, 믿어도 될까? ── 실력 범위 · 말한 확률 vs 실제 · 80% 범위 · 상품별(지금 고른 대표/ETF 전체, 모든 기간)
  const pct = (k, n) => (n ? Math.round(k / n * 100) : 0), hits = xs => xs.filter(r => r.outcome === 1).length;
  // 윌슨 95% 범위: 표본이 적을 때 진짜 맞히는 비율이 있을 법한 범위
  function wilson(k, n) {
    const z = 1.96, p = k / n, d = 1 + z * z / n, c = p + z * z / (2 * n), m = z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n));
    return [Math.max(0, Math.round((c - m) / d * 100)), Math.min(100, Math.round((c + m) / d * 100))];
  }
  function barRow(lab, xs, mark) {
    const a = pct(hits(xs), xs.length), r = el("div", `av-cal${xs.length < 5 ? " thin" : ""}`), b = el("span", "av-cbar"), f = el("i", a >= mark ? "ok" : "low"), m = el("b");
    f.style.width = `${a}%`; m.style.left = `${mark}%`; b.append(f, m); r.append(el("span", null, lab), b, el("span", "av-cv", `${a}% (${hits(xs)}/${xs.length})`)); return r;
  }
  let trustOpen = false;
  function trustBox(R) {
    const all = R.filter(scope), G = all.filter(isG), d = el("details", "av-trust"); d.open = trustOpen; d.ontoggle = () => { trustOpen = d.open; };
    d.append(el("summary", null, "📐 이 성적, 믿어도 될까? (말한 확률 vs 실제 · 상품별)"));
    if (!G.length) { d.append(el("p", "av-muted", "아직 채점된 예측이 없어요. 매일 밤 9시 반에 채점돼요.")); return d; }
    const n = G.length, k = hits(G), [lo, hi] = wilson(k, n), mv = G.filter(r => Number(r.move)), up = pct(mv.filter(r => Number(r.move) > 0).length, mv.length);
    d.append(el("p", null, `모든 기간을 합쳐 ${n}번 중 ${k}번 맞음(${pct(k, n)}%). 표본이 이만큼일 때 진짜 실력은 ${lo}~${hi}% 사이로 봐요. ${n < 30 ? "아직 적어서 판단하기 일러요." : lo > 50 ? "동전 던지기(50%)보다 낫다고 말할 수 있어요." : hi < 50 ? "동전 던지기보다 못했어요." : "아직 동전 던지기(50%)와 확실히 구별되지 않아요."} 늘 '상승'이라고만 했다면 ${up}%였어요.`));
    d.append(el("h4", null, "말한 확률만큼 맞았나?"), el("small", "av-muted", "막대 = 실제로 맞은 비율, 세로선 = AI 가 말한 확률. 막대가 선에 닿으면 확률이 정직한 거예요."));
    for (const [a, b] of [[55, 59], [60, 64], [65, 69], [70, 100]]) { const xs = G.filter(r => r.prob >= a && r.prob <= b); if (xs.length) d.append(barRow(b === 100 ? `${a}% 이상` : `${a}~${b}%`, xs, Math.round(xs.reduce((t, r) => t + r.prob, 0) / xs.length))); }
    const inr = all.filter(r => r.inR != null), ik = inr.filter(r => r.inR).length;
    if (inr.length) d.append(el("small", "av-muted", `📏 80% 범위: ${inr.length}번 중 ${ik}번(${pct(ik, inr.length)}%)이 범위 안에서 끝났어요. 80%에 가까울수록 범위가 정확한 거예요.`));
    const by = new Map(); for (const r of G) (by.get(r.key) || by.set(r.key, []).get(r.key)).push(r);
    d.append(el("h4", null, "상품별 (많이 채점된 순)"), el("small", "av-muted", "세로선 = 50%. 흐린 줄은 5번 미만이라 한두 번에 크게 바뀌어요."));
    for (const xs of [...by.values()].sort((a, b) => b.length - a.length || hits(b) / b.length - hits(a) / a.length).slice(0, 15)) d.append(barRow(`${xs[0].src === "cart" ? "🛒 " : ""}${xs[0].name || xs[0].pid || xs[0].code}`, xs, 50));
    d.append(el("small", "av-muted", "같은 날 여러 상품이 함께 오르내려서, 실제로 독립된 표본은 숫자보다 적어요. 과거 성적이 앞으로를 보장하지 않아요."));
    return d;
  }
  function rowEl(r) {
    const id = `${r.key}|${r.day}|${r.horizon}`, st = r.outcome === 1 ? "hit" : r.outcome === 0 ? "miss" : r.outcome === 3 ? "unk" : "wait";
    const rv = r.outcome === 0 ? reviews.get(`${r.src}|${r.fid}`)?.review : null;
    const d = el("details", `av-row ${st}`); if (open.has(id)) d.open = true;
    d.ontoggle = () => { if (d.open) open.add(id); else open.delete(id); };
    const s = el("summary");
    s.append(el("i", "av-ic", st === "hit" ? "✓" : st === "miss" ? "✗" : st === "unk" ? "?" : "⏳"),
      el("b", "av-nm", r.name || r.pid || r.code),
      r.hold ? el("span", "av-call", `🤷 모르겠음${FCR.range(r) ? ` · 범위 ${FCR.rangeTxt(FCR.range(r), r.unit)}` : ""}`) : el("span", `av-call ${r.call}`, `${r.call === "up" ? "▲ 상승" : "▼ 하락"} ${r.prob}%`));
    const v = el("span", "av-val");
    if (isDone(r)) v.append(el("small", null, `${fmtV(Number(r.base_value), r.unit)} → ${fmtV(Number(r.target_value), r.unit)} `), el("b", Number(r.move) > 0 ? "up" : Number(r.move) < 0 ? "down" : null, moveTxt(r.move, r.unit)));
    else v.append(el("small", null, `기준 ${r.base_value == null ? "그날 종가" : fmtV(Number(r.base_value), r.unit)} · ${dueTxt(r)}`));
    s.append(v);
    const cz = causeOf(r);
    if (cz) s.append(el("span", `av-tag ${TAGC[cz.tag] || ""}`, `원인: ${cz.tag}`));
    if (r.inR != null) s.append(el("span", "av-tag t-small", r.inR ? "📏 범위 안" : "📏 범위 밖"));
    if (rv?.actual) s.append(el("div", "av-rvline", `📰 ${rv.actual}`));
    d.append(s);
    const body = el("div", "av-why");
    body.append(el("small", "av-muted", `예측: ${mdw(r.day)} · 기준 ${String(r.base_date || "").slice(0, 10) ? md(String(r.base_date).slice(0, 10)) : "–"} 값${r.target_date ? ` → 결과 ${md(String(r.target_date).slice(0, 10))} 값` : ""}${r.src === "cart" ? " · 🛒 내 상품" : ""}`));
    if (r.reason) body.append(el("div", null, `💬 ${r.reason}`));
    if (r.flip && r.outcome !== 0) body.append(el("div", "av-muted", `↩ 틀리게 되는 경우: ${r.flip}`));
    if (rv) {
      const c = el("div", "av-review");
      c.append(el("b", null, "🧠 AI 돌아보기"), el("span", `av-cert c-${rv.certainty === "높음" ? "hi" : rv.certainty === "보통" ? "mid" : "lo"}`, `원인 추정 확신: ${rv.certainty}`));
      if (rv.ai_saw) c.append(el("div", null, `🤖 AI 가 본 것: ${rv.ai_saw}`));
      c.append(el("div", "av-rv-act", `📰 실제로는: ${rv.actual}`));
      if (rv.lesson) c.append(el("div", null, `📌 다음엔: ${rv.lesson}`));
      if (rv.evidence?.length) {
        c.append(el("small", "av-muted", "근거로 본 소식"));
        for (const e of rv.evidence) { const li = el("div", "av-news"), a = el("a", null, e.title); a.href = e.url; a.target = "_blank"; a.rel = "noopener noreferrer"; li.append(a, el("small", "av-muted", ` ${e.source || ""} · ${e.at ? md(kstDay(Date.parse(e.at))) : ""}`)); c.append(li); }
      }
      c.append(el("small", "av-muted", "같은 기간 소식과 값 움직임이 겹친다는 뜻이지, 원인이 증명된 건 아니에요. Claude 가 그 기간 뉴스 제목만 보고 썼어요."));
      body.append(c);
    } else if (r.outcome === 0 && !r.wide && Date.now() - Date.parse(`${String(r.target_date || r.day).slice(0, 10)}T00:00:00Z`) < 15 * DAY)
      body.append(el("small", "av-muted", "🧠 AI 돌아보기(그 기간 뉴스로 본 실제 이유)는 매일 밤 10시쯤 만들어져요."));
    if (cz) {
      const c = el("div", "av-cause");
      c.append(el("b", null, `🔍 ${rv ? "숫자로 본 원인" : "왜 틀렸을까"} — ${cz.tag}`));
      for (const t of cz.lines) c.append(el("div", null, `• ${t}`));
      if (cz.news.length) { c.append(el("small", "av-muted", "그 기간 관련 소식")); for (const n of cz.news) { const a = el("a", null, n.tr || n.title); a.href = "#"; a.onclick = e => { e.preventDefault(); if (typeof openItem === "function") { showTab("news"); openItem(n); } }; const li = el("div", "av-news"); li.append(a, el("small", "av-muted", ` ${n.source_name}`)); c.append(li); } }
      body.append(c);
    }
    if (isG(r)) body.append(el("div", st === "hit" ? "av-good" : "av-bad", st === "hit" ? `✅ ${r.call === "up" ? "올랐어요" : "내렸어요"} — 예측이 맞았어요.` : `❌ ${Number(r.move) > 0 ? "올랐어요" : Number(r.move) < 0 ? "내렸어요" : "그대로였어요"} — 예측과 반대였어요.`));
    d.append(body);
    return d;
  }

  // ── 탭에 붙이기: [AI 예측 결과 | 향후 예측] ──
  const VIEWS = [["result", "🧾 AI 예측 결과", "지난 예측, 맞았을까?"], ["future", "🔮 향후 예측", "앞으로 어떻게 될까?"]];
  let view = store.get("aiVdView", "result"); if (!VIEWS.some(v => v[0] === view)) view = "result";
  const nav = el("div", "av-nav"); nav.id = "aiVdNav"; nav.setAttribute("role", "tablist");
  const future = el("section", "fu-box"); future.id = "aiFuture"; future.setAttribute("role", "tabpanel"); box.setAttribute("role", "tabpanel");
  for (const [v, t1, t2] of VIEWS) {
    const b = nav.appendChild(el("button")); b.type = "button"; b.dataset.view = v; b.setAttribute("role", "tab"); b.setAttribute("aria-controls", v === "result" ? "aiVerdict" : "aiFuture");
    b.append(el("b", null, t1), el("small", null, t2)); b.onclick = () => setView(v);
  }
  const onTab = () => $("side")?.dataset.tab === "reflect";
  const fill = force => (view === "result" ? load(force) : globalThis.AIFUTURE?.load(future, force));
  function setView(v) {
    if (VIEWS.some(x => x[0] === v)) view = v;
    store.set("aiVdView", view);
    for (const b of nav.children) { const on = b.dataset.view === view; b.className = on ? "on" : ""; b.setAttribute("aria-selected", String(on)); }
    box.hidden = view !== "result"; future.hidden = view !== "future";
    if (onTab()) fill();
  }
  (function mount(n = 0) { const p = $("reflect"); if (p) p.append(nav, box, future); else if (n < 80) setTimeout(() => mount(n + 1), 250); })();
  setView(view);
  if (typeof showTab === "function") {
    const base = showTab;
    // eslint-disable-next-line no-global-assign
    showTab = function (tab, symbol) { base.call(this, tab, symbol); if (tab === "reflect") fill(); };
  }
  setInterval(() => { if (onTab() && !document.hidden) fill(); }, 5 * 60e3);     // 안에서 10분 기억 — 그보다 자주 받지 않음
  globalThis.AIVERDICT = { load, fetch: ensure, rows: () => rows, dueOf, setView, view: () => view, redraw: () => { if (onTab()) fill(); } };

  const css = document.createElement("style");
  css.textContent = `
#aiVerdict { --av-hit: #22c55e; --av-miss: #ef4444; --av-wait: #94a3b8; display: grid; gap: 10px; margin: 0 0 14px; padding: 14px; border-radius: 14px; border: 1px solid rgba(139, 92, 246, .45);
  background: linear-gradient(135deg, rgba(99, 102, 241, .14), rgba(13, 148, 136, .07)), var(--panel); min-width: 0; }
#aiVerdict, #aiVerdict * { word-break: keep-all; overflow-wrap: anywhere; }
.av-head { display: grid; gap: 8px; }
.av-title { font-size: 19px; font-weight: 800; letter-spacing: -.2px; }
.av-head p { margin: 0; font-size: 13px; line-height: 1.55; color: var(--muted); }
.av-muted { color: var(--muted); } small.av-muted { font-size: 11.5px; line-height: 1.55; } .av-err { color: #f87171; } .av-empty { margin: 0; padding: 12px; border-radius: 10px; background: rgba(127, 127, 127, .07); font-size: 13.5px; }
.av-tabs { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 6px; }
.av-tabs button { display: grid; gap: 1px; padding: 8px 6px; border-radius: 11px; border: 1px solid var(--line, #2a3340); background: var(--bg); color: var(--text); cursor: pointer; text-align: center; }
.av-tabs button b { font-size: 14.5px; } .av-tabs button small { font-size: 11px; color: var(--muted); }
.av-tabs button.on { background: linear-gradient(135deg, #6366f1, #8b5cf6); border-color: transparent; color: #fff; box-shadow: 0 3px 10px rgba(99, 102, 241, .35); } .av-tabs button.on small { color: rgba(255, 255, 255, .85); }
.av-days { display: flex; gap: 5px; overflow-x: auto; align-items: center; padding-bottom: 2px; } .av-days > small { flex: none; margin-right: 2px; }
.av-days button { flex: none; display: grid; gap: 0; padding: 4px 9px; border-radius: 9px; border: 1px solid var(--line, #2a3340); background: transparent; color: var(--text); cursor: pointer; text-align: center; }
.av-days button b { font-size: 12.5px; } .av-days button small { font-size: 10.5px; color: var(--muted); }
.av-days button.good { border-color: rgba(34, 197, 94, .5); } .av-days button.bad { border-color: rgba(239, 68, 68, .5); }
.av-days button.on { background: rgba(139, 92, 246, .22); border-color: #8b5cf6; box-shadow: 0 0 0 1px #8b5cf6; }
.av-sum { display: grid; gap: 7px; padding: 12px; border-radius: 12px; background: var(--panel); border: 1px solid var(--line, #2a3340); }
.av-big { display: flex; flex-wrap: wrap; gap: 4px 10px; align-items: baseline; } .av-big small { width: 100%; color: var(--muted); font-size: 12px; } .av-big b { font-size: 22px; font-weight: 800; letter-spacing: -.3px; } .av-big span { font-weight: 700; font-size: 13.5px; }
.av-good { color: var(--av-hit); } .av-bad { color: var(--av-miss); }
.av-bar { display: flex; gap: 3px; height: 24px; border-radius: 8px; overflow: hidden; font-size: 11.5px; font-weight: 800; }
.av-bar span { display: grid; place-items: center; color: #fff; min-width: 44px; white-space: nowrap; } .av-bar .hit { background: var(--av-hit); } .av-bar .miss { background: var(--av-miss); } .av-bar .wait { background: rgba(148, 163, 184, .35); color: var(--text); }
.av-sec { display: grid; gap: 5px; } .av-sech { font-size: 13.5px; font-weight: 800; margin-top: 2px; }
.av-row { border: 1px solid var(--line, #2a3340); border-left: 4px solid var(--av-wait); border-radius: 10px; background: rgba(127, 127, 127, .04); }
.av-row.hit { border-left-color: var(--av-hit); } .av-row.miss { border-left-color: var(--av-miss); }
.av-row > summary { cursor: pointer; list-style: none; display: flex; flex-wrap: wrap; gap: 4px 8px; align-items: center; padding: 8px 10px; } .av-row > summary::-webkit-details-marker { display: none; }
.av-ic { flex: none; width: 22px; height: 22px; border-radius: 50%; display: grid; place-items: center; font-style: normal; font-weight: 900; font-size: 12px; color: #fff; background: var(--av-wait); }
.av-row.hit .av-ic { background: var(--av-hit); } .av-row.miss .av-ic { background: var(--av-miss); } .av-row.wait .av-ic { background: transparent; border: 1px solid var(--line, #2a3340); font-size: 11px; }
.av-nm { font-size: 14px; } .av-call { font-size: 12.5px; font-weight: 800; padding: 1px 8px; border-radius: 999px; border: 1px solid currentColor; }
.av-call.up { color: var(--up); } .av-call.down { color: var(--down); }
.av-val { margin-left: auto; font-size: 12.5px; text-align: right; } .av-val small { color: var(--muted); } .av-val b { font-size: 13.5px; } .av-val .up { color: var(--up); } .av-val .down { color: var(--down); }
.av-why { display: grid; gap: 4px; padding: 0 12px 10px 40px; font-size: 13px; line-height: 1.6; }
.av-nav { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin: 4px 0 12px; }
.av-nav button { display: grid; gap: 1px; padding: 10px 8px; border-radius: 13px; border: 1px solid var(--line, #2a3340); background: var(--panel); color: var(--text); cursor: pointer; text-align: center; }
.av-nav button b { font-size: 16.5px; font-weight: 800; letter-spacing: -.2px; } .av-nav button small { font-size: 11.5px; color: var(--muted); }
.av-nav button.on { border-color: #8b5cf6; box-shadow: 0 0 0 1px #8b5cf6; background: linear-gradient(135deg, rgba(99, 102, 241, .28), rgba(139, 92, 246, .22)), var(--panel); }
#aiVerdict[hidden], #aiFuture[hidden] { display: none; }
.av-tag { font-size: 11.5px; font-weight: 700; padding: 1px 8px; border-radius: 999px; border: 1px solid var(--tc, #94a3b8); color: var(--tc, #94a3b8); background: rgba(127, 127, 127, .06); white-space: nowrap; }
.t-small { --tc: #94a3b8; } .t-mkt { --tc: #38bdf8; } .t-big { --tc: #f59e0b; } .t-dir { --tc: #f472b6; }
.av-scope { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px; margin: 8px 0; } .av-scope button { display: grid; gap: 1px; padding: 7px 8px; border-radius: 10px; border: 1px solid var(--line, #2a3340); background: transparent; color: var(--text); cursor: pointer; } .av-scope button.on { border-color: var(--accent, #818cf8); background: color-mix(in srgb, var(--accent, #818cf8) 16%, transparent); } .av-scope small { color: var(--muted); font-size: 11.5px; }
.av-conf { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 6px; }
.av-conf button { display: grid; gap: 1px; padding: 6px 6px; border-radius: 10px; border: 1px dashed var(--line, #2a3340); background: transparent; color: var(--text); cursor: pointer; text-align: center; }
.av-conf button b { font-size: 13px; } .av-conf button small { font-size: 10.5px; color: var(--muted); }
.av-conf button.on { border-style: solid; border-color: #8b5cf6; background: rgba(139, 92, 246, .18); }
.av-conf button.c-sure.on { border-color: #f59e0b; background: rgba(245, 158, 11, .16); } .av-conf button.c-hold.on { border-color: #94a3b8; background: rgba(148, 163, 184, .14); }
.av-trust { padding: 9px 12px; border-radius: 11px; border: 1px solid var(--line, #2a3340); background: var(--panel); font-size: 13px; line-height: 1.6; } .av-trust > summary { cursor: pointer; font-weight: 700; font-size: 13.5px; }
#aiVerdict .av-trust h4 { margin: 12px 0 0; font-size: 13.5px; color: var(--text); } .av-trust p { margin: 8px 0 0; } .av-trust > small { display: block; }
.av-cal { display: grid; grid-template-columns: minmax(84px, 34%) 1fr 92px; gap: 8px; align-items: center; margin: 6px 0; font-size: 12.5px; } .av-cal.thin { opacity: .55; } .av-cv { text-align: right; font-weight: 700; white-space: nowrap; }
.av-cbar { position: relative; height: 10px; border-radius: 5px; background: var(--line, #2a3340); } .av-cbar i { position: absolute; left: 0; top: 0; bottom: 0; border-radius: 5px; background: #f59e0b; } .av-cbar i.ok { background: var(--av-hit); } .av-cbar b { position: absolute; top: -3px; bottom: -3px; width: 2px; margin-left: -1px; background: var(--text); }
.av-link { border: 0; background: none; color: #8b5cf6; font-weight: 700; cursor: pointer; padding: 0; text-decoration: underline; }
.av-whysum { display: flex; flex-wrap: wrap; gap: 5px; align-items: center; padding-top: 6px; border-top: 1px dashed var(--line, #2a3340); } .av-wide { width: 100%; }
.av-bar .draw { background: rgba(148, 163, 184, .7); }
.av-rvline { width: 100%; padding-left: 30px; font-size: 12.5px; line-height: 1.5; color: var(--text); opacity: .9; }
.av-review { display: grid; gap: 4px; padding: 9px 11px; border-radius: 10px; background: rgba(99, 102, 241, .08); border: 1px solid rgba(139, 92, 246, .35); }
.av-review > b { font-size: 13.5px; } .av-rv-act { font-weight: 700; }
.av-cert { justify-self: start; font-size: 11px; font-weight: 700; padding: 0 7px; border-radius: 999px; border: 1px solid currentColor; }
.av-cert.c-hi { color: #22c55e; } .av-cert.c-mid { color: #f59e0b; } .av-cert.c-lo { color: #94a3b8; }
html[data-theme="light"] .av-cert.c-hi { color: #15803d; } html[data-theme="light"] .av-cert.c-mid { color: #b45309; }
.av-cause { display: grid; gap: 3px; padding: 8px 10px; border-radius: 9px; background: rgba(239, 68, 68, .07); border: 1px solid rgba(239, 68, 68, .25); }
.av-cause b { font-size: 13px; } .av-news { font-size: 12.5px; } .av-news a { color: var(--text); }
html[data-theme="light"] .t-mkt { --tc: #0369a1; } html[data-theme="light"] .t-big { --tc: #b45309; } html[data-theme="light"] .t-dir { --tc: #be185d; } html[data-theme="light"] .t-small { --tc: #64748b; }
html[data-theme="light"] #aiVerdict { --av-hit: #16a34a; --av-miss: #dc2626; }
@media (max-width: 600px) { .av-rvline { padding-left: 0; } .av-tabs button { padding: 7px 3px; } .av-tabs button b { font-size: 13px; } .av-conf button b { font-size: 12px; } .av-val { margin-left: 30px; width: 100%; text-align: left; } .av-why { padding-left: 12px; } .av-big b { font-size: 19px; } }
`;
  document.head.append(css);
})();
