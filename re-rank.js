// 🏆 [순위] 탭 (사용자 2026-11-26 "순위 탭도 이어서" — 부동산 아이디어 2차 ⑤, 기억해 둔 다음 단계)
// - re-impact.js 가 re-colormap.js 다음에 불러옴(real-estate.html 수정 없음). 탭 버튼·칸을 이 파일이 만들고 showTab 을 감쌈(기억 reRankTab·reRankView·reRankKind·reRankCat·reRankReg·reRankArea)
// - [🏢 단지 순위 | 🗺 시·구 순위] 두 칸. 새로 받는 표 없음 — 이미 있는 표만 읽음
//   ① 단지 순위(종류·지역 고르기, 30곳): 거래 많은(re_places 12개월) · 3.3㎡당 비싼 · 3.3㎡당 싼(거래 10건↑) · 신고가 많은(re_new_highs 최근 60일, 아파트)
//      · 전세가율 높은(re_gap_places — 위험 쪽) · 갭 작은(re_gap_places — 전세 끼고 적은 돈, 같은 말이라 경고 함께)
//      줄을 누르면 단지 상세, 줄 끝 ★(관심 단지 REWATCH)·🏠(집 비교 REHOMECMP) 담기
//   ② 시·구 순위: 지도 색칠(RECOLOR.values)과 같은 계산 — 1년 가격 변화·거래 늘어남·신고가 비율·전세가율·갭·금리 내린 뒤 반응, 72곳 막대 + [🎨 지도에 칠하기]
// - 2026-12-17 디자인 바꿈(사용자 요청): 순위 종류마다 색·큰 단추, 1~3위 메달 카드, 줄마다 1위 대비 막대. 비싼 순이면 줄마다 이유 꼬리표(re-why.js)
// - 투자 권유가 아님(순위 = 숫자 정렬일 뿐)
(() => {
  if (typeof db === "undefined" || typeof el !== "function" || typeof SGG === "undefined" || typeof showTab !== "function" || typeof KIND === "undefined") return;
  const H = 3600e3;
  const store = {
    get(k, d) { try { const v = JSON.parse(localStorage.getItem(k) || "null"); return v == null ? d : v; } catch { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* 기억 없음 */ } },
  };
  const KN = { apt: "아파트", villa: "빌라", offi: "오피스텔" };
  const won = v => (v == null || !Number.isFinite(v) ? "–" : typeof fmtMan === "function" ? fmtMan(Math.round(v)) : `${Math.round(v).toLocaleString()}만`);
  const eok = man => (man == null || !Number.isFinite(man) ? "–" : Math.abs(man) >= 10000 ? `${man < 0 ? "−" : ""}${(Math.abs(man) / 10000).toFixed(Math.abs(man) >= 100000 ? 0 : 1)}억` : `${man < 0 ? "−" : ""}${Math.round(Math.abs(man)).toLocaleString()}만`);
  const md = s => String(s || "").slice(5, 10).replace("-", "/");
  const nameOf = p => (p.kind === "apt" ? p.name || p.apt_nm || p.place_key : p.name && !String(p.name).startsWith("(") ? p.name : `${p.place_key}번지`);
  const sggName = c => `${SGG[c]?.sido === "서울" ? "서울 " : ""}${SGG[c]?.name || c}`;
  const isoAgo = days => new Date(Date.now() + 9 * H - days * 864e5).toISOString().slice(0, 10);

  // 지역 고르기: 전체 / 서울 전체 / 경기 전체 / 서울 구 / 경기 시 전체·구
  const REG = [{ label: "서울·경기 전체", codes: Object.keys(SGG) }, { label: "서울 전체", codes: Object.keys(SGG).filter(c => c.startsWith("11")) }, { label: "경기 전체", codes: Object.keys(SGG).filter(c => c.startsWith("41")) }];
  {
    const cities = new Map();
    for (const [code, v] of Object.entries(SGG)) {
      if (v.sido === "서울") { REG.push({ label: `서울 ${v.name}`, codes: [code], g: "서울" }); continue; }
      const [city, gu] = v.name.split(" ");
      (cities.get(city) || cities.set(city, []).get(city)).push({ code, gu });
    }
    for (const [city, xs] of cities) {
      if (xs.length > 1 || xs[0].gu) { REG.push({ label: `${city} 전체`, codes: xs.map(x => x.code), g: "경기" }); for (const x of xs) REG.push({ label: `${city} ${x.gu}`, codes: [x.code], g: "경기" }); }
      else REG.push({ label: city, codes: [xs[0].code], g: "경기" });
    }
  }
  const CATS = {
    trades: { label: "거래 많은", icon: "🔁", color: "#3b82f6", note: "최근 12개월 매매 거래 수(취소된 거래 뺌)" },
    dear: { label: "비싼 (평당)", icon: "💎", color: "#8b5cf6", note: "최근 12개월 한 평(3.3㎡)당 매매가 중간값, 거래 3건 이상. 노란 꼬리표는 비싼 이유로 볼 만한 점이에요(자료로 찾은 것, 점선은 추정)" },
    cheap: { label: "싼 (평당)", icon: "🪙", color: "#22c55e", note: "최근 12개월 한 평(3.3㎡)당 매매가 중간값이 낮은 곳, 거래 10건 이상(너무 작은 곳 빼려고)" },
    highs: { label: "신고가 많은", icon: "🔥", color: "#f97316", note: "최근 60일 신고가 거래 수(같은 단지·크기 그 전 3년 최고가보다 비싼 거래, 해제 뺌) — 아파트만", apt: true },
    ratio: { label: "전세가율 높은", icon: "🛡", color: "#ef4444", note: "같은 단지·건물·크기의 12개월 신규 전세 ÷ 매매(매매 5건·전세 3건 이상) — 80% 넘으면 깡통전세 위험" },
    gap: { label: "갭 작은", icon: "🧮", color: "#14b8a6", note: "같은 단지·건물·크기의 매매 − 신규 전세(12개월 중간값, 매매 5건·전세 3건 이상), 0보다 큰 것만 — 갭이 작다 = 전세가율이 높다 = 위험과 같은 말" },
  };
  let view = store.get("reRankView", "place"); if (!["place", "sgg"].includes(view)) view = "place";
  let kind = store.get("reRankKind", "apt"); if (!KN[kind]) kind = "apt";
  let cat = store.get("reRankCat", "trades"); if (!CATS[cat]) cat = "trades";
  let reg = store.get("reRankReg", 0); if (!REG[reg]) reg = 0;
  let smode = store.get("reRankSgg", "price");

  // ── 탭·칸 ──
  const tabs = document.querySelector(".side-tabs");
  const anchor = document.getElementById("pane-homecmp") || document.getElementById("pane-finder") || document.getElementById("pane-stats");
  if (!tabs || !anchor) return;
  const btn = el("button", null, "순위"); btn.type = "button"; btn.setAttribute("role", "tab"); btn.dataset.tab = "rank";
  tabs.append(btn);
  const pane = el("section", "pane rk"); pane.id = "pane-rank"; pane.setAttribute("role", "tabpanel"); pane.hidden = true;
  anchor.after(pane);
  let active = false;
  const prevShow = showTab;
  showTab = function (name, ...rest) {
    if (name === "rank") {
      const r = prevShow.call(this, name, ...rest);
      active = true; pane.hidden = false;
      for (const b of document.querySelectorAll(".side-tabs button")) b.setAttribute("aria-selected", String(b.dataset.tab === "rank"));
      store.set("reRankTab", 1);
      render();
      return r;
    }
    if (name !== "detail" || active) { active = false; pane.hidden = true; }
    if (name !== "detail") { try { localStorage.removeItem("reRankTab"); } catch { /* 기억 없음 */ } }
    return prevShow.call(this, name, ...rest);
  };
  btn.addEventListener("click", () => showTab("rank"));

  // ── 그리기 ──
  const chips = (items, cur, onPick, cls = "") => { const d = el("div", `rk-chips ${cls}`); for (const [k, t] of items) { const b = el("button", k === cur ? "on" : null, t); b.type = "button"; b.addEventListener("click", () => onPick(k)); d.append(b); } return d; };
  function render() {
    if (!active) return;
    const parts = [];
    parts.push(chips([["place", "🏢 단지 순위"], ["sgg", "🗺 시·구 순위"]], view, v => { view = v; store.set("reRankView", v); render(); }, "rk-tabs"));
    const out = el("div", "rk-out"); out.id = "rkOut";
    if (view === "place") {
      const grid = el("div", "rk-cats");
      for (const [k, c] of Object.entries(CATS)) { const b = el("button", k === cat ? "on" : null); b.type = "button"; b.style.setProperty("--rc", c.color); b.setAttribute("aria-pressed", String(k === cat)); b.append(el("i", null, c.icon), el("span", null, c.label)); b.addEventListener("click", () => { cat = k; store.set("reRankCat", k); render(); }); grid.append(b); }
      parts.push(grid);
      const row = el("div", "rk-row");
      row.append(chips(Object.entries(KN).map(([k, n]) => [k, n]), CATS[cat].apt ? "apt" : kind, k => { kind = k; store.set("reRankKind", k); render(); }, CATS[cat].apt ? "rk-dim" : ""));
      const sel = el("select"); sel.setAttribute("aria-label", "지역");
      REG.forEach((r, i) => sel.append(Object.assign(el("option", null, r.label), { value: String(i) })));
      sel.value = String(reg);
      sel.addEventListener("change", () => { reg = Number(sel.value); store.set("reRankReg", reg); render(); });
      row.append(sel);
      const ttl = el("div", "rk-title"); ttl.append(el("b", null, `${CATS[cat].icon} ${CATS[cat].label} ${KN[CATS[cat].apt ? "apt" : kind]}`), el("span", null, REG[reg].label)); ttl.style.setProperty("--rc", CATS[cat].color);
      out.style.setProperty("--rc", CATS[cat].color);
      parts.push(row, ttl, el("p", "rk-note", CATS[cat].note), searchBox(), out);
      pane.replaceChildren(...parts);
      placeRank(out);
    } else {
      const modes = [["price", "1년 가격 변화"], ["volume", "거래 늘어남"], ["highs", "신고가 비율"], ["jeonse", "전세가율"], ["gap", "갭 (매매−전세)"], ["rate", "금리 내린 뒤 반응"]];
      if (!modes.some(m => m[0] === smode)) smode = "price";
      parts.push(chips(modes, smode, m => { smode = m; store.set("reRankSgg", m); render(); }));
      if (["price", "volume", "jeonse", "gap"].includes(smode)) parts.push(chips(Object.entries(KN).map(([k, n]) => [k, n]), kind, k => { kind = k; store.set("reRankKind", k); render(); }));
      parts.push(out);
      pane.replaceChildren(...parts);
      sggRank(out);
    }
  }
  const placeKey = r => `${r.kind}|${r.sgg_cd}|${r.umd_nm}|${r.place_key}`;
  function actions(p) {
    const d = el("span", "rk-acts");
    if (globalThis.REWATCH?.toggle) {
      const on = () => (REWATCH.list || []).some(x => placeKey(x) === placeKey(p));
      const b = el("button", null); b.type = "button";
      const sync = () => { b.textContent = on() ? "★" : "☆"; b.title = on() ? "관심 단지에서 빼기" : "관심 단지로 담기"; b.classList.toggle("on", on()); };
      b.addEventListener("click", async e => { e.stopPropagation(); await REWATCH.toggle(p); sync(); });
      sync(); d.append(b);
    }
    if (globalThis.REHOMECMP?.toggle) {
      const on = () => (REHOMECMP.list || []).some(x => placeKey(x) === placeKey(p));
      const b = el("button", null, "🏠"); b.type = "button";
      const sync = () => { b.title = on() ? "집 비교에서 빼기" : "집 비교에 담기"; b.classList.toggle("on", on()); };
      b.addEventListener("click", e => { e.stopPropagation(); REHOMECMP.toggle(p); sync(); });
      sync(); d.append(b);
    }
    return d;
  }
  function list(out, rows, metric) {
    if (!rows.length) { out.replaceChildren(el("p", "rk-note", "이 조건에 맞는 곳이 없어요.")); return; }
    const ol = el("ol", "rk-list rk-place"), ms = rows.map(metric), top = Math.max(...ms.map(m => Math.abs(m.n || 0))) || 1;
    rows.forEach((r, i) => {
      const li = el("li", i < 3 ? `top t${i + 1}` : null), b = el("button", "rk-item"); b.type = "button"; b.title = "상세 열기";
      const m = ms[i]; li.dataset.k = placeKey(r);
      const l = el("span", "rk-l"); l.append(el("b", null, nameOf(r)), el("small", null, `${KN[r.kind] || ""} · ${sggName(r.sgg_cd)} ${r.umd_nm}${r.build_year ? ` · ${r.build_year}년` : ""}${m.sub ? ` · ${m.sub}` : ""}`));
      const v = el("span", `rk-v ${m.cls || ""}`); v.append(el("b", null, m.main)); if (m.small) v.append(el("small", null, m.small));
      const bar = el("span", "rk-pb"), f = el("i"); f.style.width = `${Math.max(2, Math.abs(m.n || 0) / top * 100)}%`; bar.append(f);
      b.append(el("span", "rk-n", i < 3 ? ["🥇", "🥈", "🥉"][i] : String(i + 1)), l, v, bar);
      b.addEventListener("click", () => { try { openPlace({ kind: r.kind, sgg_cd: r.sgg_cd, umd_nm: r.umd_nm, place_key: r.place_key, name: r.name || r.apt_nm, build_year: r.build_year }); } catch (e) { console.warn("re-rank", e); } });
      li.append(b, actions({ kind: r.kind, sgg_cd: r.sgg_cd, umd_nm: r.umd_nm, place_key: r.place_key, name: r.name || r.apt_nm, build_year: r.build_year, pyeong_12m: r.pyeong_12m, trades_12m: r.trades_12m }));
      ol.append(li);
    });
    out.replaceChildren(ol);
    if (cat !== "dear" && rows[0].kind === "apt" && globalThis.STATION) STATION.of(rows.map(r => r.place_key)).then(m => {   // 🚇 역까지 걷는 시간(비싼 순은 이유 꼬리표에 있음)
      for (const li of ol.children) { const s = m.get(li.dataset.k.split("|")[3]); if (s) li.querySelector(".rk-l").append(el("span", "st-chip", `🚇 ${STATION.text(s)}`)); }
    }).catch(() => { /* 표가 아직 없음 */ });
  }
  // ── 🔎 이 순위에서 단지 찾기(2026-12-18 사용자 "순위 탭에 검색 기능") — 지금 고른 순위·종류·지역 안에서 몇 위인지 ──
  let lastHighs = null, sq = "";
  function searchBox() {
    const box = el("div", "rk-search");
    const form = el("form", "rk-sform"), inp = el("input"), go = el("button", null, "찾기");
    inp.type = "search"; inp.placeholder = "🔎 단지·동·역으로 찾기 (예: 은마, 대치동, 강남역)"; inp.value = sq; inp.setAttribute("aria-label", "순위에서 단지 찾기"); go.type = "submit";
    const res = el("div", "rk-sres");
    form.append(inp, go);
    form.addEventListener("submit", e => { e.preventDefault(); sq = inp.value.trim(); findInRank(sq, res); });
    box.append(form, res);
    if (sq) setTimeout(() => findInRank(sq, res), 0);
    return box;
  }
  const cnt = async q => { const { count, error } = await q; if (error) throw error; return count || 0; };
  async function rankOf(p) {
    const codes = REG[reg].codes, k = CATS[cat].apt ? "apt" : kind;
    const head = () => db.from("re_places").select("place_key", { count: "exact", head: true }).eq("kind", k).in("sgg_cd", codes);
    if (cat === "trades") {
      if (!(p.trades_12m > 0)) return { why: "최근 12개월 거래가 없어서 이 순위에 안 들어가요" };
      const [above, total] = await Promise.all([cnt(head().gt("trades_12m", p.trades_12m)), cnt(head().gt("trades_12m", 0))]);
      return { rank: above + 1, total, main: `${p.trades_12m.toLocaleString()}건`, n: p.trades_12m };
    }
    if (cat === "dear" || cat === "cheap") {
      const min = cat === "cheap" ? 10 : 3;
      if (!p.pyeong_12m || (p.trades_12m || 0) < min) return { why: `최근 12개월 거래가 ${min}건 미만이라 이 순위에 안 들어가요 (${p.trades_12m || 0}건)` };
      const base = () => head().not("pyeong_12m", "is", null).gte("trades_12m", min);
      const [above, total] = await Promise.all([cnt(cat === "dear" ? base().gt("pyeong_12m", p.pyeong_12m) : base().lt("pyeong_12m", p.pyeong_12m)), cnt(base())]);
      return { rank: above + 1, total, main: won(p.pyeong_12m), small: `한 평당 · 거래 ${p.trades_12m}건`, n: p.pyeong_12m };
    }
    if (cat === "highs") {
      if (!lastHighs) return { why: "순위를 다 불러온 뒤 다시 찾아 주세요" };
      const i = lastHighs.findIndex(r => r.sgg_cd === p.sgg_cd && r.place_key === p.place_key);
      if (i < 0) return { why: "최근 60일 안에 신고가 거래가 없어요" };
      const r = lastHighs[i];
      return { rank: i + 1, total: lastHighs.length, main: `${r.n}건`, small: `가장 크게 +${r.top.toFixed(1)}%`, n: r.n };
    }
    // 전세가율·갭: 그 집의 크기 중 순위에 들어가는 것
    const g = () => db.from("re_gap_places").select("place_key", { count: "exact", head: true }).eq("kind", k).in("sgg_cd", codes).gte("n_sale", 5).gte("n_jeonse", 3);
    let { data: rows, error } = await db.from("re_gap_places").select("area,sale,jeonse,gap,ratio,n_sale,n_jeonse").eq("kind", k).eq("sgg_cd", p.sgg_cd).eq("place_key", p.place_key).gte("n_sale", 5).gte("n_jeonse", 3);
    if (error) throw error;
    if (cat === "gap") rows = (rows || []).filter(r => r.gap > 0);
    if (!rows?.length) return { why: "같은 크기 매매 5건·신규 전세 3건 이상인 크기가 없어서 이 순위에 안 들어가요" };
    const best = rows.sort((a, b) => (cat === "ratio" ? b.ratio - a.ratio : a.gap - b.gap))[0];
    const [above, total] = cat === "ratio" ? await Promise.all([cnt(g().gt("ratio", best.ratio)), cnt(g())]) : await Promise.all([cnt(g().gt("gap", 0).lt("gap", best.gap)), cnt(g().gt("gap", 0))]);
    return { unit: "개(단지·크기)", rank: above + 1, total, main: cat === "ratio" ? `${Math.round(best.ratio)}%` : `갭 ${eok(best.gap)}`, small: `${Math.round(best.area)}㎡ · 매매 ${eok(best.sale)} · 전세 ${eok(best.jeonse)}`, n: cat === "ratio" ? best.ratio : best.gap };
  }
  let sseq = 0;
  async function findInRank(q, res) {
    const my = ++sseq;
    if (!q) { res.replaceChildren(); return; }
    res.replaceChildren(el("p", "rk-note", "찾는 중…"));
    try {
      const codes = new Set(REG[reg].codes), k = CATS[cat].apt ? "apt" : kind;
      const qq = q.replace(/\s+/g, "");
      // 🚇 "○○역" → 그 역 근처 아파트 안 순위
      if (/역$/.test(qq) && qq.length >= 2) { if (await stationArea(qq.replace(/역$/, ""), res, my)) return; }
      let cands = [];
      let dongs = [];
      if (globalThis.RESEARCH?.find) { const r = await RESEARCH.find(q); cands = [...(r?.strong || []), ...(r?.weak || [])]; dongs = r?.dongHits || []; }
      // 📍 동 이름(응암동·잠실·대치동…) → 그 동 안 순위
      const dongLike = /(동|가|읍|면|리)$/.test(qq) || !cands.some(p => p.score >= 4);
      const dm = new Map();
      for (const d of dongs) {
        const u = d.umd_nm.replace(/\s/g, ""), hit = u === qq || u === `${qq}동` || (/\d가$/.test(u) && u.startsWith(qq)) || (qq.length >= 2 && u.replace(/\d*동$/, "") === qq.replace(/\d*동$/, ""));
        if (!hit || !codes.has(d.sgg_cd)) continue;
        const key = `${d.sgg_cd}|${d.umd_nm}`; dm.set(key, { sgg: d.sgg_cd, umd: d.umd_nm, n: (dm.get(key)?.n || 0) + (d.trades_12m || 0) });
      }
      if (dongLike && dm.size && my === sseq) { dongArea([...dm.values()].sort((a, b) => b.n - a.n), res, my, cands.filter(p => p.kind === k && codes.has(p.sgg_cd) && p.score >= 4)); return; }
      else { const { data } = await db.from("re_places").select("kind,sgg_cd,umd_nm,place_key,name,build_year,trades_12m,pyeong_12m").ilike("name", `*${q.replace(/[,()*]/g, " ")}*`).order("trades_12m", { ascending: false }).limit(40); cands = data || []; }
      const all = cands;
      cands = cands.filter(p => p.kind === k && codes.has(p.sgg_cd)).slice(0, 6);
      if (my !== sseq) return;
      if (!cands.length) {
        const other = all.find(p => p.kind === k) || all[0];
        res.replaceChildren(el("p", "rk-note", other
          ? `"${q}"은(는) 지금 고른 ${KN[k]} · ${REG[reg].label} 안에 없어요. 찾은 곳: ${nameOf(other)} (${KN[other.kind]} · ${sggName(other.sgg_cd)} ${other.umd_nm}) — 위의 종류·지역을 바꿔 보세요.`
          : `"${q}"에 맞는 단지·건물을 못 찾았어요. 띄어쓰기를 바꾸거나 이름 일부만 넣어 보세요.`));
        return;
      }
      const ranks = await Promise.all(cands.map(p => rankOf(p).catch(e => ({ why: `순위를 못 셌어요: ${e.message || e}` }))));
      if (my !== sseq) return;
      const ol = el("ol", "rk-list rk-place rk-found");
      cands.forEach((p, i) => {
        const R = ranks[i], li = el("li"), b = el("button", "rk-item"); b.type = "button"; b.title = "상세 열기";
        li.dataset.k = placeKey(p);
        const l = el("span", "rk-l"); l.append(el("b", null, nameOf(p)), el("small", null, `${KN[p.kind] || ""} · ${sggName(p.sgg_cd)} ${p.umd_nm}${p.build_year ? ` · ${p.build_year}년` : ""}`));
        const v = el("span", "rk-v");
        if (R.rank) { v.append(el("b", null, R.main)); if (R.small) v.append(el("small", null, R.small)); }
        else v.append(el("small", null, R.why));
        const n = el("span", "rk-n rk-rank", R.rank ? `${R.rank.toLocaleString()}위` : "–");
        if (R.rank) n.title = `${REG[reg].label} ${KN[k]} ${R.total.toLocaleString()}${R.unit || "곳"} 중 ${R.rank.toLocaleString()}위`;
        b.append(n, l, v);
        if (R.rank) b.append(el("span", "rk-of", `${REG[reg].label} ${KN[k]} ${R.total.toLocaleString()}${R.unit || "곳"} 중 ${R.rank.toLocaleString()}위 · 상위 ${Math.max(1, Math.round(R.rank / Math.max(1, R.total) * 100))}%${R.rank <= 30 ? " — 아래 순위 목록에 있어요" : ""}`));
        b.addEventListener("click", () => { try { openPlace({ kind: p.kind, sgg_cd: p.sgg_cd, umd_nm: p.umd_nm, place_key: p.place_key, name: p.name, build_year: p.build_year }); } catch (e) { console.warn("re-rank", e); } });
        li.append(b, actions(p));
        ol.append(li);
        if (R.rank && R.rank <= 30) { const row = document.querySelector(`#rkOut .rk-place > li[data-k="${CSS.escape(placeKey(p))}"]`); if (row) row.classList.add("rk-hit"); }
      });
      res.replaceChildren(ol);
    } catch (e) { if (my === sseq) res.replaceChildren(el("p", "rk-warn", `찾지 못했어요: ${e.message || e}`)); }
  }

  // 📍 동 안 순위 · 🚇 역 근처 아파트 순위 (검색 결과 칸에)
  function areaHead(res, title, sub, chipsEl) {
    const box = el("div", "rk-area"), h = el("div", "rk-area-h");
    h.append(el("b", null, title), el("small", null, sub));
    box.append(h); if (chipsEl) box.append(chipsEl);
    const out = el("div", "rk-area-out"); box.append(out);
    res.replaceChildren(box);
    return out;
  }
  function dongArea(list2, res, my, exact) {
    const draw = i => {
      const d = list2[i], k = CATS[cat].apt ? "apt" : kind;
      let ch = null;
      if (list2.length > 1) ch = chips(list2.slice(0, 8).map((x, j) => [String(j), `${sggName(x.sgg)} ${x.umd}`]), String(i), v => draw(Number(v)));
      const out = areaHead(res, `📍 ${sggName(d.sgg)} ${d.umd} 안 — ${CATS[cat].icon} ${CATS[cat].label} ${KN[k]} 순위`, "이 동 안에서만 센 순위예요. 위의 순위 종류·종류(아파트·빌라·오피스텔)를 바꾸면 그 기준으로 다시 찾아요.", ch);
      placeRank(out, { sgg: d.sgg, umd: d.umd });
      if (exact?.length) res.firstChild.append(el("p", "rk-note", `같은 이름의 단지도 있어요: ${exact.slice(0, 3).map(nameOf).join(", ")} — 단지 이름을 조금 더 넣어 찾으면 그 단지 순위를 보여 드려요.`));
    };
    if (my === sseq) draw(0);
  }
  async function stationArea(stem, res, my) {
    const codes = REG[reg].codes;
    const { data, error } = await db.from("re_kapt").select("sgg_cd,station,line,walk,place_keys").ilike("station", `*${stem.replace(/[,()*]/g, "")}*`).in("sgg_cd", codes).limit(1000);
    if (my !== sseq) return true;
    if (error) { res.replaceChildren(el("p", "rk-warn", `역 정보를 읽지 못했어요: ${error.message}`)); return true; }
    const norm = s => s.replace(/\s/g, "").replace(/역$/, "");
    const near = (data || []).filter(r => String(r.station || "").split(/[,·/]/).some(x => norm(x) === stem) && r.place_keys?.length);
    if (!near.length) {
      res.replaceChildren(el("p", "rk-note", `"${stem}역" 근처 아파트를 ${REG[reg].label} 안에서 못 찾았어요. 역 정보는 아파트 관리사무소가 적은 값이라 빠진 단지가 있어요(빌라·오피스텔은 역 정보 없음). 지역을 '서울·경기 전체'로 바꾸거나 동 이름으로 찾아 보세요.`));
      return true;
    }
    const keys = [...new Set(near.flatMap(r => r.place_keys))].slice(0, 300), sggs = [...new Set(near.map(r => r.sgg_cd))];
    const walks = {}; for (const r of near) walks[r.walk || "모름"] = (walks[r.walk || "모름"] || 0) + 1;
    const note = (CATS[cat].apt || kind === "apt" ? "" : "역 정보는 아파트만 있어서 아파트로 보여 드려요. ") + `관리사무소가 적은 역 정보 기준 · 걸어서 ${Object.entries(walks).map(([w, n]) => `${w} ${n}곳`).join(", ")}`;
    const out = areaHead(res, `🚇 ${stem}역 근처 아파트 ${near.length}곳 — ${CATS[cat].icon} ${CATS[cat].label} 순위`, note);
    placeRank(out, { keys, sggs });
    return true;
  }

  let seq = 0;
  let aseq = 0;
  async function placeRank(out, scope) {
    // scope 없으면 순위 목록, 있으면 그 동(sgg+umd) 또는 역 근처 아파트(keys) 안의 순위(검색용 — 아래 목록과 따로 셈)
    const my = scope ? ++aseq : ++seq, alive = () => (scope ? my === aseq : my === seq);
    const codes = scope?.sggs || (scope?.sgg ? [scope.sgg] : REG[reg].codes), k = scope?.keys ? "apt" : CATS[cat].apt ? "apt" : kind;
    const sc = (q, keyCol = "place_key") => { if (scope?.umd) q = q.eq("umd_nm", scope.umd); if (scope?.keys) q = q.in(keyCol, scope.keys); return q; };
    out.replaceChildren(el("p", "rk-note", "불러오는 중…"));
    try {
      const COLS = "kind,sgg_cd,umd_nm,place_key,name,build_year,trades_12m,pyeong_12m,last_date,last_price,last_area";
      if (cat === "trades" || cat === "dear" || cat === "cheap") {
        let q = sc(db.from("re_places").select(COLS).eq("kind", k).in("sgg_cd", codes));
        if (cat === "trades") q = q.gt("trades_12m", 0).order("trades_12m", { ascending: false });
        else q = q.not("pyeong_12m", "is", null).gte("trades_12m", cat === "cheap" ? 10 : 3).order("pyeong_12m", { ascending: cat === "cheap" });
        const { data, error } = await q.limit(30);
        if (error) throw error;
        if (!alive()) return;
        list(out, data || [], r => cat === "trades"
          ? { n: r.trades_12m, main: `${r.trades_12m.toLocaleString()}건`, small: r.pyeong_12m ? `평당 ${won(r.pyeong_12m)}` : "", sub: r.last_date ? `마지막 ${md(r.last_date)} ${won(r.last_price)}` : "" }
          : { n: r.pyeong_12m, main: won(r.pyeong_12m), small: `한 평당 · 거래 ${r.trades_12m}건`, sub: r.last_date ? `마지막 ${md(r.last_date)} ${won(r.last_price)}${r.last_area ? ` (${Math.round(r.last_area)}㎡)` : ""}` : "" });
        if (cat === "dear" && globalThis.WHY && data?.length) WHY.rank(data).then(m => {          // 💡 비싼 이유 꼬리표
          if (!alive()) return;
          for (const li of out.querySelectorAll(".rk-place > li")) { const R = m.get(li.dataset.k); if (R?.list.length) li.querySelector(".rk-pb").before(WHY.tags(R)); }
        }).catch(e => console.warn("re-why", e));
      } else if (cat === "highs") {
        const rows = [];
        for (let off = 0; off < 6000; off += 1000) {
          const { data, error } = await sc(db.from("re_new_highs").select("sgg_cd,umd_nm,apt_seq,apt_nm,price,prev_max,deal_date,canceled").in("sgg_cd", codes), "apt_seq").gte("deal_date", isoAgo(60)).order("deal_date", { ascending: false }).range(off, off + 999);
          if (error) throw error;
          rows.push(...(data || [])); if (!data || data.length < 1000) break;
        }
        if (!alive()) return;
        const by = new Map();
        for (const h of rows) {
          if (h.canceled) continue;
          const key = `${h.sgg_cd}|${h.apt_seq}`, a = by.get(key) || { kind: "apt", sgg_cd: h.sgg_cd, umd_nm: h.umd_nm, place_key: h.apt_seq, apt_nm: h.apt_nm, n: 0, top: 0, last: "" };
          a.n++; a.top = Math.max(a.top, (h.price / h.prev_max - 1) * 100); if (h.deal_date > a.last) a.last = h.deal_date; by.set(key, a);
        }
        const sorted = [...by.values()].sort((a, b) => b.n - a.n || b.top - a.top);
        if (!scope) lastHighs = sorted;
        const top = sorted.slice(0, 30);
        list(out, top, r => ({ n: r.n, main: `${r.n}건`, small: `가장 크게 +${r.top.toFixed(1)}%`, sub: `마지막 ${md(r.last)}`, cls: "hot" }));
      } else {
        let q = sc(db.from("re_gap_places").select("kind,sgg_cd,umd_nm,place_key,name,build_year,area,sale,jeonse,gap,ratio,n_sale,n_jeonse").eq("kind", k).in("sgg_cd", codes).gte("n_sale", 5).gte("n_jeonse", 3));   // 거래가 몇 건뿐인 곳은 값이 크게 튀어서 뺌
        q = cat === "ratio" ? q.order("ratio", { ascending: false }) : q.gt("gap", 0).order("gap", { ascending: true });
        const { data, error } = await q.limit(30);
        if (error) throw error;
        if (!alive()) return;
        list(out, data || [], r => {
          const risk = r.ratio >= 80 ? "bad" : r.ratio >= 70 ? "warn" : "";
          return cat === "ratio"
            ? { n: r.ratio, main: `${Math.round(r.ratio)}%`, small: `매매 ${eok(r.sale)} · 전세 ${eok(r.jeonse)}`, sub: `${Math.round(r.area)}㎡ · 매매 ${r.n_sale}건`, cls: risk }
            : { n: r.gap, main: `갭 ${eok(r.gap)}`, small: `전세가율 ${Math.round(r.ratio)}%${risk === "bad" ? " 위험" : risk === "warn" ? " 주의" : ""}`, sub: `${Math.round(r.area)}㎡ · 매매 ${eok(r.sale)} · 전세 ${eok(r.jeonse)}`, cls: risk };
        });
        if (data?.length) out.append(el("p", "rk-warn", "⚠ 전세가율이 높을수록(갭이 작을수록) 집값이 조금만 내려도 보증금을 돌려주기 어려워요. 투자 권유가 아니에요. 단지 상세의 '🛡 전세 위험 체크'를 꼭 보세요."));
      }
      if (alive() && cat !== "ratio" && cat !== "gap") out.append(el("p", "rk-note", "순위는 숫자를 정렬한 것일 뿐이에요. 투자 권유가 아니에요."));
    } catch (e) { if (alive()) out.replaceChildren(el("p", "rk-warn", `불러오지 못했어요: ${e.message || e}`)); }
  }
  async function sggRank(out) {
    const my = ++seq;
    out.replaceChildren(el("p", "rk-note", "불러오는 중…"));
    if (!globalThis.RECOLOR?.values) { out.replaceChildren(el("p", "rk-note", "지도 색칠 기능이 아직 준비되지 않았어요. 잠시 뒤 다시 눌러 주세요.")); return; }
    try {
      const res = await RECOLOR.values(smode, kind, { budget: 0 });
      if (my !== seq) return;
      const pct = smode === "highs" || smode === "jeonse";
      const fmt = v => (smode === "gap" ? eok(v * 10000) : pct ? `${Math.round(v)}%` : `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v).toFixed(1)}${smode === "rate" ? "%p" : "%"}`);
      const rows = [...res.map].map(([code, x]) => ({ code, ...x })).sort((a, b) => (smode === "gap" ? a.v - b.v : b.v - a.v));
      if (!rows.length) { out.replaceChildren(el("p", "rk-note", "아직 자료가 없어요.")); return; }
      const max = Math.max(...rows.map(r => Math.abs(r.v))) || 1;
      const head = el("div", "rk-sgghead");
      const go = el("button", "rk-go", "🎨 지도에 칠하기"); go.type = "button";
      go.addEventListener("click", () => { try { RECOLOR.setMode(smode, kind); } catch { /* 색칠만 */ } });
      head.append(el("small", "rk-note", `${res.basis} · ${rows.length}곳${smode === "gap" ? " · 갭이 작은 순" : " · 높은 순"}`), go);
      const ol = el("ol", "rk-list rk-sgg");
      rows.forEach((r, i) => {
        const li = el("li"), b = el("button", `rk-item${r.thin ? " thin" : ""}`); b.type = "button"; b.title = r.sub || "";
        const bar = el("span", "rk-bar"); const f = el("i"); f.style.width = `${Math.max(3, Math.abs(r.v) / max * 100)}%`; f.classList.add(r.v < 0 ? "neg" : "pos"); bar.append(f);
        const l = el("span", "rk-l"); l.append(el("b", null, sggName(r.code)), el("small", null, r.sub || ""));
        b.append(el("span", "rk-n", i < 3 ? ["🥇", "🥈", "🥉"][i] : String(i + 1)), l, bar, el("span", `rk-v ${smode === "price" || smode === "volume" || smode === "rate" ? (r.v < 0 ? "neg" : "pos") : ""}`, fmt(r.v)));
        b.addEventListener("click", () => { try { showTab("list"); pickSgg("list", r.code); } catch { /* 이동만 */ } });
        li.append(b); ol.append(li);
      });
      out.replaceChildren(head, ol, el("p", "rk-note", "흐린 줄 = 표본이 적어 흔들릴 수 있는 곳. 시·구를 누르면 목록·지도가 그곳으로 가요. 투자 권유가 아니에요."));
    } catch (e) { if (my === seq) out.replaceChildren(el("p", "rk-warn", `불러오지 못했어요: ${e.message || e}`)); }
  }

  try {
    if (store.get("reRankTab", 0) && !new URLSearchParams(location.search).get("sgg")) {
      let n = 0;
      const t = setInterval(() => { if (++n > 120) return clearInterval(t); if (document.getElementById("app")?.hidden) return; clearInterval(t); showTab("rank"); }, 500);
    }
  } catch { /* 기억 없음 */ }
  globalThis.RERANK = { render, set(o = {}) { if (o.view) view = o.view; if (o.cat) cat = o.cat; if (o.kind) kind = o.kind; if (o.reg != null) reg = o.reg; if (o.smode) smode = o.smode; render(); } };

  const css = document.createElement("style");
  css.textContent = `
.rk { overflow-y: auto; padding: 12px 14px 24px; display: grid; grid-template-columns: minmax(0, 1fr); gap: 12px; align-content: start; }
.rk-chips { display: flex; flex-wrap: wrap; gap: 6px; }
.rk-chips button { font: inherit; font-size: 13px; padding: 6px 14px; border-radius: 999px; border: 1px solid var(--line); background: var(--panel-2); color: var(--muted); cursor: pointer; }
.rk-chips button.on { border-color: var(--accent, #6366f1); color: var(--text); font-weight: 800; background: color-mix(in srgb, var(--accent, #6366f1) 26%, var(--panel-2)); }
.rk-chips.rk-dim { opacity: .45; pointer-events: none; }
.rk-chips.rk-tabs { display: grid; grid-template-columns: 1fr 1fr; gap: 4px; padding: 4px; border-radius: 12px; background: var(--bg); border: 1px solid var(--line); }
.rk-tabs button { border: 0; border-radius: 9px; font-size: 15px; padding: 9px; background: none; } .rk-tabs button.on { background: var(--accent, #6366f1); color: #fff; } html:not([data-theme="light"]) .rk-tabs button.on { color: #0b0f17; }
.rk-cats { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 8px; }
.rk-cats button { font: inherit; display: grid; justify-items: center; gap: 4px; padding: 10px 6px; border-radius: 12px; border: 1px solid var(--line); background: var(--panel-2); color: var(--text); cursor: pointer; font-size: 13px; font-weight: 600; }
.rk-cats i { font-style: normal; font-size: 21px; line-height: 1; width: 38px; height: 38px; display: grid; place-items: center; border-radius: 50%; background: color-mix(in srgb, var(--rc) 22%, transparent); }
.rk-cats button:hover { border-color: var(--rc); } .rk-cats button.on { border: 2px solid var(--rc); padding: 9px 5px; background: color-mix(in srgb, var(--rc) 18%, var(--panel-2)); font-weight: 800; }
.rk-row { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; justify-content: space-between; }
.rk-row select { padding: 7px 10px; border-radius: 10px; border: 1px solid var(--line); background: var(--panel-2); color: var(--text); font: inherit; font-size: 14px; }
.rk-title { display: flex; align-items: baseline; gap: 10px; flex-wrap: wrap; border-left: 5px solid var(--rc); padding-left: 10px; } .rk-title b { font-size: 19px; letter-spacing: -.02em; } .rk-title span { color: var(--muted); font-size: 13.5px; }
.rk-note { font-size: 12.5px; color: var(--muted); margin: 0; line-height: 1.55; } .rk-warn { font-size: 13px; color: #f59e0b; margin: 8px 0 0; line-height: 1.55; }
.rk-list { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: minmax(0, 1fr); gap: 7px; } .rk-list + .rk-note { margin-top: 10px; }
.rk-list li { display: flex; align-items: center; gap: 6px; padding-right: 8px; border: 1px solid var(--line); border-radius: 12px; background: var(--panel-2); }
.rk-list li:hover { border-color: var(--rc, var(--accent)); }
.rk-item { flex: 1; display: grid; grid-template-columns: 34px minmax(0, 1fr) auto; align-items: center; gap: 2px 10px; min-width: 0; font: inherit; text-align: left; background: none; border: 0; padding: 10px 4px 10px 10px; color: var(--text); cursor: pointer; } .rk-item.thin { opacity: .55; }
.rk-n { text-align: center; font-size: 15px; font-weight: 800; color: var(--muted); font-variant-numeric: tabular-nums; }
.rk-l { display: grid; min-width: 0; gap: 1px; } .rk-l > b { font-size: 15px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; } .rk-l > small { color: var(--muted); font-size: 12px; line-height: 1.45; }
.rk-v { display: grid; justify-items: end; text-align: right; font-variant-numeric: tabular-nums; } .rk-v b { font-size: 17px; font-weight: 800; color: color-mix(in srgb, var(--rc, var(--text)) 70%, var(--text)); } .rk-v small { color: var(--muted); font-size: 12px; }
.rk-v.bad b { color: #ef4444; } .rk-v.warn b { color: #f59e0b; } .rk-v.hot b { color: #f97316; }
.rk-item .wy-tags { grid-column: 2 / -1; } .rk-pb { grid-column: 2 / -1; height: 5px; border-radius: 3px; margin-top: 5px; background: color-mix(in srgb, var(--text) 8%, transparent); overflow: hidden; } .rk-pb i { display: block; height: 100%; border-radius: 3px; background: var(--rc); }
.rk-place li.top { border-width: 2px; border-color: color-mix(in srgb, var(--rc) 55%, var(--line)); background: color-mix(in srgb, var(--rc) 10%, var(--panel-2)); } .rk-place li.top .rk-n { font-size: 25px; } .rk-place li.top .rk-l > b { font-size: 17px; } .rk-place li.top .rk-v b { font-size: 20px; }
.rk-acts { display: grid; gap: 4px; flex: 0 0 auto; } .rk-acts button { font: inherit; font-size: 14px; line-height: 1; border: 1px solid var(--line); background: var(--bg); color: var(--muted); border-radius: 8px; padding: 5px 7px; cursor: pointer; }
.rk-acts button.on { border-color: #eab308; color: #eab308; background: color-mix(in srgb, #eab308 16%, transparent); }
.rk-search { display: grid; gap: 8px; }
.rk-sform { display: flex; gap: 6px; } .rk-sform input { flex: 1; min-width: 0; padding: 9px 12px; border-radius: 10px; border: 1px solid var(--line); background: var(--bg); color: var(--text); font: inherit; font-size: 14px; }
.rk-sform input:focus { outline: none; border-color: var(--rc, var(--accent)); } .rk-sform button { font: inherit; font-size: 14px; font-weight: 800; padding: 0 16px; border-radius: 10px; border: 0; background: var(--rc, var(--accent)); color: #fff; cursor: pointer; }
.rk-area { display: grid; gap: 8px; padding: 10px; border: 1px dashed var(--rc, var(--accent)); border-radius: 12px; background: color-mix(in srgb, var(--rc, var(--accent)) 6%, transparent); }
.rk-area-h { display: grid; gap: 2px; } .rk-area-h b { font-size: 15.5px; } .rk-area-h small { color: var(--muted); font-size: 12px; line-height: 1.5; }
.rk-found li { border-style: dashed; border-color: var(--rc, var(--accent)); background: color-mix(in srgb, var(--rc, var(--accent)) 8%, var(--panel-2)); }
.rk-found .rk-rank { font-size: 13.5px; color: var(--rc, var(--accent)); white-space: nowrap; } .rk-found .rk-item { grid-template-columns: 52px minmax(0, 1fr) auto; }
.rk-of { grid-column: 2 / -1; font-size: 12px; color: var(--muted); }
.rk-place li.rk-hit { outline: 3px solid var(--rc, var(--accent)); outline-offset: 1px; }
.rk-sgghead { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; justify-content: space-between; margin-bottom: 10px; }
.rk-go { font: inherit; font-size: 13px; font-weight: 800; padding: 6px 14px; border-radius: 999px; border: 0; background: #f59e0b; color: #1f1300; cursor: pointer; }
.rk-sgg .rk-item { grid-template-columns: 34px minmax(0, 1fr) minmax(60px, 26%) auto; padding: 8px 4px 8px 10px; } .rk-sgg li { border-radius: 10px; }
.rk-bar { height: 10px; border-radius: 5px; background: color-mix(in srgb, var(--text) 8%, transparent); overflow: hidden; }
.rk-bar i { display: block; height: 100%; border-radius: 5px; } .rk-bar i.pos { background: var(--up, #ef4444); } .rk-bar i.neg { background: var(--down, #3b82f6); }
.rk-sgg .rk-v { min-width: 62px; font-weight: 800; font-size: 16px; } .rk-v.pos { color: var(--up); } .rk-v.neg { color: var(--down); }
@media (max-width: 600px) { .rk { padding: 10px 10px 20px; } .rk-cats { grid-template-columns: repeat(3, 1fr); } .rk-item { grid-template-columns: 28px minmax(0, 1fr) auto; gap: 2px 7px; padding-left: 7px; } .rk-v b, .rk-place li.top .rk-v b { font-size: 15.5px; } .rk-place li.top .rk-l > b { font-size: 15.5px; } .rk-v small { font-size: 11px; } .rk-sgg .rk-item { grid-template-columns: 28px minmax(0, 1fr) 54px auto; } .wy-tag { white-space: normal; } }`;
  document.head.append(css);
})();
