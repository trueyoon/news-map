// 📍 [호재뉴스] 탭 안의 "내 지역 호재"·"지역 설정" (2026-12-21 사용자 "내가 지정한 지역의 호재를 알 수 있게 지역 설정 탭을 구 단위로, 그 정보가 호재칸에 나오게")
// - re-impact.js 가 re-good-area-core.js 다음, re-good.js 앞에 불러옴. re-good.js 가 탭(전체 호재 | 내 지역 호재)을 그리고 이 파일의 mine() 을 부름
// - 지역 고르기는 같은 화면 위쪽에서(같은 날 사용자 "빼려고 지역 설정으로 가는 게 불편 — 하나로"): 이름 = 그 지역만 보기, ✕ = 빼기, [＋ 지역 고르기] = 고르는 칸 펼치기
// - 서울 25구 · 경기 47 시·군·구에서 최대 5곳. 기억은 이 브라우저만(reGoodAreas — 휴대폰·PC 따로)
// - 자료: 뉴스 표(고른 곳만, 호재 낱말이 든 한국 기사 — 시청 보도자료 90일·통신사 14일) + re_news_days(하루 정리분, 안 지움). 10분 기억. Claude 안 부름
// - 구가 있는 시는 "이 구" 소식을 먼저, "○○시 전체" 소식은 꼬리표를 붙여 뒤에. 고른 기간에 없으면 90일로 넓혀 보여 주고, 그래도 없으면 없다고 말하고 같은 권역 소식을 참고로
(() => {
  if (typeof db === "undefined" || typeof el !== "function" || typeof SGG === "undefined" || !globalThis.REGOOD_AREA || !globalThis.REGOOD_CORE) return;
  const A = globalThis.REGOOD_AREA, C = globalThis.REGOOD_CORE, DAY = C.DAY, MAX = 5, KEEP_MS = 10 * 60e3, FAR = 90;
  const store = {
    get(k, d) { try { const v = JSON.parse(localStorage.getItem(k) || "null"); return v == null ? d : v; } catch { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* 기억 없음 */ } },
  };
  let picked = store.get("reGoodAreas", []); picked = (Array.isArray(picked) ? picked : []).filter(c => SGG[c]).slice(0, MAX);
  const PERIODS = [[7, "최근 7일"], [30, "최근 30일"], [FAR, "최근 90일"]];
  let days = store.get("reGoodAreaDays", 30); if (!PERIODS.some(p => p[0] === days)) days = 30;
  let sido = "서울", only = null, msg = "";
  const full = c => `${SGG[c].sido === "서울" ? "서울 " : ""}${SGG[c].name}`;
  const short = c => SGG[c].name.split(" ").pop();
  const cityName = c => SGG[c].name.split(" ")[0];
  const md = s => String(s || "").slice(5, 10).replace("-", "/");
  const button = (cls, text, on) => { const b = el("button", cls, text); b.type = "button"; if (on) b.addEventListener("click", on); return b; };
  const save = list => { picked = list; only = null; store.set("reGoodAreas", picked); };

  // ── 지역 고르기(내 지역 호재 화면 위쪽) ──
  let pickOpen = false;
  function change(c) {
    msg = "";
    if (picked.includes(c)) { const keep = only; save(picked.filter(x => x !== c)); if (keep !== c) only = keep; }
    else if (picked.length >= MAX) msg = `한 번에 ${MAX}곳까지 고를 수 있어요. 하나를 빼고 다시 골라 주세요.`;
    else save([...picked, c]);
  }
  function picker(redraw) {
    const wrap = el("div", "ga-pick"), sel = el("div", "ga-sel");
    const act = (c, key) => { change(c); redraw(); document.querySelector(key)?.focus({ preventScroll: true }); };   // 다시 그려도 누르던 자리 유지(키보드)
    sel.append(el("b", null, `내 지역 ${picked.length}/${MAX}`));
    if (picked.length > 1) sel.append(button(`ga-name all${only ? "" : " on"}`, "모두 보기", () => { only = null; redraw(); }));
    for (const c of picked) {
      const chip = el("span", `ga-chip${only === c ? " on" : ""}`), n = button("ga-name", full(c), () => { only = only === c || picked.length < 2 ? null : c; redraw(); }), x = button("ga-x", "✕", () => act(c, ".ga-add"));
      n.title = "누르면 이 지역만 봐요"; n.setAttribute("aria-pressed", String(only === c)); x.title = `${full(c)} 빼기`; x.setAttribute("aria-label", `${full(c)} 빼기`);
      chip.append(n, x); sel.append(chip);
    }
    const open = pickOpen || !picked.length;
    if (picked.length) { const b = button("ga-add", open ? "✓ 다 골랐어요" : "＋ 지역 고르기", () => { pickOpen = !open; msg = ""; redraw(); }); b.setAttribute("aria-expanded", String(open)); sel.append(b); }
    else sel.append(el("span", "ga-none", "아래에서 보고 싶은 구·시를 눌러 주세요"));
    wrap.append(sel);
    if (msg) wrap.append(el("p", "ga-msg", msg));
    if (open) wrap.append(choices(c => { pickOpen = true; act(c, `.ga-btns [data-code="${c}"]`); }, redraw));
    return wrap;
  }
  function choices(toggle, redraw) {
    const box = el("div", "ga-set");
    box.append(el("p", "ga-lead", `누르면 바로 더해지고, 다시 누르면 빠져요. 최대 ${MAX}곳까지 고를 수 있고 이 기기에 기억돼요.`));
    const seg = el("div", "ga-seg");
    for (const s of ["서울", "경기"]) { const b = button(s === sido ? "on" : null, s === "서울" ? "서울 25개 구" : "경기 시·군·구", () => { sido = s; redraw(); }); b.setAttribute("aria-pressed", String(s === sido)); seg.append(b); }
    box.append(seg);
    const grid = (codes, label) => {
      const g = el("div", "ga-btns");
      for (const c of codes) { const on = picked.includes(c), b = button(on ? "on" : null, `${on ? "✓ " : ""}${label(c)}`, () => toggle(c)); b.setAttribute("aria-pressed", String(on)); b.dataset.code = c; g.append(b); }
      return g;
    };
    const list = Object.keys(SGG).filter(c => SGG[c].sido === sido);
    if (sido === "서울") box.append(grid(list, short));
    else {
      const multi = new Map(), one = [];
      for (const c of list) { if (SGG[c].name.includes(" ")) (multi.get(cityName(c)) || multi.set(cityName(c), []).get(cityName(c))).push(c); else one.push(c); }
      for (const [city, cs] of multi) { const r = el("div", "ga-city"); r.append(el("b", null, city), grid(cs, short)); box.append(r); }
      const r = el("div", "ga-city"); r.append(el("b", null, "구가 없는 시·군"), grid(one, c => SGG[c].name)); box.append(r);
    }
    return box;
  }

  // ── 자료 ──
  const cache = new Map();                                                                  // 도시 열쇠 → { at, p }
  let index = null, indexN = -1;
  function idx() {                                                                          // 동 이름표는 지도 자료(dongs)가 온 뒤 다시 만듦
    const d = typeof dongs !== "undefined" && Array.isArray(dongs) ? dongs : [];
    if (!index || indexN !== d.length) { index = A.buildIndex(SGG, d); indexN = d.length; }
    return index;
  }
  const cityOf = c => (SGG[c].sido === "서울" ? "11000" : A.cityKey(c));
  function rowsOf(code) {
    const key = cityOf(code), old = cache.get(key);
    if (old && Date.now() - old.at < KEEP_MS) return old.p;
    const p = fetchRows(code, key); cache.set(key, { at: Date.now(), p });
    p.catch(() => cache.delete(key));
    return p;
  }
  async function fetchRows(code, key) {
    const seoul = key === "11000", nm = cityName(code).replace(/[시군]$/, "");
    const places = seoul ? "location_name.like.서울*" : key === "41610" ? "location_name.like.경기광주*,title.like.*경기*광주*" : `location_name.like.${nm}*,title.like.*${nm}*`;
    const terms = A.TERMS.map(t => `title.ilike.*${t}*`).join(",");
    const since = new Date(Date.now() - (seoul ? 15 : FAR) * DAY).toISOString();           // 서울 구청 보도자료는 안 모음 → 통신사 기사(14일)만, 그 전은 하루 정리분으로
    const page = off => db.from("news").select("title,url,source_name,source_type,location_name,country,published_at").eq("country", "South Korea").gte("published_at", since)
      .or(`and(or(${places}),or(${terms}))`).order("published_at", { ascending: false }).range(off, off + 999).then(r => { if (r.error) throw r.error; return r.data || []; });
    const rows = [];
    for (let off = 0; off < 3000; off += 1000) { const d = await page(off); rows.push(...d); if (d.length < 1000) break; }
    const keys = seoul ? Object.keys(SGG).filter(c => c.startsWith("11")) : [key, ...Object.keys(SGG).filter(c => A.cityKey(c) === key)];
    const nd = await db.from("re_news_days").select("day,region,theme,top").in("region", [...new Set(keys)]).in("theme", [...Object.keys(C.THEME), "risk"]).gte("day", C.kstDay(Date.now() - FAR * DAY)).order("day", { ascending: false }).limit(1000);
    return [...rows, ...A.fromDays(nd.error ? [] : nd.data || [])];
  }

  // ── 📍 내 지역 호재 ──
  /** D = re-good.js load() 결과(값·AI 예측·전체 호재 — 아직이면 null), H = { yoyOf, fcOf, goFind, goMap, nameOfKey } */
  function mine({ D, H, redraw }) {
    const box = el("div", "ga-mine");
    box.append(picker(redraw));
    if (!picked.length) return box;
    const bar = el("div", "ga-bar");
    const per = el("div", "gn-chips"); per.append(el("span", "gn-per-lab", "📅 이 기간에 나온 소식:"));
    for (const [d, lab] of PERIODS) per.append(button(d === days ? "on" : null, lab, () => { days = d; store.set("reGoodAreaDays", d); redraw(); }));
    bar.append(per); box.append(bar);
    for (const c of picked) if (!only || only === c) box.append(section(c, D, H, redraw));
    box.append(el("p", "gn-note", "호재 = 제목에 그 구·동·역 이름이 나온 교통·개발·재건축·공급·생활 편의 소식 중 착공·개통·지정·통과·조성 같은 말이 있는 것. '시 전체' 꼬리표는 구를 콕 집지 않은 시 소식이라 이 구와 관계가 적을 수 있어요. 제목만 보고 고르기 때문에 빠지거나 잘못 들어갈 수 있어요."),
      el("p", "gn-note", "시청 보도자료는 90일, 통신사 기사는 최근 14일치를 바로 읽고, 그보다 오래된 것은 매일 정리해 둔 기록(2026년 11월 9일부터)에서 가져와요. 서울은 구청 보도자료를 모으지 않아서 경기보다 소식이 적어요."),
      el("p", "gn-warn", "⚠ 호재 소식이 있다고 집값이 오른다는 보장은 아니에요. 이미 값에 반영됐거나 계획이 바뀔 수 있어요. 투자 권유가 아니에요."));
    return box;
  }
  function section(code, D, H, redraw) {
    const s = el("section", "ga-area"); s.dataset.code = code;
    const head = el("div", "ga-head"); head.append(el("h3", null, `📍 ${full(code)}`));
    const acts = el("div", "gn-acts");
    acts.append(button(null, "🔎 시세·통계 보기", () => H.goFind(code)), button(null, "🗺 지도", () => H.goMap([code])), button("ga-out", "✕ 빼기", () => { change(code); redraw(); }));
    head.append(acts); s.append(head);
    const st = el("div", "ga-stats");
    if (D) {
      const y = H.yoyOf(D, [code]), f = H.fcOf(D, code);
      if (y) st.append(el("span", y.v > 0 ? "up" : y.v < 0 ? "down" : null, `1년 아파트값 ${y.v > 0 ? "+" : y.v < 0 ? "−" : ""}${Math.abs(y.v).toFixed(1)}%`));
      if (f) { const up = f.call === "up" ? f.prob : 100 - f.prob; st.append(el("span", null, `앞으로 3개월 상승 확률 ${up}% (${f.zone} 전체, AI 예측)`)); }
    }
    s.append(st);
    const inds = C.CLUSTERS.flatMap(cl => cl.places.filter(p => p.codes.includes(code)).map(p => `${cl.icon} ${cl.label}: ${p.why}`));
    if (inds.length) s.append(el("p", "ga-ind", `이 지역의 산업 단지·기업 — ${inds.join(" · ")}`));
    const body = el("div", "ga-body"); body.append(el("p", "gn-note", "호재 소식을 찾는 중…")); s.append(body);
    rowsOf(code).then(rows => fill(body, code, rows, D, H), e => body.replaceChildren(el("p", "gn-note", `불러오지 못했어요: ${e.message || e}`)));
    return s;
  }
  function fill(body, code, rows, D, H) {
    const find = n => A.areaNews(rows, code, { idx: idx(), R: globalThis.RESIG, G: C, since: new Date(Date.parse(`${C.kstDay(Date.now() - (n - 1) * DAY)}T00:00:00+09:00`)).toISOString() });
    let r = find(days), wide = false;
    if (!r.good.length && days < FAR) { const w = find(FAR); if (w.good.length) { r = { good: w.good, care: w.care }; wide = true; } }
    const gu = r.good.filter(x => x.level === "gu").length, ct = r.good.length - gu, multi = SGG[code].name.includes(" ");
    const out = [];
    if (r.good.length) {
      out.push(el("p", wide ? "ga-sum wide" : "ga-sum", `${wide ? `최근 ${days}일에는 없어서 최근 ${FAR}일로 넓혀 봤어요 — ` : `최근 ${days}일 `}호재 소식 ${r.good.length}건${multi ? ` (${short(code)} ${gu} · ${cityName(code)} 전체 ${ct})` : ""}`));
      const g = el("div", "gn-grid");
      // 이 구 이야기가 있는 주제 먼저, 같으면 소식 많은 순
      const by = A.ORDER.map(k => ({ k, items: r.good.filter(x => x.theme === k).sort((a, b) => (a.level === b.level ? 0 : a.level === "gu" ? -1 : 1)) })).filter(x => x.items.length)
        .sort((a, b) => b.items.filter(i => i.level === "gu").length - a.items.filter(i => i.level === "gu").length || b.items.length - a.items.length);
      for (const { k, items } of by) g.append(themeCard(code, k, items, multi));
      out.push(g);
    } else {
      out.push(el("p", "ga-sum none", `최근 ${FAR}일 동안 모은 뉴스에서 ${short(code)} 호재 소식을 찾지 못했어요. 호재가 없다는 뜻이 아니라, 우리가 모으는 뉴스 제목에 안 나왔다는 뜻이에요.`));
      const z = globalThis.RESIG?.zoneOf?.(code);
      if (z && D) {
        const keys = new Set(globalThis.RESIG.zoneKeys(z));
        const near = C.regions(D.nd, { days: 30 }).filter(x => keys.has(x.key) && x.key !== code).sort((a, b) => b.score - a.score).slice(0, 4);
        if (near.length) out.push(el("p", "ga-near", `참고 — 같은 ${z.name}의 최근 30일 호재`), list(near.map(x => ({ ...x.items[0], tag: H.nameOfKey(x.key) }))));
      }
    }
    if (r.care.length) {
      const c = el("div", "ga-care"); c.append(el("b", null, `⚠ 함께 볼 조심할 소식 ${r.care.length}건`), more(r.care, 3, multi)); out.push(c);
    }
    body.replaceChildren(...out);
  }
  function themeCard(code, k, items, multi) {
    const c = el("article", "gn-card ga-card"), h = el("div", "gn-chead"), tags = el("span", "gn-tags"), today = C.kstDay(), yday = C.kstDay(Date.now() - DAY);
    const newest = items.reduce((m, x) => (x.day > m ? x.day : m), "");
    if (newest >= yday) tags.append(el("span", "gn-new", newest >= today ? "🆕 오늘" : "🆕 어제"));
    h.append(el("span", "gn-icon", A.ICON[k]), tags);
    c.append(h, el("h3", "gn-title", `${items.some(i => i.level === "gu") ? short(code) : cityName(code)} ${A.THEME[k]} 호재 ${items.length}건`), more(items, 3, multi));
    return c;
  }
  function list(items, multi) {
    const ul = el("ul", "gn-list");
    for (const t of items) {
      const li = el("li"), a = el("a", null, t.t); a.href = t.u; a.target = "_blank"; a.rel = "noopener noreferrer";
      li.append(el("small", null, `${md(t.day)}${t.tag ? ` · ${t.tag}` : ""}`));
      if (multi && t.level === "city") li.append(el("small", "ga-lv", "시 전체"));
      li.append(a, el("small", "gn-src", ` ${t.s}${t.more ? ` 외 ${t.more}건` : ""}`)); ul.append(li);
    }
    return ul;
  }
  function more(items, n, multi) {
    const w = el("div", "ga-more"); w.append(list(items.slice(0, n), multi));
    if (items.length > n) { const b = button("ga-morebtn", `${items.length - n}건 더 보기`, () => { w.replaceChildren(list(items, multi)); }); w.append(b); }
    return w;
  }

  globalThis.REGOOD_AREA_UI = { mine, openPicker: () => { pickOpen = true; }, picked: () => picked.slice(), full, short, set: l => save(l.filter(c => SGG[c]).slice(0, MAX)) };

  const css = document.createElement("style");
  css.textContent = `
.gn-nav { display: grid; grid-template-columns: repeat(2, 1fr); gap: 4px; padding: 4px; border-radius: 12px; border: 1px solid var(--line); }
.gn-nav button { font: inherit; font-size: 14px; font-weight: 700; padding: 8px 6px; border: 0; border-radius: 9px; background: transparent; color: var(--muted); cursor: pointer; }
.gn-nav button.on { background: var(--gn-acc); color: #111; }
.gn-mybar { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; font-size: 13px; padding: 8px 12px; border-radius: 10px; border: 1px solid color-mix(in srgb, var(--gn-acc) 55%, transparent); background: color-mix(in srgb, var(--gn-acc) 8%, transparent); }
.ga-set, .ga-mine, .ga-pick { display: grid; gap: 12px; align-content: start; }
.ga-lead { margin: 0; font-size: 14px; line-height: 1.6; } .ga-msg { margin: 0; font-size: 13.5px; font-weight: 700; color: var(--gn-amber); }
.ga-sel { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; padding: 10px 12px; border-radius: 12px; border: 1px solid var(--line); background: var(--gn-card); color: var(--gn-ink); } .ga-sel > b { font-size: 14px; } .ga-none { color: var(--gn-sub); font-size: 13px; }
.ga-set { padding: 12px; border-radius: 12px; border: 1px dashed var(--gn-acc); }
.ga-name, .ga-x, .ga-add { font: inherit; font-size: 14px; font-weight: 700; border: 0; background: transparent; color: var(--text); cursor: pointer; padding: 7px 6px 7px 13px; }
.ga-chip { display: inline-flex; border-radius: 999px; border: 1px solid var(--gn-acc); background: color-mix(in srgb, var(--gn-acc) 14%, transparent); overflow: hidden; } .ga-chip.on { background: var(--gn-acc); } .ga-chip.on button { color: #111; }
.ga-x { padding: 7px 13px 7px 7px; opacity: .75; } .ga-x:hover { opacity: 1; background: color-mix(in srgb, #ef4444 35%, transparent); }
.ga-name.all { padding: 7px 13px; border-radius: 999px; border: 1px solid var(--line); } .ga-name.all.on { background: var(--gn-acc); color: #111; border-color: var(--gn-acc); }
.ga-add { padding: 7px 15px; border-radius: 999px; background: var(--gn-acc); color: #111; }
.gn-mybar button { font: inherit; font-size: 13px; font-weight: 700; padding: 5px 12px; border-radius: 999px; border: 1px solid var(--gn-acc); background: color-mix(in srgb, var(--gn-acc) 18%, transparent); color: var(--text); cursor: pointer; }
.ga-seg { display: flex; gap: 6px; } .ga-seg button { font: inherit; font-size: 14px; font-weight: 700; padding: 7px 16px; border-radius: 10px; border: 1px solid var(--line); background: transparent; color: var(--muted); cursor: pointer; } .ga-seg button.on { color: var(--text); border-color: var(--gn-acc); background: color-mix(in srgb, var(--gn-acc) 18%, transparent); }
.ga-btns { display: grid; grid-template-columns: repeat(auto-fill, minmax(92px, 1fr)); gap: 6px; }
.ga-btns button { font: inherit; font-size: 14px; padding: 9px 4px; border-radius: 10px; border: 1px solid var(--line); background: var(--gn-card); color: var(--gn-ink); cursor: pointer; } .ga-btns button:hover { border-color: var(--gn-acc); } .ga-btns button.on { background: var(--gn-acc); border-color: var(--gn-acc); color: #111; font-weight: 800; }
.ga-city { display: grid; gap: 5px; } .ga-city > b { font-size: 13px; color: var(--muted); }
.ga-bar { display: flex; flex-wrap: wrap; gap: 8px 16px; justify-content: space-between; }
.ga-area { display: grid; gap: 8px; padding: 14px; border-radius: 14px; border: 1px solid var(--line); }
.ga-head { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 8px; } .ga-head h3 { margin: 0; font-size: 19px; }
.ga-stats { display: flex; flex-wrap: wrap; gap: 4px 14px; font-size: 13px; font-weight: 700; } .ga-stats:empty { display: none; } .ga-stats .up { color: var(--up, #ef4444); } .ga-stats .down { color: var(--down, #3b82f6); }
.ga-ind { margin: 0; font-size: 12.5px; color: var(--muted); line-height: 1.55; }
.ga-body { display: grid; gap: 10px; } .ga-sum { margin: 0; font-size: 14px; font-weight: 700; } .ga-sum.wide { color: var(--gn-amber); } .ga-sum.none { font-weight: 400; line-height: 1.6; } .ga-near { margin: 0; font-size: 13px; font-weight: 700; }
.ga-card .gn-list li, .ga-care .gn-list li { line-height: 1.5; } .ga-card .gn-list small { color: var(--gn-sub); } .ga-card .gn-list a { color: var(--gn-ink); font-weight: 600; }
.ga-lv { border: 1px solid currentColor; border-radius: 999px; padding: 0 6px; font-size: 10.5px; }
.ga-more { display: grid; gap: 8px; } .ga-morebtn { font: inherit; font-size: 12.5px; font-weight: 700; justify-self: start; padding: 4px 12px; border-radius: 999px; border: 1px solid var(--gn-line, var(--line)); background: transparent; color: inherit; cursor: pointer; }
.ga-care { display: grid; gap: 6px; padding: 10px 12px; border-radius: 12px; border: 1px solid color-mix(in srgb, #f59e0b 50%, transparent); font-size: 13.5px; } .ga-care > b { color: var(--gn-amber); }
@media (max-width: 600px) { .gn-nav button { font-size: 13px; padding: 9px 2px; } .ga-btns { grid-template-columns: repeat(3, 1fr); } .ga-area { padding: 12px 10px; } }`;
  document.head.append(css);
})();
