// 💼 내 자산 · 🏠 부동산 기록 (2026-12-04 사용자 "부동산도 내 자산에 기록되게")
// - my-assets.js 가 불러옴(index.html 수정 없음). 표 my_homes(SQL my-assets/sql/my_homes.sql, 로그인한 본인만 읽고 쓰고 지움).
// - 집 담기: 부동산 지도와 같은 단지·건물(re_places 이름 찾기) + 전용면적(그 집에서 거래된 크기 단추) / 목록에 없는 집은 "직접 입력"(이름·면적·지금 시세)
// - 지금 값(추정): 같은 집·같은 크기(±3㎡) 최근 12개월 실거래 — 최근 3건 중간값. 없으면 단지 평당 중간값 × 면적, 그것도 없으면 옛 거래(날짜 표시). 직접 적은 시세가 있으면 그 값.
//   계산은 화면에서만(저장 안 함). 실거래는 신고까지 최대 30일 늦음.
// - 보여 주는 것: 추정 시세·산 값 대비·전세 시세·전세가율·받은 보증금·남은 대출 → 내 몫(순자산)·월세 수익률·분기별 실거래 그래프
// - 전체 합계: 주식·ETF + 부동산 − 대출 − 받은 보증금 = 순자산 (my-assets.js 합계 위 칸)
// - 사라·팔라는 말 없음. 주소(번지·호수)는 받지 않음.
(() => {
  if (typeof db === "undefined" || typeof el !== "function") return;
  const DAY = 864e5;
  const KIND = { apt: { ko: "아파트", table: "re_apt_trades" }, villa: { ko: "빌라", table: "re_villa_trades" }, offi: { ko: "오피스텔", table: "re_offi_trades" }, other: { ko: "그 밖" } };
  const USE = { live: "실거주", jeonse: "전세 줌", wolse: "월세 줌", empty: "비어 있음" };
  const store = {
    get(k, d) { try { const v = JSON.parse(localStorage.getItem(k) || "null"); return v == null ? d : v; } catch { return d; } },
  };
  const hidden = () => store.get("myHide", false);
  const isoAgo = d => new Date(Date.now() - d * DAY).toISOString().slice(0, 10);
  const med = xs => { if (!xs.length) return null; const s = [...xs].sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
  // 만 원 → "8억 5,000만"
  const man = (v, force) => {
    if (v == null || !isFinite(v)) return "–";
    if (hidden() && !force) return "•••";
    const s = v < 0 ? "−" : "", a = Math.round(Math.abs(v));
    if (a >= 1e4) { const e = Math.floor(a / 1e4), m = a % 1e4; return `${s}${e}억${m ? ` ${m.toLocaleString()}만` : ""}`; }
    return `${s}${a.toLocaleString()}만`;
  };
  const pct = v => (v == null || !isFinite(v) ? "–" : `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v).toFixed(1)}%`);
  const dir = v => (v > 0 ? "up" : v < 0 ? "down" : "flat");
  const pyOf = (kind, a) => (kind === "apt" ? `약 ${Math.round(a * 1.33 / 3.3058)}평형` : `${Math.round(a / 3.3058)}평`);

  // ── 자료 ──
  const S = { homes: null, error: null, est: new Map(), regions: new Map(), loading: false, at: 0 };
  const noTable = e => /PGRST205|42P01|does not exist|Could not find the table/i.test(`${e?.code || ""} ${e?.message || ""}`);
  const keyOf = h => `${h.kind}|${h.sgg_cd}|${h.umd_nm}|${h.place_key}`;
  const tradeCache = new Map();
  async function placeData(p) {
    const k = keyOf(p), c = tradeCache.get(k);
    if (c && Date.now() - c.at < 10 * 60e3) return c.d;
    const T = KIND[p.kind]?.table, since = isoAgo(3 * 365.25);
    const trades = [];
    for (let off = 0; off < 6000; off += 1000) {
      let q = db.from(T).select("deal_date,excl_area,price,canceled,floor").eq("sgg_cd", p.sgg_cd);
      q = p.kind === "apt" ? q.eq("apt_seq", p.place_key) : q.eq("umd_nm", p.umd_nm).eq("jibun", p.place_key);
      const { data, error } = await q.gte("deal_date", since).order("deal_date", { ascending: false }).order("trade_key", { ascending: false }).range(off, off + 999);
      if (error) throw error;
      trades.push(...(data || []));
      if (!data || data.length < 1000) break;
    }
    const same = q => q.eq("kind", p.kind).eq("sgg_cd", p.sgg_cd).eq("umd_nm", p.umd_nm).eq("place_key", p.place_key);
    const [pl, jr] = await Promise.all([same(db.from("re_places").select("name,build_year,trades_12m,pyeong_12m")).maybeSingle(),
      same(db.from("re_rent_jeonse").select("deal_date,excl_area,deposit")).gte("deal_date", isoAgo(365)).limit(3000)]);
    const d = { trades, place: pl.data || null, jeonse: jr.data || [] };
    tradeCache.set(k, { at: Date.now(), d });
    return d;
  }
  // 거래된 크기 묶음(3㎡ 넘게 벌어지면 다른 크기) — 부동산 페이지 pickSize 와 같은 묶는 법
  function sizes(trades) {
    const since12 = isoAgo(365), xs = trades.filter(t => Number(t.excl_area) > 0 && !t.canceled).map(t => ({ a: Number(t.excl_area), r: String(t.deal_date) >= since12 })).sort((x, y) => x.a - y.a);
    const gs = [];
    for (const x of xs) { const g = gs.at(-1); if (g && x.a - g.max <= 3) { g.max = x.a; g.areas.push(x.a); g.n12 += x.r ? 1 : 0; } else gs.push({ min: x.a, max: x.a, areas: [x.a], n12: x.r ? 1 : 0 }); }
    return gs.map(g => ({ min: g.min, max: g.max, n: g.areas.length, n12: g.n12, mid: Math.round(med(g.areas) * 100) / 100 }));
  }
  // 한 집의 지금 값(추정) 등
  function estimate(h, d) {
    const A = Number(h.area), since12 = isoAgo(365);
    const ok = t => !t.canceled && Number(t.price) > 0 && Math.abs(Number(t.excl_area) - A) <= 3;
    const mine = (d?.trades || []).filter(ok);                       // 최신 순
    const r12 = mine.filter(t => String(t.deal_date) >= since12);
    let est = null, basis = "", n = 0;
    if (r12.length) { const top = r12.slice(0, 3); est = med(top.map(t => Number(t.price))); n = r12.length; basis = `같은 크기 최근 거래 ${top.length}건 중간값 (12개월 ${r12.length}건)`; }
    else if (d?.place?.pyeong_12m && A > 0) { est = Math.round(d.place.pyeong_12m * A / 3.3058); basis = "이 크기 거래가 12개월 없어 — 단지 평당 중간값 × 면적"; }
    else if (mine.length) { const top = mine.slice(0, 3); est = med(top.map(t => Number(t.price))); basis = `옛 거래 ${top.length}건 중간값 (마지막 ${top[0].deal_date}) — 지금 값과 다를 수 있어요`; }
    const last = mine[0] || null;
    // 1년 전쯤(9~15개월 전) 같은 크기 중간값
    const yr = mine.filter(t => String(t.deal_date) >= isoAgo(456) && String(t.deal_date) < isoAgo(274)).map(t => Number(t.price));
    const ago1y = yr.length >= 2 ? med(yr) : null;
    const jx = (d?.jeonse || []).filter(j => Math.abs(Number(j.excl_area) - A) <= 3 && Number(j.deposit) > 0).map(j => Number(j.deposit));
    const jeonse = jx.length >= 2 ? med(jx) : null;
    // 분기별 중간값(3년)
    const q = new Map();
    for (const t of mine) { const dd = String(t.deal_date), k = `${dd.slice(0, 4)}Q${Math.floor((+dd.slice(5, 7) - 1) / 3) + 1}`; if (!q.has(k)) q.set(k, []); q.get(k).push(Number(t.price)); }
    const ser = [...q].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([k, v]) => ({ k, v: med(v), n: v.length }));
    return { est, basis, n, last, ago1y, jeonse, jn: jx.length, ser, recent: mine.slice(0, 5) };
  }
  async function load(force) {
    if (S.loading) return;
    if (!force && S.homes && Date.now() - S.at < 5 * 60e3) return;
    S.loading = true;
    try {
      const r = await db.from("my_homes").select("*").order("created_at").limit(100);
      if (r.error) throw r.error;
      S.homes = r.data || []; S.error = null; S.at = Date.now();
      if (!S.regions.size) { const g = await db.from("re_regions").select("sgg_cd,sido,name"); for (const x of g.data || []) S.regions.set(x.sgg_cd, `${x.sido} ${x.name}`); }
      await Promise.all(S.homes.filter(h => KIND[h.kind]?.table && h.place_key).map(async h => {
        try { S.est.set(h.id, estimate(h, await placeData(h))); } catch (e) { S.est.set(h.id, { err: e.message || String(e) }); }
      }));
    } catch (e) { S.error = e; S.homes = S.homes || null; }
    S.loading = false;
    globalThis.MYASSETS?.render?.();
  }
  // 집 한 채의 숫자
  function valueOf(h) {
    const e = S.est.get(h.id) || {};
    const v = h.value_manual != null ? Number(h.value_manual) : e.est ?? (h.price_bought != null ? Number(h.price_bought) : null);
    const src = h.value_manual != null ? "manual" : e.est != null ? "est" : "bought";
    const debt = (Number(h.loan) || 0) + (Number(h.deposit) || 0);
    return { v, src, debt, net: v != null ? v - debt : null, e };
  }
  function totals() {
    const hs = S.homes || [];
    let value = 0, debt = 0, cost = 0, n = 0;
    for (const h of hs) { const x = valueOf(h); if (x.v == null) continue; value += x.v; debt += x.debt; cost += Number(h.price_bought) || 0; n++; }
    return { value, debt, cost, n };    // 만 원
  }

  // ── 그리기 ──
  let editing = null, picked = null, kindSel = "apt";
  const rerender = () => globalThis.MYASSETS?.render?.();
  // 맨 위 "전체 자산" 칸 (주식·ETF 평가액은 원 단위로 받음)
  function overall(stockWon) {
    const t = totals();
    if (!t.n) return null;
    const stock = (stockWon || 0) / 1e4, gross = stock + t.value, net = gross - t.debt;
    const box = el("div", "mh-all");
    box.append(el("div", "my-lbl", "🧮 전체 자산 (주식·ETF + 부동산)"));
    const big = el("div", "mh-allv"); big.append(el("b", null, man(net)), el("small", null, " 순자산"));
    box.append(big);
    const kv = el("div", "mh-allkv");
    const r = (k, v) => { const x = el("div"); x.append(el("span", null, k), el("b", null, v)); kv.append(x); };
    if (stock > 0) r("주식·ETF", man(stock)); r(`부동산 ${t.n}채 (추정)`, man(t.value)); if (t.debt) r("빚 (대출 + 받은 보증금)", `− ${man(t.debt)}`);
    box.append(kv);
    if (gross > 0 && stock > 0) {
      const bar = el("div", "mi-sbar mh-bar"), a = el("i"), b = el("i");
      a.style.width = `${stock / gross * 100}%`; a.style.background = "#6366f1"; b.style.width = `${t.value / gross * 100}%`; b.style.background = "#f59e0b";
      bar.append(a, b);
      box.append(bar, el("div", "my-muted", `주식·ETF ${Math.round(stock / gross * 100)}% · 부동산 ${Math.round(t.value / gross * 100)}% (빚 빼기 전)`));
    }
    return box;
  }
  function section() {
    const box = el("div", "mh");
    const head = el("div", "my-head");
    head.append(el("div", "my-sub", "🏠 부동산"));
    const add = el("button", "my-add", editing === "new" ? "닫기" : "＋ 집 담기"); add.type = "button";
    add.onclick = () => { editing = editing === "new" ? null : "new"; picked = null; rerender(); };
    head.append(add);
    box.append(head);
    if (S.error) {
      box.append(el("div", "my-err", noTable(S.error) ? "집을 적을 표가 아직 없어요 — SQL(my-assets/sql/my_homes.sql)을 Supabase SQL Editor 에서 실행하면 쓸 수 있어요." : `불러오지 못했어요: ${S.error.message || S.error}`));
      return box;
    }
    if (!S.homes) { box.append(el("div", "my-muted", "불러오는 중…")); load(); return box; }
    if (editing === "new") box.append(form(null));
    if (!S.homes.length && editing !== "new") box.append(el("div", "my-muted", "아직 적은 집이 없어요. [＋ 집 담기]로 가진 아파트·빌라·오피스텔을 적으면 실거래로 지금 값을 어림해 드려요."));
    const t = totals();
    if (S.homes.length > 1 && t.n) box.append(el("div", "my-muted", `${t.n}채 추정 합계 ${man(t.value)}${t.debt ? ` · 빚 ${man(t.debt)} · 내 몫 ${man(t.value - t.debt)}` : ""}`));
    for (const h of [...S.homes].sort((a, b) => (valueOf(b).v || 0) - (valueOf(a).v || 0))) box.append(editing === h.id ? form(h) : card(h));
    box.append(el("div", "my-note", "⚠ 지금 값은 국토교통부 실거래(신고까지 최대 30일 늦음)로 어림한 값이에요 — 층·향·수리 상태는 빠져 있어요. 정확한 값은 감정·시세 사이트·중개사로 확인하세요."));
    return box;
  }
  function card(h) {
    const c = el("div", "my-card mh-card"), x = valueOf(h), e = x.e;
    const top = el("div", "my-ctop"), nm = el("div", "my-name");
    const where = [S.regions.get(h.sgg_cd), h.umd_nm].filter(Boolean).join(" ");
    nm.append(el("b", null, h.name), el("small", null, ` ${KIND[h.kind]?.ko || ""}${where ? ` · ${where}` : ""}${h.area ? ` · 전용 ${Number(h.area)}㎡ (${pyOf(h.kind, Number(h.area))})` : ""} · ${USE[h.use_type] || ""}`));
    const gain = x.v != null && Number(h.price_bought) > 0 ? (x.v / Number(h.price_bought) - 1) * 100 : null;
    top.append(nm, el("div", `my-pl ${dir(gain)}`, gain == null ? "" : `${gain > 0 ? "▲" : gain < 0 ? "▼" : ""} ${pct(gain)}`));
    c.append(top);
    if (e.err) c.append(el("div", "my-err", `실거래를 읽지 못했어요: ${e.err}`));
    const hero = el("div", "mh-hero");
    hero.append(el("span", null, x.src === "manual" ? "지금 시세 (직접 적은 값)" : x.src === "est" ? "지금 값 (실거래 어림)" : "지금 값 (아직 못 구해 산 값으로 셈)"), el("b", null, man(x.v)));
    c.append(hero);
    if (x.src === "est") c.append(el("div", "my-meta", e.basis + (e.last ? ` · 마지막 거래 ${e.last.deal_date} ${man(Number(e.last.price), true)}${e.last.floor ? ` (${e.last.floor}층)` : ""}` : "")));
    const g = el("div", "my-grid");
    const cell = (k, v, cls) => { const y = el("div", "my-cell"); y.append(el("span", null, k), el("b", cls || null, v)); g.append(y); };
    cell("산 값", h.price_bought != null ? man(Number(h.price_bought)) : "–");
    cell("산 값 대비", gain == null ? "–" : hidden() ? pct(gain) : `${man(x.v - Number(h.price_bought))} (${pct(gain)})`, dir(gain));
    if (e.ago1y) cell("1년 전쯤 같은 크기", `${man(e.ago1y, true)} → ${pct((x.v / e.ago1y - 1) * 100)}`);
    if (e.jeonse) cell(`전세 시세 (신규, ${e.jn}건)`, `${man(e.jeonse, true)}${x.v ? ` · 전세가율 ${Math.round(e.jeonse / x.v * 100)}%` : ""}`);
    if (Number(h.loan) > 0) cell("남은 대출", man(Number(h.loan)));
    if (Number(h.deposit) > 0) cell("받은 보증금", man(Number(h.deposit)));
    if (x.debt > 0 && x.v != null) cell("내 몫 (값 − 대출 − 보증금)", man(x.net), x.net < 0 ? "down" : null);
    if (h.use_type === "wolse" && Number(h.rent_monthly) > 0 && x.v != null) {
      const eq = x.v - (Number(h.deposit) || 0);
      if (eq > 0) cell("월세 수익률 (연, 세금 전)", `${(Number(h.rent_monthly) * 12 / eq * 100).toFixed(1)}%`);
    }
    if (h.bought_on) { const y = (Date.now() - Date.parse(h.bought_on)) / (365.25 * DAY); cell("가진 기간", y >= 1 ? `약 ${y.toFixed(1)}년` : `${Math.round(y * 12)}개월`); }
    c.append(g);
    // 세 준 집: 보증금이 집값에 견줘 얼마나
    if (Number(h.deposit) > 0 && x.v) {
      const r = Number(h.deposit) / x.v * 100;
      if (r >= 80) c.append(el("div", "mi-line mi-warn", `• 받은 보증금이 지금 값의 ${Math.round(r)}% — 집값이 ${Math.max(0, Math.round(100 - r))}% 넘게 내리면 집을 팔아도 보증금을 다 돌려주기 어려울 수 있어요.`));
      if (e.jeonse && h.use_type === "jeonse") c.append(el("div", "mi-line", `• 지금 같은 크기 신규 전세 시세는 ${man(e.jeonse, true)} — 받은 보증금보다 ${e.jeonse >= Number(h.deposit) ? `${man(e.jeonse - Number(h.deposit), true)} 높아요` : `${man(Number(h.deposit) - e.jeonse, true)} 낮아요(계약이 끝날 때 차액을 돌려줘야 할 수 있어요)`}.`));
    }
    if (e.ser?.length >= 2) c.append(chart(e.ser, h));
    if (h.memo) c.append(el("div", "my-meta", `📝 ${h.memo}`));
    const act = el("div", "my-act");
    const ed = el("button", null, "고치기"); ed.type = "button"; ed.onclick = () => { editing = h.id; picked = null; rerender(); };
    const del = el("button", "my-del", "지우기"); del.type = "button";
    del.onclick = async () => {
      if (!confirm(`'${h.name}' 기록을 지울까요? 지우면 되돌릴 수 없어요.`)) return;
      const r = await db.from("my_homes").delete().eq("id", h.id);
      if (r.error) return alert(`지우지 못했어요: ${r.error.message}`);
      load(true);
    };
    act.append(ed, del);
    if (h.sgg_cd) { const a = el("a", null, "부동산 지도에서 보기 ↗"); a.href = `real-estate.html?sgg=${h.sgg_cd}&from=mine`; a.target = "_blank"; a.rel = "noopener"; act.append(a); }
    c.append(act);
    return c;
  }
  // 분기별 같은 크기 실거래 중간값 + 산 값 점선
  function chart(ser, h) {
    const W = 320, Hh = 64, pad = 3, bought = Number(h.price_bought) || null;
    const vs = ser.map(s => s.v), lo = Math.min(...vs, bought ?? Infinity), hi = Math.max(...vs, bought ?? -Infinity);
    const X = i => pad + i / (ser.length - 1) * (W - 2 * pad), Y = v => pad + (1 - (v - lo) / ((hi - lo) || 1)) * (Hh - 2 * pad);
    const ns = "http://www.w3.org/2000/svg", svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", `0 0 ${W} ${Hh}`); svg.setAttribute("class", "my-spark"); svg.setAttribute("preserveAspectRatio", "none"); svg.style.height = "64px";
    if (bought) { const l = document.createElementNS(ns, "line"); l.setAttribute("x1", 0); l.setAttribute("x2", W); l.setAttribute("y1", Y(bought)); l.setAttribute("y2", Y(bought)); l.setAttribute("stroke", "var(--muted)"); l.setAttribute("stroke-dasharray", "3 3"); l.setAttribute("vector-effect", "non-scaling-stroke"); svg.append(l); }
    const p = document.createElementNS(ns, "path");
    p.setAttribute("d", ser.map((s, i) => `${i ? "L" : "M"}${X(i).toFixed(1)},${Y(s.v).toFixed(1)}`).join(""));
    p.setAttribute("fill", "none"); p.setAttribute("stroke", "#f59e0b"); p.setAttribute("stroke-width", "1.8"); p.setAttribute("vector-effect", "non-scaling-stroke");
    svg.append(p);
    ser.forEach((s, i) => { const cc = document.createElementNS(ns, "circle"); cc.setAttribute("cx", X(i)); cc.setAttribute("cy", Y(s.v)); cc.setAttribute("r", s.n >= 3 ? 2.2 : 1.4); cc.setAttribute("fill", "#f59e0b"); svg.append(cc); });
    const tip = el("small", null, `분기별 같은 크기 실거래 중간값 (${ser[0].k} ~ ${ser.at(-1).k})${bought ? " · 점선 = 산 값" : ""} · 거래가 적은 분기는 작은 점`);
    svg.addEventListener("pointermove", ev => { const b = svg.getBoundingClientRect(), i = Math.max(0, Math.min(ser.length - 1, Math.round((ev.clientX - b.left) / b.width * (ser.length - 1)))); tip.textContent = `${ser[i].k} · ${man(ser[i].v, true)} (${ser[i].n}건)`; });
    const box = el("div", "my-sp"); box.append(svg, tip);
    return box;
  }

  // 담기·고치기
  function moneyField(f, label, val, hint) {
    const w = el("label", "my-fld"), inp = Object.assign(el("input", "my-in"), { type: "number", min: "0", step: "any", inputMode: "numeric", value: val ?? "" });
    const show = el("small", "mh-won");
    const upd = () => { const v = Number(inp.value); show.textContent = inp.value !== "" && v >= 0 ? `= ${man(v, true)} 원${hint ? ` · ${hint}` : ""}` : hint || ""; };
    inp.addEventListener("input", upd); upd();
    w.append(el("span", null, `${label} (만 원)`), inp, show); f.append(w);
    return inp;
  }
  function form(h) {
    const f = el("div", "my-form"), isNew = !h;
    let cur = isNew ? picked : (h.kind !== "other" ? { kind: h.kind, sgg_cd: h.sgg_cd, umd_nm: h.umd_nm, place_key: h.place_key, name: h.name } : null);
    const kind = isNew ? (picked?.kind || kindSel) : h.kind;
    if (isNew) {
      f.append(el("div", "my-sub", "＋ 집 담기"));
      const seg = el("div", "my-seg");
      for (const k of ["apt", "villa", "offi", "other"]) {
        const b = el("button", k === kind ? "on" : null, k === "other" ? "직접 입력" : KIND[k].ko); b.type = "button";
        b.onclick = () => { kindSel = k; picked = null; rerender(); };
        seg.append(b);
      }
      f.append(seg);
      if (kind !== "other" && !cur) {
        const q = Object.assign(el("input", "my-in"), { type: "search", placeholder: `${KIND[kind].ko} 이름 (예: 래미안, 메가트리아) — 띄어쓰기는 무시해요` });
        const res = el("div", "my-res");
        let t = null, seq = 0;
        q.oninput = () => {
          clearTimeout(t);
          const v = q.value.trim().replace(/[%_,()]/g, " ");
          if (v.replace(/\s/g, "").length < 2) { res.replaceChildren(); return; }
          t = setTimeout(async () => {
            const my = ++seq;
            res.replaceChildren(el("small", "my-muted", "찾는 중…"));
            const pat = `%${v.replace(/\s+/g, "").split("").join("%")}%`;
            const r = await db.from("re_places").select("kind,sgg_cd,umd_nm,place_key,name,build_year,trades,trades_12m,pyeong_12m").eq("kind", kind).ilike("name", pat).order("trades", { ascending: false }).limit(30);
            if (my !== seq) return;
            res.replaceChildren();
            if (r.error) { res.append(el("small", "my-err", `찾지 못했어요: ${r.error.message}`)); return; }
            if (!r.data?.length) res.append(el("small", "my-muted", "못 찾았어요 — 이름 일부만 넣어 보세요. 3년(빌라·오피스텔 2년) 안에 실거래가 없던 집은 목록에 없어요 → [직접 입력]."));
            for (const p of r.data || []) {
              const b = el("button"); b.type = "button";
              b.append(el("b", null, p.name || p.place_key), el("small", null, ` ${S.regions.get(p.sgg_cd) || p.sgg_cd} ${p.umd_nm}${p.build_year ? ` · ${p.build_year}년` : ""} · 12개월 거래 ${p.trades_12m}건${p.pyeong_12m ? ` · 평당 ${man(p.pyeong_12m, true)}` : ""}`));
              b.onclick = () => { picked = { ...p }; rerender(); };
              res.append(b);
            }
          }, 400);
        };
        f.append(q, res);
        setTimeout(() => q.focus(), 0);
        return f;
      }
    } else f.append(el("div", "my-sub", `고치기 · ${h.name}`));

    let nameIn = null;
    if (cur) {
      const chosen = el("div", "my-chosen");
      chosen.append(el("b", null, cur.name || cur.place_key), el("small", null, ` ${KIND[cur.kind].ko} · ${S.regions.get(cur.sgg_cd) || cur.sgg_cd} ${cur.umd_nm}`));
      if (isNew) { const again = el("button", "my-link", "다른 집"); again.type = "button"; again.onclick = () => { picked = null; rerender(); }; chosen.append(again); }
      f.append(chosen);
    } else {
      const w = el("label", "my-fld"); nameIn = Object.assign(el("input", "my-in"), { type: "text", maxLength: 40, placeholder: "예: 고향 단독주택, 상가 1층", value: h?.name || "" });
      w.append(el("span", null, "이름"), nameIn); f.append(w);
    }
    // 전용면적: 그 집에서 거래된 크기 단추
    const aw = el("label", "my-fld"), area = Object.assign(el("input", "my-in"), { type: "number", min: "1", step: "0.01", inputMode: "decimal", value: h?.area ?? "" });
    aw.append(el("span", null, "전용면적 (㎡) — 등기부·분양 계약서의 '전용'"), area);
    const sz = el("div", "mh-sizes");
    aw.append(sz); f.append(aw);
    if (cur) {
      sz.append(el("small", "my-muted", "거래된 크기 불러오는 중…"));
      placeData(cur).then(d => {
        sz.replaceChildren();
        const gs = sizes(d.trades).sort((a, b) => b.n12 - a.n12 || b.n - a.n).slice(0, 10).sort((a, b) => a.mid - b.mid);
        if (!gs.length) { sz.append(el("small", "my-muted", "이 집 실거래 크기를 못 찾았어요 — 직접 적어 주세요.")); return; }
        sz.append(el("small", "my-muted", "이 집에서 거래된 크기 (누르면 채워요):"));
        for (const g of gs) {
          const b = el("button", Math.abs(Number(area.value) - g.mid) <= 3 ? "on" : null, `${g.mid}㎡ · ${pyOf(cur.kind, g.mid)} · ${g.n12 ? `12개월 ${g.n12}건` : `3년 ${g.n}건`}`); b.type = "button";
          b.onclick = () => { area.value = g.mid; sz.querySelectorAll("button").forEach(x => x.classList.toggle("on", x === b)); };
          sz.append(b);
        }
        if (!area.value && gs.length === 1) { area.value = gs[0].mid; sz.querySelector("button")?.classList.add("on"); }
      }).catch(e => { sz.replaceChildren(el("small", "my-err", `크기를 못 읽었어요: ${e.message}`)); });
    }
    const bought = moneyField(f, "산 값", h?.price_bought, "계약서의 매매가");
    const on = (() => { const w = el("label", "my-fld"), i = Object.assign(el("input", "my-in"), { type: "date", value: h?.bought_on || "", max: new Date(Date.now() + 9 * 36e5).toISOString().slice(0, 10) }); w.append(el("span", null, "산 날 (모르면 비움)"), i); f.append(w); return i; })();
    const uw = el("label", "my-fld"), use = el("select", "my-in");
    for (const [k, v] of Object.entries(USE)) { const o = el("option", null, v); o.value = k; if ((h?.use_type || "live") === k) o.selected = true; use.append(o); }
    uw.append(el("span", null, "쓰임"), use); f.append(uw);
    const deposit = moneyField(f, "세입자에게 받은 보증금", h?.deposit, "돌려줄 돈 — 빚으로 셈");
    const rent = moneyField(f, "받는 월세", h?.rent_monthly, "월세 줄 때만");
    const loan = moneyField(f, "남은 대출", h?.loan, "주택담보대출 등 남은 원금");
    const manual = moneyField(f, "지금 시세를 직접 적기 (선택)", h?.value_manual, kind === "other" ? "직접 입력한 집은 이 값이 지금 값" : "비우면 실거래로 어림");
    const sync = () => { deposit.closest("label").hidden = use.value === "live" || use.value === "empty"; rent.closest("label").hidden = use.value !== "wolse"; };
    use.addEventListener("change", sync); sync();
    const mw = el("label", "my-fld"), memo = Object.assign(el("input", "my-in"), { type: "text", maxLength: 100, value: h?.memo || "", placeholder: "주소 번지·호수는 적지 않아도 돼요" });
    mw.append(el("span", null, "메모 (선택)"), memo); f.append(mw);
    const msg = el("div", "my-msg");
    const save = el("button", "my-save", isNew ? "저장" : "고친 내용 저장"); save.type = "button";
    const cancel = el("button", "my-btn", "취소"); cancel.type = "button"; cancel.onclick = () => { editing = null; picked = null; rerender(); };
    const nv = i => (i.value === "" ? null : Number(i.value));
    save.onclick = async () => {
      const a = nv(area), nmv = cur ? (cur.name || cur.place_key) : nameIn.value.trim();
      if (!nmv) return (msg.textContent = "이름을 적어 주세요.");
      if (cur && !(a > 0)) return (msg.textContent = "전용면적을 적어 주세요 — 위 크기 단추를 눌러도 돼요.");
      for (const i of [bought, deposit, rent, loan, manual]) if (i.value !== "" && !(Number(i.value) >= 0)) return (msg.textContent = "금액은 0 이상 숫자(만 원)로 적어 주세요.");
      if (!cur && nv(manual) == null && nv(bought) == null) return (msg.textContent = "직접 입력한 집은 지금 시세나 산 값 중 하나를 적어 주세요.");
      const live = use.value === "live" || use.value === "empty";
      const row = { name: nmv, area: a, price_bought: nv(bought), bought_on: on.value || null, use_type: use.value, deposit: live ? null : nv(deposit), rent_monthly: use.value === "wolse" ? nv(rent) : null,
        loan: nv(loan), value_manual: nv(manual), memo: memo.value.trim() || null };
      if (isNew) Object.assign(row, cur ? { kind: cur.kind, sgg_cd: cur.sgg_cd, umd_nm: cur.umd_nm, place_key: cur.place_key } : { kind: "other", sgg_cd: null, umd_nm: null, place_key: null });
      save.disabled = true; msg.textContent = "저장하는 중…";
      const r = isNew ? await db.from("my_homes").insert(row) : await db.from("my_homes").update(row).eq("id", h.id);
      if (r.error) { save.disabled = false; msg.textContent = `저장하지 못했어요: ${r.error.message}`; return; }
      editing = null; picked = null;
      load(true);
    };
    const btns = el("div", "my-act"); btns.append(save, cancel);
    f.append(btns, msg);
    return f;
  }

  globalThis.MYHOMES = { load, section, overall, totals, state: () => S, estimate, sizes };

  const css = document.createElement("style");
  css.textContent = `
.mh { display: grid; gap: 10px; border-top: 2px solid color-mix(in srgb, #f59e0b 45%, var(--line)); padding-top: 10px; }
.mh .my-head { align-items: center; }
.mh-card { border-color: color-mix(in srgb, #f59e0b 35%, var(--line)); }
.mh-hero { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; }
.mh-hero span { font-size: 12px; color: var(--muted); font-weight: 700; } .mh-hero b { font-size: 22px; font-weight: 800; color: #f59e0b; }
html[data-theme="light"] .mh-hero b { color: #b45309; }
.mh-sizes { display: flex; flex-wrap: wrap; gap: 4px; align-items: center; margin-top: 3px; }
.mh-sizes button { font: inherit; font-size: 12px; padding: 3px 10px; border-radius: 999px; border: 1px solid var(--line); background: transparent; color: var(--text); cursor: pointer; }
.mh-sizes button.on { border-color: #f59e0b; background: color-mix(in srgb, #f59e0b 18%, transparent); font-weight: 700; }
.mh-won { color: var(--muted); }
.mh-all { border: 1px solid color-mix(in srgb, #f59e0b 45%, var(--line)); border-radius: 14px; padding: 12px 14px; display: grid; gap: 6px; background: color-mix(in srgb, #f59e0b 6%, transparent); }
.mh-allv b { font-size: 24px; font-weight: 800; } .mh-allv small { color: var(--muted); font-size: 12px; }
.mh-allkv { display: grid; gap: 2px; } .mh-allkv div { display: flex; justify-content: space-between; gap: 8px; font-size: 13px; } .mh-allkv span { color: var(--muted); }
.mh-bar { height: 10px; }
`;
  document.head.append(css);
})();
