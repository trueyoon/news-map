// 💼 내 자산 2단계 — 🧩 구성 · ⚠️ 위험 · 📰 내 종목 소식 (2026-12-04 사용자 "2단계 시작해")
// - my-assets.js 가 불러옴(index.html 수정 없음, SQL 없음 — 이미 있는 표만 읽음: my_prices(보유 종목 1년 종가)·hist_series(코스피 10년)·ev_stats(공시 뒤 주가 통계))
// - 전부 브라우저 계산. 수량·금액은 어디에도 보내지 않음. 사라·팔라는 말 없음 — "지난 1년 이렇게 움직였다"는 기록 정리.
// - 구성: 종목·종류·계좌 비중, 집중도(가장 큰 종목·상위 3개·"실제로 나눠 담긴 종목 수"), ETF 이름으로 본 지역·자산 종류·통화(환율 영향)·주제
// - 위험: 지금 수량 그대로 1년 들고 있었다면 — 보통 하루 움직임·연 변동성·가장 크게 빠진 폭·가장 나빴던 날·코스피 대비(베타·상관),
//         종목마다 흔들림·전체 흔들림 중 몫, 같이 움직이는 짝
// - 소식: 보유 종목마다 최근 3일 뉴스(종목 = 이름 판정 STK, ETF = 이름에서 고른 주제 ETFX) + DART 공시(중요 공시는 📌 + 과거 같은 종류 뒤 5거래일 시장 대비) + AI 예측(ETF)
(() => {
  const DAY = 864e5;
  const ymd = s => (/^\d{8}$/.test(s) ? `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}` : String(s).slice(0, 10));
  const isoDay = t => new Date(t + 9 * 36e5).toISOString().slice(0, 10);
  const COLORS = ["#6366f1", "#14b8a6", "#f59e0b", "#ec4899", "#22c55e", "#0ea5e9", "#a855f7", "#ef4444", "#84cc16", "#94a3b8"];

  // ── ETF 이름 → 지역·자산 종류·통화·주제 (이름으로 본 대략값) ──
  const REGION = [
    ["미국", /미국|S&P|나스닥|NASDAQ|다우|필라델피아|러셀|테슬라|엔비디아|애플|마이크로소프트|빅테크|FANG|US\b/i],
    ["중국·홍콩", /차이나|중국|CSI|항셍|홍콩|과창판|China/i],
    ["일본", /일본|니케이|TOPIX|Japan/i],
    ["인도", /인도(?!네시아)|니프티|Nifty|센섹스/i],
    ["베트남", /베트남|VN30/i],
    ["인도네시아", /인도네시아/],
    ["대만", /대만|TSMC/i],
    ["유럽", /유럽|유로스탁스|STOXX|독일|프랑스|영국/i],
    ["중남미", /브라질|라틴|멕시코/],
    ["세계", /글로벌|선진국|MSCI ?World|ACWI|세계|월드|Global/i],
  ];
  const ASSET = [
    ["채권", /국채|국고채|채권|회사채|단기채|통안|금리|CD|KOFR|SOFR|MMF|머니마켓|머니마켓액티브|하이일드|크레딧/i],
    ["금·원자재", /금현물|골드|금선물|Gold|원유|WTI|브렌트|은선물|실버|구리|농산물|곡물|천연가스|원자재|팔라듐|우라늄/i],
    ["통화", /달러선물|엔선물|일본엔|미국달러|위안/],
    ["부동산(리츠)", /리츠|REITs?|부동산|인프라/i],
  ];
  const LEV = /레버리지|인버스|2X|3X|곱버스/i;
  const HEDGED = /\(H\)|환헤지/;
  const CCY = { 미국: "달러", 세계: "달러 등", "중국·홍콩": "위안·홍콩달러", 일본: "엔", 인도: "루피", 베트남: "동", 인도네시아: "루피아", 대만: "대만달러", 유럽: "유로", 중남미: "헤알 등" };
  function classOf(h) {
    const name = String(h.name || "");
    if (h.kind !== "etf") return { region: "한국", asset: "주식", ccy: "원화", lev: false, themes: [] };
    const asset = (ASSET.find(([, re]) => re.test(name)) || ["주식"])[0];
    let region = (REGION.find(([, re]) => re.test(name)) || ["한국"])[0];
    if (asset === "금·원자재" && region === "한국" && !/KRX|금현물/.test(name)) region = "세계";   // 원유·구리 선물 = 세계 시장 값(달러)
    if (asset === "통화") region = /엔/.test(name) ? "일본" : /위안/.test(name) ? "중국·홍콩" : "미국";
    const hedged = HEDGED.test(name), krxGold = /KRX|금현물/.test(name) && asset === "금·원자재";
    const ccy = krxGold ? "원화 (금값은 국제 시세·환율 따라)" : region === "한국" ? "원화" : hedged ? "원화 (환헤지)" : CCY[region] || "외화";
    const themes = [];
    for (const t of globalThis.ETFX?.THEMES || []) if (t.etf?.test(name) && !(t.excl && t.excl.test(name))) themes.push(t.id);
    return { region, asset, ccy, lev: LEV.test(name), themes };
  }

  // ── 작은 그림 ──
  function stack(parts, total) {     // parts: [{label, v}] → 가로 막대 + 범례
    const box = el("div", "mi-stack");
    const bar = el("div", "mi-sbar");
    const legend = el("div", "mi-leg");
    parts.forEach((p, i) => {
      const w = total > 0 ? p.v / total * 100 : 0;
      if (w <= 0) return;
      const seg = el("i"); seg.style.width = `${w}%`; seg.style.background = p.color || COLORS[i % COLORS.length]; seg.title = `${p.label} ${w.toFixed(1)}%`;
      bar.append(seg);
      const lg = el("span"); const dot = el("b"); dot.style.background = p.color || COLORS[i % COLORS.length];
      lg.append(dot, `${p.label} ${w >= 10 ? Math.round(w) : w.toFixed(1)}%`);
      legend.append(lg);
    });
    box.append(bar, legend);
    return box;
  }
  const group = (rows, key) => {
    const m = new Map();
    for (const r of rows) { const k = key(r); m.set(k, (m.get(k) || 0) + r.v); }
    return [...m].map(([label, v]) => ({ label, v })).sort((a, b) => b.v - a.v);
  };
  const sec = (title, sub) => { const s = el("div", "mi-sec"); s.append(el("div", "mi-h", title)); if (sub) s.append(el("div", "mi-sub", sub)); return s; };

  // ═════════ 🧩 구성 ═════════
  function composition(ctx) {
    const { rows, hidden, short } = ctx;
    const out = el("div", "mi");
    const rs = rows.map(r => ({ ...r, v: r.value ?? r.cost, c: classOf(r.h) })).filter(r => r.v > 0).sort((a, b) => b.v - a.v);
    const total = rs.reduce((a, r) => a + r.v, 0);
    if (!rs.length || !(total > 0)) { out.append(el("div", "my-muted", "담은 종목이 있어야 구성을 볼 수 있어요.")); return out; }
    const w = r => r.v / total;

    // 집중도
    const s1 = sec("🧩 한눈에", "지금 값 기준 비중이에요.");
    const top1 = w(rs[0]) * 100, top3 = rs.slice(0, 3).reduce((a, r) => a + w(r), 0) * 100;
    const effN = 1 / rs.reduce((a, r) => a + w(r) ** 2, 0);
    const kpi = el("div", "mi-kpis");
    const k = (lbl, val, note) => { const b = el("div", "mi-kpi"); b.append(el("span", null, lbl), el("b", null, val)); if (note) b.append(el("small", null, note)); kpi.append(b); };
    k("가장 큰 종목", `${top1.toFixed(0)}%`, rs[0].h.name);
    if (rs.length >= 3) k("상위 3개", `${top3.toFixed(0)}%`);
    k("실제로 나눠 담긴 수", `약 ${effN.toFixed(1)}개`, `담은 종목 ${rs.length}개`);
    s1.append(kpi);
    const lines = [];
    if (top1 >= 40) lines.push(`'${rs[0].h.name}' 하나가 ${top1.toFixed(0)}% — 이 종목이 10% 움직이면 전체가 약 ${(top1 / 10).toFixed(1)}% 움직여요.`);
    if (rs.length >= 3 && effN < rs.length * 0.5) lines.push(`${rs.length}개를 담았지만 비중이 고르지 않아, 고르게 나눈 ${effN.toFixed(1)}개와 비슷하게 움직여요.`);
    if (effN >= rs.length * 0.8 && rs.length >= 3) lines.push("비중이 꽤 고르게 나뉘어 있어요.");
    for (const l of lines) s1.append(el("div", "mi-line", `• ${l}`));
    out.append(s1);

    // 종목 비중
    const s2 = sec("종목별 비중");
    const parts = rs.slice(0, 8).map(r => ({ label: r.h.name, v: r.v }));
    if (rs.length > 8) parts.push({ label: `그 밖 ${rs.length - 8}개`, v: rs.slice(8).reduce((a, r) => a + r.v, 0), color: "#94a3b8" });
    s2.append(stack(parts, total));
    out.append(s2);

    // 종류·계좌
    const s3 = sec("주식 · ETF");
    s3.append(stack(group(rs, r => (r.h.kind === "etf" ? "ETF" : "개별 주식")), total));
    const accts = group(rs, r => r.h.account || "(계좌 이름 없음)");
    if (accts.length > 1) { s3.append(el("div", "mi-sub2", "계좌별")); s3.append(stack(accts, total)); }
    out.append(s3);

    // 자산 종류·지역·통화 (ETF 는 이름으로 본 대략값)
    const s4 = sec("🌏 어디에 담겨 있나", "ETF 는 이름으로 나눈 대략값이에요(실제 담긴 종목은 운용사 자료). 개별 주식은 한국 · 주식 · 원화로 셈.");
    s4.append(el("div", "mi-sub2", "자산 종류")); s4.append(stack(group(rs, r => r.c.asset), total));
    s4.append(el("div", "mi-sub2", "지역")); s4.append(stack(group(rs, r => r.c.region), total));
    const ccy = group(rs, r => r.c.ccy);
    s4.append(el("div", "mi-sub2", "통화 (환율 영향)")); s4.append(stack(ccy, total));
    const fx = rs.filter(r => !/^원화/.test(r.c.ccy)).reduce((a, r) => a + r.v, 0);
    if (fx > 0) {
      const p = fx / total * 100;
      s4.append(el("div", "mi-line", `• 외화에 기대는 몫이 ${p.toFixed(0)}% — 다른 값이 그대로일 때 원/달러 등 환율이 10% 오르면 원화로 약 +${(p / 10).toFixed(1)}%${hidden() ? "" : ` (약 ${short(fx * 0.1)}원)`}, 10% 내리면 그만큼 줄어요.`));
    } else s4.append(el("div", "mi-line", "• 모두 원화 자산(또는 환헤지)이라 환율의 직접 영향은 작아요."));
    const lev = rs.filter(r => r.c.lev).reduce((a, r) => a + r.v, 0);
    if (lev > 0) s4.append(el("div", "mi-line mi-warn", `• 레버리지·인버스 ETF 가 ${(lev / total * 100).toFixed(0)}% — 하루 움직임의 몇 배로 움직이고, 오래 들고 있으면 지수와 다르게 벌어질 수 있어요.`));
    out.append(s4);

    // ETF 주제
    const themed = new Map();
    for (const r of rs) for (const id of r.c.themes) themed.set(id, (themed.get(id) || 0) + r.v);
    if (themed.size) {
      const s5 = sec("🏷 ETF 주제", "ETF 이름으로 본 주제 — 같은 주제가 여러 ETF 에 겹치면 합쳐서 셈. 개별 주식의 업종은 아직 안 셈.");
      const BY = globalThis.ETFX?.BY;
      const ps = [...themed].sort((a, b) => b[1] - a[1]).map(([id, v]) => ({ label: BY?.get(id)?.ko || id, v }));
      s5.append(stack(ps, total));
      out.append(s5);
    }
    return out;
  }

  // ═════════ ⚠️ 위험 ═════════
  let kospi = null, kospiAt = 0, kospiP = null;
  function loadKospi() {
    if (kospi && Date.now() - kospiAt < 6 * 3600e3) return Promise.resolve(kospi);
    return kospiP || (kospiP = (async () => {
      try {
        const r = await db.from("hist_series").select("d,c").eq("code", "KOSPI").maybeSingle();
        if (!r.error && r.data?.d?.length) {
          const since = isoDay(Date.now() - 400 * DAY), m = new Map();
          r.data.d.forEach((d, i) => { const dd = ymd(d); if (dd >= since) m.set(dd, Number(r.data.c[i])); });
          kospi = m; kospiAt = Date.now();
        }
      } catch { /* 코스피 없이 */ } finally { kospiP = null; }
      return kospi;
    })());
  }
  const mean = a => a.reduce((s, x) => s + x, 0) / (a.length || 1);
  const median = a => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
  const cov = (a, b) => { const ma = mean(a), mb = mean(b); let s = 0; for (let i = 0; i < a.length; i++) s += (a[i] - ma) * (b[i] - mb); return s / ((a.length - 1) || 1); };
  const sd = a => Math.sqrt(cov(a, a));
  function drawdown(vals, days) {
    let peak = vals[0], pi = 0, best = { dd: 0, from: days[0], to: days[0] };
    vals.forEach((v, i) => {
      if (v > peak) { peak = v; pi = i; }
      const dd = v / peak - 1;
      if (dd < best.dd) best = { dd, from: days[pi], to: days[i] };
    });
    return best;
  }
  // 지금 수량으로 1년: 공통 날짜(모든 포함 종목에 값이 있는 첫날부터, 빈 날은 앞 값)
  function build(rows, prices) {
    const since = isoDay(Date.now() - 365 * DAY);
    const use = [], short = [];
    for (const r of rows) {
      const ser = (prices.get(r.h.code) || []).filter(x => x.d >= since);
      if (ser.length >= 120) use.push({ r, ser }); else short.push(r.h.name);
    }
    if (!use.length) return { short };
    const start = use.map(u => u.ser[0].d).sort().at(-1);
    const days = [...new Set(use.flatMap(u => u.ser.map(x => x.d)))].filter(d => d >= start).sort();
    const cols = use.map(u => {
      const m = new Map(u.ser.map(x => [x.d, x.close])); let last = null;
      return days.map(d => { if (m.has(d)) last = m.get(d); return last; });
    });
    const qty = use.map(u => Number(u.r.h.qty));
    const V = days.map((_, t) => cols.reduce((a, c, i) => a + qty[i] * c[t], 0));
    const ret = a => a.slice(1).map((v, t) => v / a[t] - 1);
    return { short, use, days, cols, V, rp: ret(V), ri: cols.map(ret) };
  }
  function risk(ctx) {
    const { rows, S, hidden, short, pct, md } = ctx;
    const out = el("div", "mi");
    const b = build(rows, S.prices);
    if (!b.use) {
      out.append(el("div", "my-muted", rows.length ? "종가가 120일 넘게 쌓인 종목이 아직 없어요 — 종목을 담고 잠시 뒤 다시 열어 보세요." : "담은 종목이 있어야 위험을 볼 수 있어요."));
      return out;
    }
    const { days, V, rp, ri, use } = b;
    const nowV = V.at(-1);
    const s1 = sec("⚠️ 지금 구성을 1년 들고 있었다면", `지금 수량 그대로 ${md(days[0])} ~ ${md(days.at(-1))} (${rp.length}거래일) 종가로 다시 계산했어요. 지난 움직임일 뿐, 앞으로도 그렇다는 뜻은 아니에요.`);
    if (b.short.length) s1.append(el("div", "mi-sub", `종가가 아직 짧아 뺀 종목: ${b.short.join(", ")}`));
    const medAbs = median(rp.map(Math.abs)) * 100, vol = sd(rp) * Math.sqrt(250) * 100;
    const dd = drawdown(V, days);
    let wi = 0, bi = 0; rp.forEach((r, i) => { if (r < rp[wi]) wi = i; if (r > rp[bi]) bi = i; });
    const yr = (V.at(-1) / V[0] - 1) * 100;
    const kpi = el("div", "mi-kpis");
    const k = (lbl, val, note, cls) => { const x = el("div", "mi-kpi"); x.append(el("span", null, lbl), el("b", cls || null, val)); if (note) x.append(el("small", null, note)); kpi.append(x); };
    k("1년 변화", pct(yr), null, yr > 0 ? "up" : yr < 0 ? "down" : null);
    k("보통 하루 움직임", `±${medAbs.toFixed(2)}%`, hidden() ? null : `약 ${short(nowV * medAbs / 100)}원`);
    k("연 변동성", `${vol.toFixed(0)}%`, vol < 12 ? "작은 편" : vol < 25 ? "보통" : "큰 편");
    k("가장 크게 빠진 폭", pct(dd.dd * 100), dd.dd < 0 ? `${md(dd.from)} → ${md(dd.to)}` : null, "down");
    k("가장 나빴던 날", pct(rp[wi] * 100), md(days[wi + 1]), "down");
    k("가장 좋았던 날", pct(rp[bi] * 100), md(days[bi + 1]), "up");
    s1.append(kpi);
    out.append(s1);

    // 코스피 대비
    const s2 = sec("📊 코스피와 비교");
    const kBox = el("div", "mi-kbox", "코스피 자료를 불러오는 중…");
    s2.append(kBox);
    out.append(s2);
    loadKospi().then(km => {
      kBox.replaceChildren();
      if (!km || !km.size) { kBox.append(el("div", "my-muted", "코스피 자료를 못 읽었어요.")); return; }
      let last = null; const kv = days.map(d => { if (km.has(d)) last = km.get(d); return last; });
      const pairs = [];
      for (let t = 1; t < days.length; t++) if (kv[t] != null && kv[t - 1] != null && km.has(days[t])) pairs.push([rp[t - 1], kv[t] / kv[t - 1] - 1]);
      if (pairs.length < 60) { kBox.append(el("div", "my-muted", "겹치는 날이 적어 비교하지 않았어요.")); return; }
      const a = pairs.map(p => p[0]), m = pairs.map(p => p[1]);
      const beta = cov(a, m) / cov(m, m), corr = cov(a, m) / (sd(a) * sd(m));
      const kFirst = kv.find(v => v != null), kYr = (kv.at(-1) / kFirst - 1) * 100, kVol = sd(m) * Math.sqrt(250) * 100;
      const kDD = drawdown(kv.map((v, i) => v ?? kFirst), days);
      const t = el("table", "mi-tbl");
      const tr = (cells, th) => { const r = el("tr"); cells.forEach((c, i) => r.append(el(th || !i ? "th" : "td", null, c))); t.append(r); };
      tr(["", "내 자산", "코스피"], true);
      tr(["1년 변화", pct(yr), pct(kYr)]);
      tr(["연 변동성", `${vol.toFixed(0)}%`, `${kVol.toFixed(0)}%`]);
      tr(["가장 크게 빠진 폭", pct(dd.dd * 100), pct(kDD.dd * 100)]);
      kBox.append(t);
      const words = corr >= 0.8 ? "거의 같이" : corr >= 0.5 ? "꽤 같이" : corr >= 0.2 ? "조금 같이" : corr > -0.2 ? "따로" : "반대로";
      kBox.append(el("div", "mi-line", `• 코스피와 ${words} 움직였어요 (같이 움직인 정도 ${corr.toFixed(2)}, 1 = 똑같이).`));
      kBox.append(el("div", "mi-line", `• 코스피가 하루 1% 움직일 때 평균 약 ${beta.toFixed(2)}% 움직였어요(베타 ${beta.toFixed(2)}).`));
      if (corr >= 0.3) kBox.append(el("div", "mi-line", `• 이 관계가 그대로라면 코스피가 10% 빠질 때 약 ${(beta * 10).toFixed(1)}%${hidden() ? "" : ` (약 ${short(nowV * beta * 0.1)}원)`} 빠지는 셈 — 과거 1년 기준이고 예측이 아니에요.`));
    });

    // 종목별
    const s3 = sec("종목마다", "전체 흔들림 중 몫 = 이 종목이 전체 움직임에 보탠 정도(비중 × 전체와 같이 움직인 정도). 합치면 100%.");
    const total = use.reduce((a, u, i) => a + Number(u.r.h.qty) * b.cols[i].at(-1), 0);
    const varP = cov(rp, rp);
    const t = el("table", "mi-tbl");
    const hr = el("tr"); for (const c of ["종목", "비중", "1년", "연 변동성", "가장 크게 빠진 폭", "흔들림 중 몫"]) hr.append(el("th", null, c)); t.append(hr);
    const contrib = use.map((u, i) => (Number(u.r.h.qty) * b.cols[i].at(-1) / total) * cov(ri[i], rp) / (varP || 1));
    const csum = contrib.reduce((a, x) => a + x, 0) || 1;
    use.map((u, i) => ({ u, i })).sort((x, y) => contrib[y.i] - contrib[x.i]).forEach(({ u, i }) => {
      const c = b.cols[i], wgt = Number(u.r.h.qty) * c.at(-1) / total * 100;
      const r = el("tr");
      r.append(el("th", null, u.r.h.name), el("td", null, `${wgt.toFixed(0)}%`), el("td", (c.at(-1) / c[0] - 1) >= 0 ? "up" : "down", pct((c.at(-1) / c[0] - 1) * 100)),
        el("td", null, `${(sd(ri[i]) * Math.sqrt(250) * 100).toFixed(0)}%`), el("td", null, pct(drawdown(c, days).dd * 100)));
      const share = contrib[i] / csum * 100, cell = el("td", "mi-share");
      const bar = el("i"); bar.style.width = `${Math.max(0, Math.min(100, share))}%`; cell.append(bar, el("span", null, `${share.toFixed(0)}%`));
      r.append(cell);
      t.append(r);
    });
    const wrap = el("div", "mi-tw"); wrap.append(t); s3.append(wrap);
    const big = use.map((u, i) => ({ n: u.r.h.name, w: Number(u.r.h.qty) * b.cols[i].at(-1) / total, s: contrib[i] / csum })).filter(x => x.s - x.w > 0.15).sort((x, y) => y.s - y.w - (x.s - x.w))[0];
    if (big) s3.append(el("div", "mi-line", `• '${big.n}'은 비중 ${(big.w * 100).toFixed(0)}%인데 흔들림의 ${(big.s * 100).toFixed(0)}%를 차지해요 — 전체 움직임이 이 종목에 많이 달려 있어요.`));
    out.append(s3);

    // 같이 움직이는 짝
    if (use.length >= 2) {
      const ps = [];
      for (let i = 0; i < use.length; i++) for (let j = i + 1; j < use.length; j++) ps.push({ a: use[i].r.h.name, b: use[j].r.h.name, c: cov(ri[i], ri[j]) / (sd(ri[i]) * sd(ri[j]) || 1) });
      ps.sort((x, y) => y.c - x.c);
      const s4 = sec("🔗 같이 움직이는 짝", "하루 움직임이 얼마나 닮았나(1 = 똑같이, 0 = 따로, −1 = 반대로).");
      const show = [...ps.filter(p => p.c >= 0.6).slice(0, 4), ...ps.filter(p => p.c <= -0.2).slice(-2)];
      if (!show.length) show.push(...ps.slice(0, 2));
      for (const p of show) {
        const r = el("div", "mi-pair");
        const w = p.c >= 0.8 ? "거의 같이" : p.c >= 0.6 ? "꽤 같이" : p.c >= 0.3 ? "조금 같이" : p.c > -0.2 ? "따로" : "반대로";
        const bar = el("span", "mi-pbar"); const f = el("i"); f.style.width = `${Math.abs(p.c) * 50}%`; f.style[p.c >= 0 ? "left" : "right"] = "50%"; f.className = p.c >= 0 ? "pos" : "neg"; bar.append(f);
        r.append(el("span", null, `${p.a} · ${p.b}`), bar, el("b", null, `${w} ${p.c.toFixed(2)}`));
        s4.append(r);
      }
      if (ps[0].c >= 0.8) s4.append(el("div", "mi-line", `• '${ps[0].a}'와 '${ps[0].b}'는 거의 같이 움직여서, 둘로 나눠 담은 효과가 작아요.`));
      out.append(s4);
    }
    return out;
  }

  // ═════════ 📰 내 종목 소식 ═════════
  const DART_KO = { contract: "수주·공급계약", contractEnd: "계약 해지", rights: "유상증자", bonus: "무상증자", bond: "CB·BW 발행", buyback: "자사주 취득·소각", selfSell: "자사주 처분",
    owner: "최대주주 변경", mna: "합병·인수·자산 거래", halt: "거래정지·상장 관련", earnings: "실적", dividend: "배당", reduce: "감자", risk: "위험 사건", key: "주요 경영사항" };
  let evStats = null, evAt = 0;
  async function loadEv() {
    if (evStats && Date.now() - evAt < 3600e3) return evStats;
    try { const r = await db.from("ev_stats").select("type,h,n,med_ab,up_pct").eq("h", 5); if (!r.error) { evStats = new Map((r.data || []).map(x => [x.type, x])); evAt = Date.now(); } } catch { /* 없이 */ }
    return evStats;
  }
  // 종목 이름 사전: 상위 200(stk_items) + 내 종목 — 내 종목만으로 만들면 "HD Hyundai" 가 현대차로 잡힘(긴 이름이 이기게 전체 목록으로)
  let top = null, topAt = 0, topP = null;
  function loadTop() {
    if (top && Date.now() - topAt < 6 * 3600e3) return Promise.resolve(top);
    return topP || (topP = (async () => {
      try { const r = await db.from("stk_items").select("code,name,rank").eq("active", true).order("rank").limit(500); if (!r.error && r.data) { top = r.data; topAt = Date.now(); } } catch { /* 내 종목만 */ }
      finally { topP = null; }
      if (top) globalThis.MYASSETS?.render?.();
      return top;
    })());
  }
  const JUNK = /^\[(표|포토|부고|인사|게시판|날씨|오늘의 운세)\]/;
  let cache = { key: "", map: null };
  // 보유 종목마다 최근 3일 소식 → Map(code → [{it, why, dart}])
  function newsMap(holdings) {
    if (typeof items === "undefined" || !Array.isArray(items)) return new Map();
    if (!top) loadTop();
    const key = `${items.length}|${items[0]?.url}|${!!top}|${holdings.map(h => `${h.code}:${h.name}`).join(",")}`;
    if (cache.key === key) return cache.map;
    const since = Date.now() - 3 * DAY, out = new Map(holdings.map(h => [h.code, []]));
    const stocks = holdings.filter(h => h.kind !== "etf"), etfs = holdings.filter(h => h.kind === "etf");
    const mine = new Set(stocks.map(h => h.code));
    const dict = globalThis.STK && stocks.length ? STK.build([...(top || []).filter(x => !mine.has(x.code)), ...stocks.map(h => ({ code: h.code, name: h.name, rank: 1 }))]) : null;
    const byName = new Map(stocks.map(h => [h.name, h]));
    const etfThemes = etfs.map(h => ({ h, ids: classOf(h).themes })).filter(x => x.ids.length);
    for (const it of items) {
      const t = Date.parse(it.published_at || it.collected_at || 0);
      if (!(t >= since) || JUNK.test(it.title || "")) continue;
      if (it.source_name === "DART 공시") {
        const m = /^\([^)]*\)\s*(.+?)\s+-\s/.exec(it.title || ""), h = m && byName.get(m[1].trim());
        if (h) out.get(h.code).push({ it, t, dart: globalThis.DARTKEY?.classify(it) || { type: null } });
        continue;
      }
      if (dict) for (const hit of STK.match(dict, it)) out.get(hit.code)?.push({ it, t, why: hit.word });
      if (etfThemes.length && globalThis.ETFX) {
        const ids = ETFX.themesOf(it);
        if (ids.length) for (const x of etfThemes) { const id = x.ids.find(i => ids.includes(i)); if (id) out.get(x.h.code).push({ it, t, why: ETFX.whyOf(it, id) || ETFX.BY.get(id)?.ko, theme: id }); }
      }
    }
    // 보이는 순서: 📌 중요 공시 → 한국어 제목 → 통신사·공식 → 그 밖, 같은 칸은 최신순
    const HAN = /[가-힣]/, rank = x => (x.dart?.type ? 3 : 0) + (HAN.test(x.it.title || "") ? 2 : 0) + (/wire|official/.test(x.it.source_type || "") ? 1 : 0);
    for (const [c, l] of out) { const seen = new Set(); out.set(c, l.filter(x => !seen.has(x.it.url) && seen.add(x.it.url)).map(x => ({ ...x, s: rank(x) })).sort((a, b) => b.s - a.s || b.t - a.t)); }
    cache = { key, map: out };
    return out;
  }
  function countOf(holdings, code) { const l = newsMap(holdings).get(code); return l ? l.length : 0; }
  const ago = t => { const m = Math.round((Date.now() - t) / 60e3); return m < 60 ? `${m}분 전` : m < 1440 ? `${Math.round(m / 60)}시간 전` : `${Math.round(m / 1440)}일 전`; };
  function openNews(it) {
    if (typeof openItem !== "function") return window.open(it.url, "_blank", "noopener");
    showTab("news"); openItem(it, true);
  }
  function news(ctx, focus) {
    const { rows } = ctx;
    const out = el("div", "mi");
    const hs = rows.map(r => r.h);
    if (!hs.length) { out.append(el("div", "my-muted", "담은 종목이 있어야 소식을 모을 수 있어요.")); return out; }
    if (typeof items === "undefined" || !items.length) { out.append(el("div", "my-muted", "뉴스를 아직 불러오지 않았어요 — 뉴스 탭이 한 번 받은 뒤 다시 열어 보세요.")); return out; }
    const nm = newsMap(hs);
    out.append(el("div", "mi-sub", "최근 3일, 화면이 받아 둔 뉴스 중에서 골랐어요. 주식 = 제목에 종목 이름(줄임말 포함), ETF = 이름의 주제(예: 반도체·미국 증시)에 닿는 기사. 📌 = 주가에 닿을 만한 공시 종류."));
    const evBoxes = [];
    let fcNote = null;
    try { fcNote = globalThis.AINOTE?.load ? AINOTE.load() : null; } catch { /* 없이 */ }
    const sorted = [...rows].sort((a, b) => (b.value ?? b.cost) - (a.value ?? a.cost));
    for (const r of sorted) {
      const h = r.h, list = nm.get(h.code) || [];
      const box = el("div", "mi-news"); box.id = `mi-n-${h.code}`;
      if (focus === h.code) box.classList.add("focus");
      const d1 = list.filter(x => x.t >= Date.now() - DAY).length;
      const head = el("div", "mi-nh");
      const c = classOf(h);
      head.append(el("b", null, h.name), el("small", null, ` ${h.kind === "etf" ? `ETF${c.themes.length ? ` · ${c.themes.map(id => globalThis.ETFX?.BY?.get(id)?.ko || id).join("·")}` : ""}` : "주식"}`),
        el("span", "mi-cnt", list.length ? `24시간 ${d1}건 · 3일 ${list.length}건` : "3일 동안 소식 없음"));
      box.append(head);
      if (h.kind === "etf" && !c.themes.length) box.append(el("div", "my-muted", "이 ETF 이름에서 뉴스 주제를 못 찾았어요(채권·지수형 등)."));
      const fcSlot = el("div", "mi-fc"); box.append(fcSlot);
      if (fcNote && h.kind === "etf") fcNote.then(n => { const byH = n?.fc?.get(`etf:${h.code}`); const l = byH && AINOTE.fcLine?.(byH); if (l) { fcSlot.append(el("small", null, "AI 예측(이 사이트, 참고용): "), l); } }).catch(() => {});
      const ul = el("div", "mi-nl");
      for (const x of list.slice(0, focus === h.code ? 12 : 5)) {
        const row = el("button", "mi-ni"); row.type = "button";
        if (x.dart) {
          const lbl = x.dart.type ? `📌 ${DART_KO[x.dart.type] || x.dart.type}` : "공시";
          row.append(el("span", x.dart.type ? "mi-tag key" : "mi-tag", lbl));
          if (x.dart.type) { const ev = el("small", "mi-ev"); ev.dataset.type = x.dart.type; evBoxes.push(ev); row.append(ev); }
        } else if (x.why) row.append(el("span", "mi-tag", x.why));
        row.append(el("span", "mi-tt", x.it.title), el("small", null, `${x.it.source_name || ""} · ${ago(x.t)}`));
        row.onclick = () => openNews(x.it);
        ul.append(row);
      }
      if (list.length > 5 && focus !== h.code) {
        const more = el("button", "my-link", `${list.length - 5}건 더 보기`); more.type = "button";
        more.onclick = () => ctx.focus(h.code);
        ul.append(more);
      }
      box.append(ul);
      out.append(box);
    }
    if (evBoxes.length) loadEv().then(m => {
      for (const e of evBoxes) {
        const s = m?.get(e.dataset.type);
        if (!s || !(s.n > 0)) continue;
        e.textContent = ` 과거 같은 종류 뒤 5거래일 시장 대비 중간값 ${s.med_ab > 0 ? "+" : ""}${Number(s.med_ab).toFixed(1)}%${s.n < 30 ? ` (표본 ${s.n}건, 적음)` : ` (${s.n}건)`}`;
      }
    });
    out.append(el("div", "my-note", "⚠ 이름·주제로 고른 기사라 상관없는 기사가 섞이거나 빠질 수 있어요. 숫자는 지난 기록이고 앞날을 뜻하지 않아요."));
    if (focus) setTimeout(() => document.getElementById(`mi-n-${focus}`)?.scrollIntoView({ block: "start", behavior: "smooth" }), 50);
    return out;
  }

  // ═════════ 🤖 AI 해석 (3단계) ═════════
  // 보내는 것 = 비율만(비중·손익 %·1년 변화·흔들림·지역·통화 비율·뉴스 제목·공시 종류·이 사이트 AI 예측). 수량·금액·평균 단가·계좌 이름은 안 보냄.
  // 함수 my-ai(Claude). 누를 때만 부름, 결과는 이 브라우저에만(localStorage myAi), 같은 날 같은 구성은 다시 안 부름.
  const r1 = v => (v == null || !isFinite(v) ? null : Math.round(v * 10) / 10), r2 = v => (v == null || !isFinite(v) ? null : Math.round(v * 100) / 100);
  async function aiBody(ctx) {
    const { rows, S } = ctx;
    const rs = rows.map(r => ({ ...r, v: r.value ?? r.cost, c: classOf(r.h) })).filter(r => r.v > 0).sort((a, b) => b.v - a.v).slice(0, 20);
    const total = rs.reduce((a, r) => a + r.v, 0);
    const pctOf = r => r.v / total * 100;
    const b = build(rs, S.prices), per = new Map(), port = {};
    if (b.use) {
      const { days, V, rp, ri, use, cols } = b;
      const tot = use.reduce((a, u, i) => a + Number(u.r.h.qty) * cols[i].at(-1), 0), varP = cov(rp, rp);
      const contrib = use.map((u, i) => (Number(u.r.h.qty) * cols[i].at(-1) / tot) * cov(ri[i], rp) / (varP || 1)), csum = contrib.reduce((a, x) => a + x, 0) || 1;
      use.forEach((u, i) => {
        const c = cols[i], lo = Math.min(...c), hi = Math.max(...c);
        per.set(u.r.h.code, { y1: r1((c.at(-1) / c[0] - 1) * 100), vol: Math.round(sd(ri[i]) * Math.sqrt(250) * 100), mdd: r1(drawdown(c, days).dd * 100),
          risk: Math.round(contrib[i] / csum * 100), pos: hi > lo ? Math.round((c.at(-1) - lo) / (hi - lo) * 100) : null });
      });
      let wi = 0, bi = 0; rp.forEach((r, i) => { if (r < rp[wi]) wi = i; if (r > rp[bi]) bi = i; });
      Object.assign(port, { days: rp.length, y1: r1((V.at(-1) / V[0] - 1) * 100), usual: r2(median(rp.map(Math.abs)) * 100), vol: Math.round(sd(rp) * Math.sqrt(250) * 100),
        mdd: r1(drawdown(V, days).dd * 100), worst: r2(rp[wi] * 100), best: r2(rp[bi] * 100), short: b.short });
      const km = await loadKospi();
      if (km?.size) {
        let last = null; const kv = days.map(d => { if (km.has(d)) last = km.get(d); return last; });
        const pairs = [];
        for (let t = 1; t < days.length; t++) if (kv[t] != null && kv[t - 1] != null && km.has(days[t])) pairs.push([rp[t - 1], kv[t] / kv[t - 1] - 1]);
        if (pairs.length >= 60) {
          const a = pairs.map(p => p[0]), m = pairs.map(p => p[1]), kFirst = kv.find(v => v != null);
          Object.assign(port, { beta: r2(cov(a, m) / cov(m, m)), corr: r2(cov(a, m) / (sd(a) * sd(m))), k_y1: r1((kv.at(-1) / kFirst - 1) * 100),
            k_vol: Math.round(sd(m) * Math.sqrt(250) * 100), k_mdd: r1(drawdown(kv.map(v => v ?? kFirst), days).dd * 100) });
        }
      }
      const ps = [];
      for (let i = 0; i < use.length; i++) for (let j = i + 1; j < use.length; j++) ps.push({ a: use[i].r.h.name, b: use[j].r.h.name, c: r2(cov(ri[i], ri[j]) / (sd(ri[i]) * sd(ri[j]) || 1)) });
      ps.sort((x, y) => y.c - x.c);
      port.pairs = [...ps.filter(p => p.c >= 0.6).slice(0, 4), ...ps.filter(p => p.c <= -0.2).slice(-2)];
    }
    const grp = key => group(rs, key).map(x => ({ label: x.label, pct: r1(x.v / total * 100) }));
    const BY = globalThis.ETFX?.BY, themed = new Map();
    for (const r of rs) for (const id of r.c.themes) themed.set(id, (themed.get(id) || 0) + r.v);
    const plTot = rs.reduce((a, r) => a + r.cost, 0), dayTot = rs.reduce((a, r) => a + (r.day ?? 0), 0);
    Object.assign(port, {
      pl: plTot > 0 ? r1((total / plTot - 1) * 100) : null, today: total - dayTot > 0 ? r2(dayTot / (total - dayTot) * 100) : null,
      top1: Math.round(pctOf(rs[0])), top3: Math.round(rs.slice(0, 3).reduce((a, r) => a + pctOf(r), 0)), effN: r1(1 / rs.reduce((a, r) => a + (r.v / total) ** 2, 0)),
      kinds: grp(r => (r.h.kind === "etf" ? "ETF" : "개별 주식")), assets: grp(r => r.c.asset), regions: grp(r => r.c.region), ccys: grp(r => r.c.ccy),
      themes: [...themed].sort((a, b) => b[1] - a[1]).map(([id, v]) => ({ label: BY?.get(id)?.ko || id, pct: r1(v / total * 100) })),
      fx: Math.round(rs.filter(r => !/^원화/.test(r.c.ccy)).reduce((a, r) => a + r.v, 0) / total * 100),
      lev: Math.round(rs.filter(r => r.c.lev).reduce((a, r) => a + r.v, 0) / total * 100),
    });
    const nm = newsMap(rs.map(r => r.h)), ev = await loadEv();
    let fc = null; try { fc = globalThis.AINOTE?.load ? (await AINOTE.load())?.fc : null; } catch { /* 없이 */ }
    const items = rs.map(r => {
      const list = nm.get(r.h.code) || [], st = per.get(r.h.code) || {};
      const byH = r.h.kind === "etf" ? fc?.get(`etf:${r.h.code}`) : null;
      return { name: r.h.name, code: r.h.code, kind: r.h.kind, w: r1(pctOf(r)), pl: r1(r.plPct), today: r2(r.n?.pct), ...st,
        region: r.c.region, asset: r.c.asset, ccy: r.c.ccy, lev: r.c.lev, themes: r.c.themes.map(id => BY?.get(id)?.ko || id),
        news_n: list.length, headlines: list.filter(x => !x.dart).slice(0, 3).map(x => ({ t: x.it.title, s: x.it.source_name || "", ago: ago(x.t) })),
        dart: list.filter(x => x.dart?.type).slice(0, 3).map(x => { const e = ev?.get(x.dart.type); return { k: DART_KO[x.dart.type] || x.dart.type, ev: e ? r1(Number(e.med_ab)) : null, n: e?.n ?? null }; }),
        ai: byH ? Object.entries(byH).filter(([h]) => ["1d", "1w", "1m"].includes(h)).map(([h, f]) => ({ h, call: f.call, prob: f.prob })) : [] };
    });
    return { items, port };
  }
  let aiPending = null, aiErr = null;
  const sigOf = rows => rows.map(r => `${r.h.code}:${Math.round((r.value ?? r.cost) / 1e5)}`).sort().join(",");
  function aiView(ctx) {
    const out = el("div", "mi");
    if (!ctx.rows.length) { out.append(el("div", "my-muted", "담은 종목이 있어야 AI 해석을 받을 수 있어요.")); return out; }
    const box = sec("🤖 AI 해석 (참고용)", "내 구성의 비율·지난 1년 움직임·최근 소식을 AI 가 쉬운 말로 풀어요. 이 구성이 어떤 세상 일(나라·산업·환율·금리·회사 소식)에 기대고 있는지가 중심이에요.");
    const priv = el("div", "my-priv", "🔒 AI 에는 비율(%)만 보내요 — 수량·금액·평균 단가·계좌 이름은 보내지 않아요. 결과는 이 브라우저에만 남아요.");
    box.append(priv);
    const res = el("div", "mi-ai");
    box.append(res);
    out.append(box);
    const saved = store().get("myAi", null), sig = sigOf(ctx.rows), day = isoDay(Date.now());
    const wait = () => res.replaceChildren(el("div", "my-muted", "AI 가 내 구성과 소식을 읽고 있어요… (약 30~40초)"));
    const ask = force => { wait(); aiPending = run(force).finally(() => { aiPending = null; }); };
    const run = async force => {
      try {
        const body = await aiBody(ctx);
        const token = (await db.auth.getSession()).data.session?.access_token;
        if (!token) throw new Error("로그인이 필요해요");
        const r = await fetch(`${SUPABASE_URL}/functions/v1/my-ai?mode=run`, { method: "POST",
          headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: JSON.stringify(body) });
        const j = await r.json().catch(() => ({}));
        if (!r.ok || j.error) throw new Error(j.error || `서버 ${r.status}`);
        const keep = { day, sig, at: Date.now(), res: { note: j.note, facts: j.facts, dropped: j.dropped, cost_usd: j.cost_usd, used: j.used, limit: j.limit, model: j.model }, sent: body };
        store().set("myAi", keep);
        if (res.isConnected) draw(keep); else globalThis.MYASSETS?.render?.();   // 기다리는 사이 화면을 다시 그렸으면 새 칸에
      } catch (e) {
        aiErr = e.message || String(e);
        if (!res.isConnected) return globalThis.MYASSETS?.render?.();
        res.replaceChildren(el("div", "my-err", `AI 해석을 받지 못했어요: ${aiErr}`)); aiErr = null;
        const b = el("button", "my-btn", "다시 시도"); b.type = "button"; b.onclick = () => ask(force); res.append(b);
      }
    };
    const draw = k => {
      res.replaceChildren();
      const n = k.res.note || {}, facts = k.res.facts || [];
      const nameOf = id => (id === "PF" ? "내 구성" : id === "M" ? "시세" : facts.find(f => f.id === id)?.name || id);
      const src = ids => el("small", "mi-src", `근거: ${(ids || []).map(nameOf).join(" · ")}`);
      const line = (x, cls) => { const d = el("div", cls || "mi-ai-l"); d.append(el("span", null, x.text), src(x.fact_ids)); return d; };
      if (k.sig !== sig) res.append(el("div", "mi-warn mi-line", "⚠ 이 해석을 받은 뒤 구성(종목·값)이 바뀌었어요 — 아래 [다시 해석]으로 새로 받을 수 있어요."));
      if (n.headline) res.append(el("div", "mi-ai-hl", n.headline.text));
      if (n.overview) res.append(line(n.overview));
      const block = (title, xs, f) => { if (!xs?.length) return; const b = el("div", "mi-ai-b"); b.append(el("div", "mi-sub2", title)); for (const x of xs) b.append(f(x)); res.append(b); };
      block("🔗 내 자산이 기대는 세상 일", n.exposures, x => line(x));
      block("종목마다", n.items, x => { const d = line(x); d.prepend(el("b", null, `${nameOf(`H_${x.letter}`)} `)); return d; });
      block("📰 최근 소식과 이어 보면", n.news, x => line(x));
      block("👀 지켜볼 것", n.watch, x => line(x));
      block("🙋 스스로 점검해 볼 질문", n.checks, q => el("div", "mi-ai-l", `• ${q}`));
      if (n.caution) res.append(el("div", "my-note", `⚠ ${n.caution}`));
      res.append(el("div", "my-note", `확신 정도: ${n.confidence || "낮음"} · ${new Date(k.at).toLocaleString()} · ${k.res.model || ""} · 약 $${Number(k.res.cost_usd || 0).toFixed(3)}${k.res.used ? ` · 오늘 AI ${k.res.used}/${k.res.limit}번(부동산·비교 AI 와 합쳐)` : ""}${k.res.dropped?.length ? ` · 검사에서 뺀 줄 ${k.res.dropped.length}개` : ""}`));
      res.append(el("div", "my-note", "AI 가 쓴 글이라 틀릴 수 있어요. 사라·팔라는 뜻이 아니고, 숫자는 지난 기록이에요."));
      const det = el("details", "mi-sent"); det.append(el("summary", null, "AI 에 보낸 내용 보기 (비율만)"), el("pre", null, JSON.stringify(k.sent, null, 1)));
      res.append(det);
      const again = el("button", "my-btn", "다시 해석 (비용 듦)"); again.type = "button"; again.onclick = () => ask(true);
      res.append(again);
    };
    if (aiPending) wait();
    else if (aiErr) { res.append(el("div", "my-err", `AI 해석을 받지 못했어요: ${aiErr}`)); aiErr = null; const b = el("button", "my-btn", "다시 시도"); b.type = "button"; b.onclick = () => ask(true); res.append(b); }
    else if (saved?.res && saved.day === day) draw(saved);
    else {
      if (saved?.res) { const old = el("button", "my-link", `지난 해석 보기 (${saved.day})`); old.type = "button"; old.onclick = () => draw(saved); res.append(old); }
      const b = el("button", "my-save", "🤖 AI 해석 받기"); b.type = "button"; b.onclick = () => ask(false);
      res.append(b, el("small", "my-muted", "누를 때만 AI 를 불러요 · 약 30~40초 · 한 번 약 $0.1(Max 플랜 API 크레딧) · 부동산·비교 AI 와 합쳐 하루 20번 · 오늘 받은 해석은 다시 열어도 돈이 안 들어요"));
      const pv = el("button", "my-link", "보낼 내용 미리 보기"); pv.type = "button";
      pv.onclick = async () => { const det = el("details", "mi-sent"); det.open = true; det.append(el("summary", null, "AI 에 보낼 내용 (비율만)"), el("pre", null, JSON.stringify(await aiBody(ctx), null, 1))); pv.replaceWith(det); };
      res.append(pv);
    }
    return out;
  }
  const store = () => ({
    get(k, d) { try { const v = JSON.parse(localStorage.getItem(k) || "null"); return v == null ? d : v; } catch { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* 기억 없음 */ } },
  });

  globalThis.MYINSIGHT = { classOf, composition, risk, news, ai: aiView, aiBody, countOf, build };

  const css = document.createElement("style");
  css.textContent = `
.mi { display: grid; gap: 10px; }
.mi-sec { border: 1px solid var(--line); border-radius: 12px; padding: 10px 12px; display: grid; gap: 7px; }
.mi-h { font-size: 14.5px; font-weight: 800; }
.mi-sub { font-size: 11.5px; color: var(--muted); line-height: 1.5; }
.mi-sub2 { font-size: 12px; font-weight: 700; color: var(--muted); margin-top: 2px; }
.mi-line { font-size: 13px; line-height: 1.55; }
.mi-warn { color: #f59e0b; }
.mi-kpis { display: grid; grid-template-columns: repeat(auto-fill, minmax(118px, 1fr)); gap: 6px; }
.mi-kpi { border-radius: 10px; padding: 7px 9px; background: color-mix(in srgb, var(--accent, #6366f1) 7%, transparent); display: grid; gap: 1px; }
.mi-kpi span { font-size: 11px; color: var(--muted); } .mi-kpi b { font-size: 17px; font-weight: 800; } .mi-kpi small { font-size: 11px; color: var(--muted); }
.mi-kpi b.up, .mi-tbl .up { color: var(--up); } .mi-kpi b.down, .mi-tbl .down { color: var(--down); }
.mi-stack { display: grid; gap: 5px; }
.mi-sbar { display: flex; height: 14px; border-radius: 7px; overflow: hidden; background: color-mix(in srgb, var(--muted) 15%, transparent); }
.mi-sbar i { display: block; height: 100%; } .mi-sbar i + i { box-shadow: inset 1px 0 0 var(--bg); }
.mi-leg { display: flex; flex-wrap: wrap; gap: 3px 12px; font-size: 12px; }
.mi-leg span { display: inline-flex; align-items: center; gap: 5px; } .mi-leg b { width: 9px; height: 9px; border-radius: 2px; display: inline-block; }
.mi-tw { overflow-x: auto; }
.mi-tbl { border-collapse: collapse; font-size: 12.5px; width: 100%; }
.mi-tbl th, .mi-tbl td { padding: 4px 6px; text-align: right; border-bottom: 1px solid var(--line); white-space: nowrap; }
.mi-tbl th:first-child { text-align: left; white-space: normal; min-width: 90px; } .mi-tbl tr:first-child th { color: var(--muted); font-weight: 700; font-size: 11.5px; }
.mi-share { position: relative; min-width: 70px; } .mi-share i { position: absolute; left: 0; top: 25%; height: 50%; background: color-mix(in srgb, var(--accent, #6366f1) 35%, transparent); border-radius: 3px; }
.mi-share span { position: relative; font-weight: 700; }
.mi-pair { display: grid; grid-template-columns: minmax(0, 1fr) 90px auto; align-items: center; gap: 8px; font-size: 12.5px; }
.mi-pair b { font-size: 12px; white-space: nowrap; }
.mi-pbar { position: relative; height: 8px; border-radius: 4px; background: color-mix(in srgb, var(--muted) 18%, transparent); }
.mi-pbar i { position: absolute; top: 0; height: 100%; border-radius: 4px; } .mi-pbar i.pos { background: #f59e0b; } .mi-pbar i.neg { background: #14b8a6; }
.mi-news { border: 1px solid var(--line); border-radius: 12px; padding: 9px 11px; display: grid; gap: 6px; scroll-margin-top: 8px; }
.mi-news.focus { border-color: var(--accent, #6366f1); }
.mi-nh { display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px 6px; } .mi-nh b { font-size: 14.5px; } .mi-nh small { color: var(--muted); font-size: 11.5px; }
.mi-cnt { margin-left: auto; font-size: 11.5px; color: var(--muted); font-weight: 700; }
.mi-fc { font-size: 12px; } .mi-fc:empty { display: none; } .mi-fc small { color: var(--muted); }
.mi-nl { display: grid; gap: 4px; }
.mi-ni { font: inherit; text-align: left; display: grid; gap: 2px; padding: 6px 9px; border-radius: 8px; border: 1px solid var(--line); background: transparent; color: var(--text); cursor: pointer; }
.mi-ni:hover { border-color: var(--accent, #6366f1); }
.mi-ni .mi-tt { font-size: 13px; line-height: 1.45; } .mi-ni > small { font-size: 11px; color: var(--muted); }
.mi-tag { justify-self: start; font-size: 11px; padding: 0 7px; border-radius: 999px; border: 1px solid var(--line); color: var(--muted); }
.mi-tag.key { color: #f59e0b; border-color: color-mix(in srgb, #f59e0b 55%, var(--line)); font-weight: 700; }
.mi-ev { font-size: 11px; color: var(--muted); }
.mi-ai { display: grid; gap: 8px; justify-items: start; } .mi-ai > * { justify-self: stretch; } .mi-ai > button { justify-self: start; }
.mi-ai-hl { font-size: 17px; font-weight: 800; line-height: 1.4; }
.mi-ai-b { display: grid; gap: 5px; border-top: 1px solid var(--line); padding-top: 7px; }
.mi-ai-l { font-size: 13.5px; line-height: 1.6; display: grid; gap: 1px; }
.mi-src { font-size: 10.5px; color: var(--muted); }
.mi-sent summary { font-size: 12px; color: var(--muted); cursor: pointer; }
.mi-sent pre { font-size: 10.5px; max-height: 260px; overflow: auto; white-space: pre-wrap; word-break: break-all; background: color-mix(in srgb, var(--muted) 10%, transparent); padding: 6px; border-radius: 6px; }
@media (max-width: 600px) { .mi-pair { grid-template-columns: minmax(0, 1fr) 60px; } .mi-pair b { grid-column: 1 / -1; } }
`;
  document.head.append(css);
})();
