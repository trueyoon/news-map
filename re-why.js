// 💡 비싼 이유로 볼 만한 점 (2026-12-17 사용자 "비싼 아파트·빌라·오피스텔은 왜 비싼지 작은 코멘트 — 예: 재개발 호재, 역에서 가까움")
// - re-impact.js 가 re-rank.js 앞에 불러옴. 순위 탭(비싼 순) 줄마다 꼬리표(WHY.rank), 단지 상세 화면에 한 칸(WHY 가 re:detail 로 붙임)
// - 자료로 확인되는 것만: 동네 시세(re_monthly_stats) · 준공(새 집/재건축 연한) · 세대수·최고층(re_buildings) · 부동산 소식 제목에 그 동 이름(re_news_days) · 집 크기·대지지분·직거래(최근 12개월 실거래)
//   미루어 본 것은 "추정" 이라고 적음. 아파트는 역까지 걷는 시간(re-station.js, 10분 안일 때). 학군·조망은 자료가 없어 말하지 않음
// ⚠️ 정규식에 (?<= (?<! 금지(옛 아이폰).
(() => {
  if (typeof db === "undefined" || typeof el !== "function" || typeof SGG === "undefined" || typeof KIND === "undefined") return;
  const PY = 3.305785, NOW = new Date().getFullYear();
  const med = xs => { if (!xs.length) return null; const s = [...xs].sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
  const keyOf = p => `${p.kind}|${p.sgg_cd}|${p.umd_nm}|${p.place_key}`;
  const kst = d => new Date(Date.now() + 9 * 3600e3 - d * 864e5).toISOString().slice(0, 10);
  const memo = new Map();
  const once = (k, f) => { const c = memo.get(k); if (c && Date.now() - c.at < 30 * 60e3) return c.p; const p = f(); memo.set(k, { at: Date.now(), p }); p.catch(() => memo.delete(k)); return p; };
  const read = async q => { const { data, error } = await q; if (error) throw error; return data || []; };

  /** 시·구마다 평당 중간값(신고 다 모인 3달, 거래 수 가중, 거래가 적은 곳은 순위에서 뺌 — 오피스텔 60·그 밖 30건) + 같은 시·도 안 순위 */
  const levels = kind => once(`lv|${kind}`, async () => {
    const d = new Date(Date.now() + 9 * 3600e3), m = i => new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - i, 1)).toISOString().slice(0, 10);
    const rows = await read(db.from("re_monthly_stats").select("sgg_cd,trades,median_price_m2").eq("kind", kind).gte("ym", m(4)).lte("ym", m(2)).limit(1000));
    const by = new Map();
    for (const r of rows) { if (!r.trades || !r.median_price_m2) continue; const a = by.get(r.sgg_cd) || { w: 0, s: 0 }; a.w += r.trades; a.s += r.trades * r.median_price_m2 * PY; by.set(r.sgg_cd, a); }
    const out = new Map();
    for (const pre of ["11", "41"]) {
      const xs = [...by].filter(([c, a]) => c.startsWith(pre) && a.w >= (kind === "offi" ? 60 : 30)).map(([c, a]) => ({ c, v: a.s / a.w })).sort((a, b) => b.v - a.v);
      xs.forEach((x, i) => out.set(x.c, { v: x.v, rank: i + 1, of: xs.length }));
    }
    return out;
  });
  /** 부동산 소식 장부(재건축·재개발, 교통) 제목 — 최근 60일 */
  const news = () => once("news", async () => {
    const rows = [];
    for (let off = 0; off < 3000; off += 1000) { const d = await read(db.from("re_news_days").select("day,region,theme,top").in("theme", ["redevelop", "transit"]).gte("day", kst(60)).order("day", { ascending: false }).order("region").order("theme").range(off, off + 999)); rows.push(...d); if (d.length < 1000) break; }
    return rows.flatMap(r => (r.top || []).map(x => ({ day: r.day, region: r.region, theme: r.theme, t: x.t || "", u: x.u, s: x.s })));
  });
  // 동 이름 줄기: 압구정동 → 압구정, 원효로1가 → 원효로. 한 글자이거나 구 이름과 같으면 안 씀(엉뚱한 기사에 걸림)
  const stem = (umd, sgg) => { const s = String(umd || "").split(" ").pop().replace(/\d+가$/, "").replace(/\d*동$/, "").replace(/[읍면리]$/, ""); const gu = (SGG[sgg]?.name || "").replace(/[시구군]/g, " ").split(/\s+/); return s.length >= 2 && !gu.includes(s) ? s : null; };
  const cityKey = c => (c.startsWith("41") ? `${c.slice(0, 4)}0` : c);
  const BADT = /무산|취소|반대|중단|좌초|보류|철회|급랭|지연|사고|화재|추락/;
  function newsOf(p, all) {
    const s = stem(p.umd_nm, p.sgg_cd);
    if (!s) return { redevelop: [], transit: [] };
    const seen = new Set(), hit = th => all.filter(x => x.theme === th && (x.region === p.sgg_cd || x.region === cityKey(p.sgg_cd)) && x.t.includes(s) && !BADT.test(x.t) && !seen.has(x.t) && seen.add(x.t)).slice(0, 3);
    return { redevelop: hit("redevelop"), transit: hit("transit").filter(x => !globalThis.REGOOD_CORE?.goodTitle || REGOOD_CORE.goodTitle(x.t)) };
  }
  /** 최근 12개월 거래에서 크기·대지지분·직거래 (순위 30곳을 한 번에) */
  async function tradeFacts(kind, rows) {
    const T = KIND[kind].table, kc = kind === "apt" ? "apt_seq" : "jibun", out = new Map(), want = new Set(rows.map(keyOf));
    const cols = `sgg_cd,umd_nm,${kc},excl_area,price,dealing,canceled${kind === "villa" ? ",land_area" : ""}`;
    for (let off = 0; off < 4000; off += 1000) {
      const d = await read(db.from(T).select(cols).in("sgg_cd", [...new Set(rows.map(r => r.sgg_cd))]).in(kc, [...new Set(rows.map(r => r.place_key))]).gte("deal_date", kst(365)).order("deal_date").order("trade_key").range(off, off + 999));
      for (const x of d) { const k = `${kind}|${x.sgg_cd}|${x.umd_nm}|${x[kc]}`; if (x.canceled || !want.has(k)) continue; (out.get(k) || out.set(k, []).get(k)).push(x); }
      if (d.length < 1000) break;
    }
    return out;
  }
  const buildings = (kind, rows) => read(db.from("re_buildings").select("sgg_cd,umd_nm,place_key,units,max_floor,match").eq("kind", kind).in("sgg_cd", [...new Set(rows.map(r => r.sgg_cd))]).in("place_key", [...new Set(rows.map(r => r.place_key))]).limit(1000)).then(d => new Map(d.map(b => [`${kind}|${b.sgg_cd}|${b.umd_nm}|${b.place_key}`, b])));

  const stations = async (kind, rows) => (kind === "apt" && globalThis.STATION ? STATION.of(rows.map(r => r.place_key)) : null);

  /** 이유 목록. [{ tag 짧은 꼬리표, text 설명, cls: ""|"guess"(추정)|"care"(조심해서 볼 점), links }] — 힘이 센 순서 */
  function reasons(p, { lv, bld, trades, nw, st }) {
    const out = [], add = (tag, text, cls = "", links = null) => out.push({ tag, text, cls, links });
    const L = lv?.get(p.sgg_cd), mine = p.pyeong_12m, times = L && mine ? mine / L.v : null, age = p.build_year ? NOW - p.build_year : null;
    const areas = (trades || []).map(t => Number(t.excl_area)).filter(a => a > 0), area = med(areas) ?? (Number(p.last_area) || null), n = p.trades_12m ?? areas.length;
    const sido = SGG[p.sgg_cd]?.sido || "", gu = SGG[p.sgg_cd]?.name || "", kn = KIND[p.kind].name, place = p.kind === "apt" ? "단지" : "건물";
    const N = newsOf(p, nw || []), s = stem(p.umd_nm, p.sgg_cd), small = p.kind !== "apt" && area && area < 30;
    if (N.redevelop.length && (p.kind === "villa" || (age ?? 0) >= 25)) add(`${s} 재건축·재개발 소식`, `최근 두 달 소식에 ${p.umd_nm} 재건축·재개발 기사가 있어요. 이 ${place}가 그 구역인지는 확인해야 해요.`, "", N.redevelop);
    else if (p.kind === "apt" && age >= 30) add(`재건축 연한 지남 (${age}년)`, `${p.build_year}년에 지어 ${age}년 됐어요. 재건축을 해 볼 수 있는 나이(30년)를 넘어서, 새 아파트가 될 기대가 값에 들어갔을 수 있어요.`, "guess");
    // 빌라: 같은 구 빌라보다 훨씬 비싼데 집이 작음 → 집보다 땅(입주권) 값으로 보임
    if (p.kind === "villa" && !N.redevelop.length && times >= 3 && area && area < 45) add("재개발 기대로 보임", `집은 작은데(전용 ${Math.round(area)}㎡) ${gu} 빌라 평당 중간값의 ${times.toFixed(1)}배예요. 이런 값은 재개발 뒤 새 아파트를 받을 권리를 기대한 경우가 많아요. 구역에 드는지는 구청에서 확인하세요.`, "guess");
    if (st?.walk && st.walk_max <= 10) add(`${STATION.nameOf(st) || "역"} ${st.walk}`, `${STATION.nameOf(st, true) || "지하철역"}까지 걸어서 ${st.walk} 거리예요(관리사무소가 적은 값). 역이 가까운 집은 보통 더 비싸게 팔려요.`);
    if (age != null && age <= 5) add(`새 ${kn} (${p.build_year}년)`, `${p.build_year}년에 지었어요. 같은 동네라도 새 집이 보통 더 비싸게 팔려요.`);
    else if (age != null && age <= 10 && p.kind === "apt") add(`10년 안 된 아파트`, `${p.build_year}년에 지어 비교적 새 아파트예요.`);
    if (L && L.rank <= (p.kind === "apt" ? 5 : 3)) add(`${gu} (${sido} ${L.rank}위)`, `${gu} 자체가 비싼 곳이에요. ${kn} 평당 중간값이 ${sido} ${L.of}곳 중 ${L.rank}위예요.`);
    if (bld?.units >= 1000 && p.kind === "apt" && bld.match !== "lot_shared") add(`${bld.units.toLocaleString()}세대 대단지`, `${bld.units.toLocaleString()}세대 큰 단지예요. 단지 안 시설이 많고 찾는 사람도 많은 편이에요.`);
    if (bld?.max_floor >= 35) add(`최고 ${bld.max_floor}층`, `최고 ${bld.max_floor}층 고층 건물이에요.`);
    if (N.transit.length) add(`${s} 교통 소식`, `최근 두 달 소식에 ${p.umd_nm} 쪽 교통 기사가 있어요.`, "", N.transit);
    if (p.kind === "apt" ? area >= 135 : p.kind === "offi" && area >= 85) add(`큰 집 위주 (${Math.round(area)}㎡)`, `팔린 집이 전용 ${Math.round(area)}㎡ 안팎의 큰 집이에요. 고급 ${kn}로 지은 곳일 수 있어요.`);
    if (small) add(`작은 집 (${Math.round(area)}㎡)`, `전용 ${Math.round(area)}㎡로 작아요. 작은 집은 평당 값이 높게 계산되니 실제 거래 가격을 같이 보세요.`, "care");
    const land = med((trades || []).filter(t => t.land_area > 0 && t.excl_area > 0).map(t => t.land_area / t.excl_area));
    if (p.kind === "villa" && land >= 0.75) add("땅 지분이 큼", `전용면적의 ${Math.round(land * 100)}%만큼 땅 지분이 있어요(서울·경기 빌라 보통 63%). 땅 값이 더 많이 들어간 값이에요.`);
    const direct = (trades || []).filter(t => t.dealing === "직거래").length;
    if (trades?.length >= 2 && direct / trades.length >= 0.5) add(`직거래 ${direct}건`, `거래 ${trades.length}건 중 ${direct}건이 중개사 없이 한 직거래예요. ${age != null && age <= 5 && direct >= 5 ? "새 건물이라 지은 회사가 직접 판 것일 수 있어요. 시장에서 다시 팔릴 때 값과 다를 수 있어요." : "아는 사이의 거래면 시세와 다를 수 있어요."}`, "care");
    if (n > 0 && n < 5) add(`거래 ${n}건뿐`, `최근 12개월 거래가 ${n}건뿐이라 한두 건에 값이 크게 흔들려요.`, "care");
    return { list: [...out.filter(x => x.cls !== "care"), ...out.filter(x => x.cls === "care")], times, L };
  }
  /** 순위 줄들(같은 종류) → Map(열쇠 → reasons 결과). 일부 자료를 못 읽어도 나머지로 */
  async function rank(rows) {
    if (!rows.length) return new Map();
    const kind = rows[0].kind, nil = () => null;
    const [lv, bld, tr, nw, st] = await Promise.all([levels(kind).catch(nil), buildings(kind, rows).catch(nil), tradeFacts(kind, rows).catch(nil), news().catch(nil), stations(kind, rows).catch(nil)]);
    return new Map(rows.map(p => [keyOf(p), reasons(p, { lv, bld: bld?.get(keyOf(p)), trades: tr?.get(keyOf(p)), nw, st: st?.get(p.place_key) })]));
  }
  /** 꼬리표 줄: 이유 4개 + 조심할 점 1개 */
  function tags(res, max = 4) {
    const d = el("span", "wy-tags"), good = res.list.filter(x => x.cls !== "care").slice(0, max), care = res.list.filter(x => x.cls === "care").slice(0, 1);
    for (const x of [...good, ...care]) { const t = el("span", `wy-tag ${x.cls}`, `${x.cls === "care" ? "⚠ " : ""}${x.tag}${x.cls === "guess" ? " · 추정" : ""}`); t.title = x.text; d.append(t); }
    return d;
  }

  // ── 단지 상세: 구 중간값보다 10% 넘게 비쌀 때만 한 칸 ──
  let seq = 0;
  document.addEventListener("re:detail", async e => {
    const { p, live, tiles } = e.detail || {}, body = tiles?.parentElement, my = ++seq;
    if (!p?.place_key || !body) return;
    try {
      const cut = kst(365), rec = (live || []).filter(t => t.deal_date >= cut && t.excl_area > 0), mine = med(rec.map(t => (t.price / t.excl_area) * PY));
      if (!mine) return;
      const q = { ...p, pyeong_12m: mine, trades_12m: rec.length }, nil = () => null;
      const lv = await levels(p.kind), L = lv.get(p.sgg_cd);
      if (!L || mine < L.v * 1.1 || my !== seq) return;
      const [bld, nw, st, tr] = await Promise.all([buildings(p.kind, [p]).catch(nil), news().catch(nil), stations(p.kind, [p]).catch(nil), p.kind === "villa" ? tradeFacts("villa", [p]).then(m => m.get(keyOf(p))).catch(nil) : null]);
      if (my !== seq || !body.isConnected) return;
      const R = reasons(q, { lv, bld: bld?.get(keyOf(p)), trades: tr || rec, nw, st: st?.get(p.place_key) });
      const box = el("section", "panel wy"), gap = Math.round((mine / L.v - 1) * 100);
      const h = el("div", "wy-h"); h.append("💡 비싼 이유로 볼 만한 점 ", el("small", null, `${SGG[p.sgg_cd]?.name || ""} ${KIND[p.kind].name} 평당 중간값보다 ${gap >= 100 ? `${(mine / L.v).toFixed(1)}배` : `${gap}% 비쌈`}`)); box.append(h);
      const ul = el("ul", "wy-list");
      for (const x of R.list) {
        const li = el("li", x.cls); li.append(el("b", null, `${x.cls === "care" ? "⚠ " : ""}${x.tag}`), x.cls === "guess" ? el("em", null, "추정") : "", el("span", null, x.text));
        for (const n of x.links || []) if (/^https?:\/\//.test(n.u || "")) { const a = el("a", null, `📰 ${n.t} (${n.s || ""} ${n.day.slice(5).replace("-", "/")})`); a.href = n.u; a.target = "_blank"; a.rel = "noopener noreferrer"; li.append(a); }
        ul.append(li);
      }
      if (R.list.length) box.append(ul); else box.append(el("p", "wy-note", "가진 자료로는 또렷한 이유를 찾지 못했어요."));
      box.append(el("p", "wy-note", `실거래·건축물대장·최근 두 달 소식으로 찾은 것이에요. ${p.kind === "apt" ? "" : "역까지 거리·"}학군·조망·집 상태는 자료가 없어 넣지 않았어요. 투자 권유가 아니에요.`));
      const rp = body.querySelector(".panel.rp"); if (rp) rp.before(box); else tiles.after(box);
    } catch (x) { console.warn("re-why", x); }
  });
  globalThis.WHY = { rank, tags, reasons, keyOf, stem };
  const css = document.createElement("style");
  css.textContent = `
.wy-tags { display: flex; flex-wrap: wrap; gap: 4px; margin-top: 4px; }
.wy-tag { font-size: 11.5px; font-weight: 700; line-height: 1.5; padding: 1px 8px; border-radius: 6px; white-space: nowrap; background: color-mix(in srgb, #facc15 20%, transparent); color: var(--wy-t); }
.wy-tag.guess { background: none; border: 1px dashed var(--wy-t); } .wy-tag.care { background: color-mix(in srgb, var(--muted) 18%, transparent); color: var(--muted); font-weight: 600; }
:root { --wy-t: #fde047; } html[data-theme="light"] { --wy-t: #854d0e; }
.panel.wy { border-left: 4px solid #facc15; display: grid; grid-template-columns: minmax(0, 1fr); gap: 8px; }
.wy-h { font-size: 15.5px; font-weight: 800; } .wy-h small { font-size: 12.5px; font-weight: 600; color: var(--wy-t); }
.wy-list { list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; } .wy-list li { font-size: 13.5px; line-height: 1.55; } .wy-list b { color: var(--wy-t); margin-right: 6px; } .wy-list li.care b { color: #f59e0b; }
.wy-list em { font-style: normal; font-size: 11px; border: 1px dashed var(--muted); color: var(--muted); border-radius: 5px; padding: 0 5px; margin-right: 6px; } .wy-list a { display: block; font-size: 12.5px; color: var(--muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.wy-note { font-size: 12px; color: var(--muted); margin: 0; line-height: 1.5; }`;
  document.head.append(css);
})();
