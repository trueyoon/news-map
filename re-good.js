// 📣 [호재뉴스] 탭 (사용자 2026-11-27 "부동산 소식을 세계 뉴스와 우리나라 소식을 토대로 정리해서, 앞으로 개발이나 집값이 오를 지역의 호재인 곳들을 카드 뉴스처럼")
// - re-impact.js 가 re-rank.js 다음에 re-good-core.js → re-good.js 순서로 불러옴(real-estate.html 수정 없음). 탭 버튼·칸을 이 파일이 만들고 showTab 을 감쌈(기억 reGoodTab·reGoodDays)
// - 카드 뉴스 모양(초록 모눈 바탕 + 흰 카드 + 왼쪽 노란 띠 + 번호 별 배지 + 노란 화살표 단추), 맨 앞은 표지 카드
// - 고르는 규칙은 re-good-core.js(REGOOD_CORE — 서버 supabase/functions/re-good 과 글자까지 같은 파일):
//   ① 우리 지역 호재 8곳(re_news_days 교통·개발·재건축·공급, 좋은 쪽 움직임 낱말이 있고 사고·지연·급랭 같은 말이 없는 제목만)
//   ② 세계가 주목(etf_theme_days 산업 기사 수 → 그 산업 단지가 있는 곳 CLUSTERS: 반도체·AI·IT·바이오·자동차·게임·콘텐츠·금융·방산)
//   ③ 나라·서울·경기 전체 호재
// - 카드 글: 매일 06:50 KST 서버(re-good 함수)가 Claude 로 다듬어 re_good_notes 에(제목·두 문장 요약·확인할 점, 재료에 없는 숫자·"오른다" 같은 말은 검사에서 버림).
//   그 글이 없는 카드(또는 표가 없을 때)는 규칙 글(대표 제목·건수)
// - 카드의 → 를 누르면 자세히(모든 호재 제목·숫자·[🔎 통계·영향][🗺 지도]). 투자 권유 아님 — "호재 소식이 몰린 곳"이지 오른다는 보장이 아님
(() => {
  if (typeof db === "undefined" || typeof el !== "function" || typeof SGG === "undefined" || typeof showTab !== "function" || !globalThis.REGOOD_CORE) return;
  const C = globalThis.REGOOD_CORE, DAY = C.DAY, THEME = C.THEME, ICON = C.ICON;
  const store = {
    get(k, d) { try { const v = JSON.parse(localStorage.getItem(k) || "null"); return v == null ? d : v; } catch { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* 기억 없음 */ } },
  };
  const kstDay = C.kstDay;
  const md = s => String(s || "").slice(5, 10).replace("-", "/");
  const pc = v => (v == null || !Number.isFinite(v) ? "–" : `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v).toFixed(1)}%`);
  const ALL = Object.keys(SGG);
  const codesOfKey = k => C.codesOfKey(k, ALL);
  const nameOfKey = k => {
    if (SGG[k]) return `${SGG[k].sido === "서울" ? "서울 " : ""}${SGG[k].name}`;
    if (k === "11000") return "서울 전체"; if (k === "41000") return "경기 전체"; if (k === "00000") return "전국"; if (k === "90000") return "지방";
    const c = codesOfKey(k)[0];
    return c ? SGG[c].name.split(" ")[0] : k;
  };
  // 기간(2026-12-03 사용자 "1주일이 너무 길고 업데이트가 안 된 것 같아"): [오늘 | 3일 | 7일 | 30일], 처음엔 3일(기억 이름 reGoodDays2 — 예전 30일 기억은 안 이어 씀)
  // 이름(2026-12-06 사용자 "3일·7일이 앞으로의 결과를 말하는 건가?"): 지난 소식을 보는 기간이라는 게 드러나게 "최근 N일"
  const PERIODS = [[1, "오늘"], [3, "최근 3일"], [7, "최근 7일"], [30, "최근 30일"]];
  let days = store.get("reGoodDays2", 3); if (!PERIODS.some(p => p[0] === days)) days = 3;
  const LIVE_MS = 10 * 60e3;                               // 오늘 소식은 10분마다 다시(탭이 열려 있을 때만)

  // ── 탭·칸 ──
  const tabs = document.querySelector(".side-tabs");
  const anchor = document.getElementById("pane-rank") || document.getElementById("pane-homecmp") || document.getElementById("pane-stats");
  if (!tabs || !anchor) return;
  const btn = el("button", null, "호재뉴스"); btn.type = "button"; btn.setAttribute("role", "tab"); btn.dataset.tab = "good";
  tabs.append(btn);
  const pane = el("section", "pane gn"); pane.id = "pane-good"; pane.setAttribute("role", "tabpanel"); pane.hidden = true;
  anchor.after(pane);
  let active = false;
  // 안쪽 탭(2026-12-21 사용자 "내가 지정한 지역의 호재를 구 단위로"): 전체 호재(예전 그대로) | 내 지역 호재(re-good-area.js). 지역 고르기는 내 지역 호재 화면 안에서(같은 날 사용자 "두 개의 기능을 하나로 합쳐 줘") — "set" 은 고르는 칸을 펼쳐서 엶
  const VIEWS = [["all", "📣 전체 호재"], ["mine", "📍 내 지역 호재"]];
  const AREA = globalThis.REGOOD_AREA_UI || null;
  let view = AREA ? store.get("reGoodView", "all") : "all"; if (view === "set") view = "mine"; if (!VIEWS.some(v => v[0] === view)) view = "all";
  function setView(v) { if (AREA && v === "set") { AREA.openPicker(); v = "mine"; } if (!AREA || !VIEWS.some(x => x[0] === v)) return; view = v; store.set("reGoodView", v); pane.scrollTop = 0; render(); }
  function nav() {
    const n = el("div", "gn-nav"); n.setAttribute("role", "group");
    for (const [v, lab] of VIEWS) { const k = v === "mine" ? AREA.picked().length : 0, b = el("button", v === view ? "on" : null, k ? `${lab} ${k}` : lab); b.type = "button"; b.dataset.gn = v; b.setAttribute("aria-pressed", String(v === view)); b.addEventListener("click", () => setView(v)); n.append(b); }
    return n;
  }
  const prevShow = showTab;
  // eslint-disable-next-line no-global-assign
  showTab = function (name, ...rest) {
    if (name === "good") {
      const r = prevShow.call(this, name, ...rest);
      active = true; pane.hidden = false;
      for (const b of document.querySelectorAll(".side-tabs button")) b.setAttribute("aria-selected", String(b.dataset.tab === "good"));
      store.set("reGoodTab", 1);
      render();
      return r;
    }
    if (name !== "detail" || active) { active = false; pane.hidden = true; }
    if (name !== "detail") { try { localStorage.removeItem("reGoodTab"); } catch { /* 기억 없음 */ } }
    return prevShow.call(this, name, ...rest);
  };
  btn.addEventListener("click", () => showTab("good"));

  // ── 자료 ──
  let cache = null, cacheAt = 0;
  async function load() {
    if (cache && Date.now() - cacheAt < LIVE_MS) return cache;
    const from = kstDay(Date.now() - 31 * DAY);
    const nd = [];
    for (let off = 0; off < 6000; off += 1000) {
      const r = await db.from("re_news_days").select("day,region,theme,n,top").gte("day", from).in("theme", Object.keys(THEME)).order("day", { ascending: false }).range(off, off + 999);
      if (r.error) throw r.error;
      nd.push(...(r.data || []));
      if (!r.data || r.data.length < 1000) break;
    }
    const [et, note, price, imp] = await Promise.all([
      db.from("etf_theme_days").select("day,theme,n").in("theme", C.themeIds()).gte("day", kstDay(Date.now() - 36 * DAY)).then(r => r.data || [], () => []),
      db.from("re_good_notes").select("day,note,input,model,cost_usd").order("day", { ascending: false }).limit(1).then(r => (r.error ? null : r.data?.[0] || null), () => null),
      globalThis.RECOLOR?.values ? RECOLOR.values("price", "apt", { budget: 0 }).catch(() => null) : null,
      globalThis.REIMPTAB?.load ? REIMPTAB.load().catch(() => null) : null,
    ]);
    // 오늘 소식 바로(2026-12-03): re_news_days 는 다음 날 새벽 3시쯤 어제치를 셈 → 그 뒤 소식은 news 표(1분마다 수집)에서 호재 낱말이 든 한국 기사만 읽어 같은 규칙으로
    const lastDay = nd.reduce((m, r) => (r.day > m ? r.day : m), from);
    let live = [], liveN = 0;
    if (globalThis.RESIG?.signalOf) {
      try {
        const terms = C.PREFILTER.map(t => `title.ilike.*${t.replace(/ /g, "*")}*`).join(",");
        const rows = [];
        for (let off = 0; off < 4000; off += 1000) {
          const r = await db.from("news").select("title,url,source_name,source_type,location_name,country,published_at").gte("published_at", C.liveFrom(lastDay))
            .or(`and(or(country.eq."South Korea",country.is.null),or(${terms}))`).order("published_at", { ascending: true }).range(off, off + 999);
          if (r.error) throw r.error;
          rows.push(...(r.data || []));
          if (!r.data || r.data.length < 1000) break;
        }
        liveN = rows.length;
        live = C.aggregateLive(rows, RESIG.signalOf);
      } catch (e) { console.warn("re-good live", e); }
    }
    cache = { nd: [...nd, ...live], et, note, price: price?.map || new Map(), fc: imp?.ai?.fc || {}, fcDay: imp?.ai?.note?.day || null, lastDay, liveN, at: Date.now() };
    cacheAt = Date.now();
    return cache;
  }
  /** 시·구 코드들의 1년 아파트값 변화(거래 수 가중) */
  function yoyOf(D, codes) {
    let s = 0, n = 0;
    for (const c of codes) { const v = D.price.get(c); if (v && Number.isFinite(v.v) && v.n) { s += v.v * v.n; n += v.n; } }
    return n ? { v: s / n, n } : null;
  }
  function fcOf(D, key) {
    const z = globalThis.RESIG?.zoneOf?.(key) || globalThis.RESIG?.zoneOf?.(codesOfKey(key)[0]);
    const f = z && D.fc[z.id];
    return f ? { zone: z.name, call: f.call, prob: f.prob } : null;
  }
  /** 그 곳(코드들)의 지역 호재 묶음 — 시 열쇠(41460 용인시)도 포함 */
  const localOf = (groups, codes) => groups.filter(g => codes.some(c => g.key === c || g.key === `${c.slice(0, 4)}0`));

  // ── 그리기 ──
  // 카드 모양(2026-12-03 사용자 "번호의 폭탄 모양을 부드럽게, 초록 타일 빼고, 자간·가독성"): 둥근 번호 · 흰(밝은 화면)/짙은 남색(어두운 화면) 카드 · 왼쪽 노란 줄 · 왼쪽 정렬 · 한국어 낱말 단위 줄바꿈
  function card({ n, icon, title, desc, check, foot, onOpen, cover, ai, fresh, latest, prob }) {
    const c = el("article", `gn-card${cover ? " cover" : ""}`);
    if (cover) {
      const h = el("h3", "gn-title"); if (title instanceof Node) h.append(title); else h.textContent = title;
      c.append(el("div", "gn-smile", icon), h);
      if (desc) c.append(el("p", "gn-desc", desc));
      if (onOpen) { const a = el("button", "gn-more", "가장 확률 높은 곳 보기 ›"); a.type = "button"; a.addEventListener("click", onOpen); c.append(a); }
      return c;
    }
    const head = el("div", "gn-chead");
    if (n != null) head.append(el("span", "gn-num", String(n)));
    head.append(el("span", "gn-icon", icon));
    const tags = el("span", "gn-tags");
    if (fresh) tags.append(el("span", "gn-new", fresh));
    if (ai) tags.append(el("span", "gn-ai", "AI 정리"));
    head.append(tags);
    const h = el("h3", "gn-title"); if (title instanceof Node) h.append(title); else h.textContent = title;
    c.append(head, h);
    if (prob) {
      const pr = el("div", `gn-prob ${prob.up >= 50 ? "up" : "down"}`);
      pr.append(el("b", null, `${prob.up >= 50 ? "▲" : "▼"} 앞으로 3개월 상승 확률 ${prob.up}%`), el("small", null, ` ${prob.zone} AI 예측`));
      c.append(pr);
    }
    if (desc) { const d = el("p", "gn-desc"); if (desc instanceof Node) d.append(desc); else d.textContent = desc; c.append(d); }
    if (latest) c.append(el("p", "gn-latest", `🆕 ${latest}`));   // AI 글(아침)보다 새 소식이 들어왔으면 그 제목
    if (check) c.append(el("p", "gn-check", `✔ ${check}`));
    const ft = el("div", "gn-cfoot");
    ft.append(el("div", "gn-foot", foot || ""));
    if (onOpen) { const a = el("button", "gn-arrow", "자세히 ›"); a.type = "button"; a.title = "자세히 보기"; a.addEventListener("click", onOpen); ft.append(a); }
    c.append(ft);
    return c;
  }
  let seq = 0;
  async function render() {
    if (!active) return;
    const my = ++seq;
    if (AREA && view === "mine") {
      const draw = D => { const top = nav(); pane.replaceChildren(top, AREA.mine({ D, H: { yoyOf, fcOf, goFind, goMap, nameOfKey }, redraw: () => { if (!active || view !== "mine") return; draw(D); if (!D && AREA.picked().length) render(); } })); };
      if (!cache) draw(null);                                                                   // 지역 고르기는 바로 쓸 수 있게, 값은 받는 대로
      let D = null;
      if (AREA.picked().length) { try { D = await load(); } catch (e) { console.warn("re-good area", e); } }   // 값·AI 예측을 못 받아도 소식은 보여 줌
      if (my === seq && active) draw(D);
      return;
    }
    const top = el("div", "gn-top");
    const per = el("div", "gn-chips");
    per.append(el("span", "gn-per-lab", "📅 이 기간에 나온 소식:"));
    for (const [d, lab] of PERIODS) {
      const b = el("button", d === days ? "on" : null, lab); b.type = "button";
      b.title = d === 1 ? "오늘(한국 날짜) 나온 호재 소식만 봐요" : `오늘 포함 지난 ${d}일 동안 나온 호재 소식을 봐요 (앞으로의 예측 기간이 아니에요)`;
      b.addEventListener("click", () => { days = d; store.set("reGoodDays2", d); render(); }); per.append(b);
    }
    top.append(el("b", null, "📣 호재 뉴스"), per);
    const lead = [];
    if (AREA) {
      lead.push(nav());
      const mb = el("div", "gn-mybar"), ps = AREA.picked();
      mb.append(el("b", null, ps.length ? "📍 내 지역" : "📍 관심 있는 구의 호재만 볼 수 있어요"));
      for (const c of ps) { const b = el("button", null, AREA.short(c)); b.type = "button"; b.addEventListener("click", () => setView("mine")); mb.append(b); }
      const b = el("button", null, ps.length ? "호재 보기 ›" : "지역 고르기 ›"); b.type = "button"; b.addEventListener("click", () => setView(ps.length ? "mine" : "set")); mb.append(b);
      lead.push(mb);
    }
    pane.replaceChildren(...lead, top, el("p", "gn-note", "불러오는 중…"));
    let D;
    try { D = await load(); } catch (e) { if (my === seq) pane.replaceChildren(...lead, top, el("p", "gn-note", `불러오지 못했어요: ${e.message || e}`)); return; }
    if (my !== seq) return;
    const groups = C.regions(D.nd, { days });
    const today = kstDay(Date.now()), yday = kstDay(Date.now() - DAY);
    const freshOf = items => (items.some(i => i.day >= today) ? "🆕 오늘" : items.some(i => i.day >= yday) ? "🆕 어제" : null);
    top.querySelector("b").after(el("small", "gn-upd", `${new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", hour: "2-digit", minute: "2-digit", hour12: false }).format(D.at)} 업데이트 · 오늘 소식 ${D.liveN}건 살펴봄`));
    const { local, broadItems } = C.pick(groups, 8);
    const W = C.world(D.et).slice(0, 5);
    const AI = D.note?.note?.cards || {}, aiDay = D.note?.day || null;
    // AI 가 글을 쓸 때 본 제목들 — 그보다 새 제목만 카드에 "🆕" 줄로 따로 보임(같은 이야기 되풀이 막기)
    const seenByAi = new Set((D.note?.input || []).flatMap(c => (c.headlines || []).map(h => h.title)).concat((D.note?.input || []).flatMap(c => (c.places || []).flatMap(pl => pl.sample || []))));
    const newer = items => { const it = items.find(i => i.day >= today && !seenByAi.has(i.t)); return it ? it.t : null; };
    const grid = el("div", "gn-grid");
    let best = null;
    const total = local.reduce((a, g) => a + g.items.length, 0);
    const coverT = document.createDocumentFragment();
    coverT.append(el("small", null, `${({ 1: "오늘", 3: "요즘", 7: "이번 주", 30: "이번 달" })[days] || "요즘"} 부동산 소식이라면 꼭!`), el("span", null, "지금 뜨는 호재 지역"));
    grid.append(card({ cover: true, icon: "😊", title: coverT,
      desc: D.note?.note?.headline ? `${D.note.note.headline} — 서울·경기 호재 ${local.length}곳` : `세계 뉴스와 우리나라 소식으로 서울·경기 호재 ${local.length}곳을 골랐어요 (호재 제목 ${total}건)`,
      onOpen: () => best?.args.onOpen() }));
    // 카드를 모아 "3개월 상승 확률"(그 권역 AI 예측) 높은 순으로(2026-12-03 사용자 "가장 확률이 높은 순서로") — 같으면 새 호재 점수 높은 순, 확률이 없는 카드는 뒤에
    const cards = [];
    const probOf = key => { const f = fcOf(D, key); return f ? { up: f.call === "up" ? f.prob : 100 - f.prob, zone: f.zone } : null; };
    const worldCard = w => {
      const ai = AI[`w:${w.id}`];
      const rows = w.places.map(p => { const y = yoyOf(D, p.codes), loc = localOf(groups, p.codes); return `${p.name} ${y ? pc(y.v) : "–"}${loc.length ? ` · 호재 ${loc.reduce((a, x) => a + x.items.length, 0)}건` : ""}`; });
      // 산업 카드의 확률 = 그 단지가 있는 곳들 중 호재 소식이 있는 곳의 권역 예측 가운데 가장 높은 것(없으면 전체 곳 중)
      const pls = w.places.filter(pl => localOf(groups, pl.codes).length);
      const pp = (pls.length ? pls : w.places).map(pl => probOf(pl.codes[0])).filter(Boolean).sort((x, y) => y.up - x.up)[0] || null;
      cards.push({ score: w.n7 / 1000, prob: pp, args: {
        icon: w.icon, prob: pp, title: ai?.title || `세계가 주목: ${w.label}`,
        desc: ai?.summary || `최근 7일 ${w.label} 기사 ${w.n7.toLocaleString()}건${w.ratio ? ` (평소의 ${w.ratio.toFixed(1)}배)` : ""} → ${w.where}`,
        check: ai?.check, foot: rows.slice(0, 3).join("\n") + (rows.length > 3 ? `\n외 ${rows.length - 3}곳` : ""), ai: !!ai,
        onOpen: () => openWorld(D, w, groups, ai),
      } });
    };
    // 세계 산업 카드: 기사가 평소보다 늘어난(1.2배 이상) 것만 앞에 2개까지, 나머지는 우리 지역 카드 뒤에(그 산업 단지 지역에 호재 소식이 없으면 뺌) — 2026-12-03
    const hot = W.filter(w => (w.ratio ?? 1) >= 1.2).slice(0, 2), rest = W.filter(w => !hot.includes(w) && w.places.some(pl => localOf(groups, pl.codes).length));   // 그 곳에 호재 소식이 있는 산업만
    hot.forEach(worldCard);
    for (const g of local) {
      const ai = AI[`r:${g.key}`];
      const y = yoyOf(D, codesOfKey(g.key)), pr = probOf(g.key);
      cards.push({ score: g.score, prob: pr, args: {
        icon: ICON[g.main], prob: pr, title: ai?.title || `${nameOfKey(g.key)} · ${THEME[g.main]} 호재`,
        desc: ai?.summary || el("span", "gn-head", g.items[0].t), check: ai?.check, ai: !!ai, fresh: freshOf(g.items),
        latest: ai ? newer(g.items) : null,
        foot: [Object.entries(g.counts).map(([k, v]) => `${THEME[k]} ${v}`).join(" · "), `1년 아파트값 ${y ? pc(y.v) : "–"}`].join("\n"),
        onOpen: () => openDetail(D, g, ai),
      } });
    }
    rest.forEach(worldCard);
    if (broadItems.length) {
      const ai = AI.broad;
      cards.push({ score: -1, prob: null, args: { icon: "🇰🇷", title: ai?.title || "나라·서울·경기 전체 호재", desc: ai?.summary || el("span", "gn-head", broadItems[0].t), check: ai?.check, ai: !!ai, fresh: freshOf(broadItems),
        latest: ai ? newer(broadItems) : null,
        foot: `${broadItems.length}건 · ${[...new Set(broadItems.map(x => nameOfKey(x.key)))].join("·")}`, onOpen: () => openDetail(D, { key: "broad", items: broadItems, counts: {} }, ai) } });
    }
    cards.sort((a, b) => (b.prob?.up ?? -1) - (a.prob?.up ?? -1) || b.score - a.score);
    cards.forEach((x, i) => grid.append(card({ ...x.args, n: i + 1 })));
    best = cards.find(x => x.args.onOpen);
    if (!local.length && !W.length) grid.append(el("p", "gn-note", "아직 모인 호재 소식이 없어요."));
    const detail = el("div", "gn-detail"); detail.id = "gnDetail"; detail.hidden = true;
    const help = el("p", "gn-help", `📅 위 버튼은 ${days === 1 ? "오늘" : `지난 ${days}일(오늘 포함)`} 동안 나온 호재 소식을 모아 보는 기간이에요 — 앞으로의 기간이 아니에요. 앞날에 대한 숫자는 카드의 "앞으로 3개월 상승 확률"(권역 AI 예측)뿐이고, 이 숫자는 버튼과 상관없이 같아요.`);
    pane.replaceChildren(...lead, top, help, grid, detail,
      el("p", "gn-note", "정렬: 3개월 상승 확률 높은 순 — 그 지역이 속한 권역(서울 5·경기 5)의 AI 예측(매주 월요일, 아파트 값 기준). 같은 권역이면 같은 확률이라, 같을 땐 새 호재가 많은 곳이 먼저. 확률이 없는 카드(나라 전체 등)는 맨 뒤."),
      el("p", "gn-note", `오늘 소식은 바로(1분마다 모이는 뉴스에서, 10분마다 새로) · 어제까지는 매일 새벽 정리분. 새 소식일수록 무겁게 셈(오늘 3 · 어제 2.5 · 3일 안 2 · 7일 안 1.5).`),
      el("p", "gn-note", `호재 = ${days === 1 ? "오늘" : `최근 ${days}일(오늘 포함)`} 그 지역 부동산 소식 중 교통·개발·재건축·공급 주제이면서 제목에 좋은 쪽 움직임 낱말(착공·개통·연장·선정·승인·지정·협약 등)이 있고 사고·지연·무산·급랭·점검 같은 말이 없는 것. 세계 소식은 산업 기사 수(최근 7일)와 그 산업 단지·기업이 있는 곳(알려진 위치 목록). 1년 아파트값 = 시·구 ㎡당 중간값의 최근 3달 vs 1년 전.`
        + (aiDay ? ` 카드 글은 ${md(aiDay)} AI(Claude)가 최근 3일 소식으로 다듬은 것 — 재료에 없는 숫자·"오른다" 같은 말은 버림. 'AI 정리' 표시가 없는 카드는 규칙 글.` : "")),
      el("p", "gn-warn", "⚠ 호재 소식이 몰린 곳을 모은 것이지 집값이 오른다는 보장이 아니에요. 소식이 이미 값에 반영됐거나 계획이 바뀔 수도 있어요. 투자 권유가 아니에요."));
  }
  function goFind(key) { const c = codesOfKey(key)[0]; if (c && globalThis.REFRONT?.open) REFRONT.open("find", { t: "sgg", code: c }); }
  function goMap(codes) {
    try {
      if (codes.length === 1 && typeof pickSgg === "function") { showTab("list"); pickSgg("list", codes[0]); return; }
      showTab("list");
      const set = new Set(codes), pts = (typeof dongs !== "undefined" ? dongs : []).filter(d => set.has(d.sgg_cd));
      if (pts.length && typeof map !== "undefined" && map) { const b = new maplibregl.LngLatBounds(); pts.forEach(d => b.extend([d.x, d.y])); map.fitBounds(b, { padding: 40, maxZoom: 12, duration: 900 }); }
    } catch (e) { console.warn("re-good", e); }
  }
  function showDetail(head, body) {
    const box = document.getElementById("gnDetail");
    if (!box) return;
    const x = el("button", "gn-x", "✕ 닫기"); x.type = "button"; x.addEventListener("click", () => { box.hidden = true; });
    const h = el("div", "gn-dh"); h.append(head, x);
    box.replaceChildren(h, ...body);
    box.hidden = false;
    box.scrollIntoView({ behavior: "smooth", block: "start" });
  }
  function aiBox(ai) {
    if (!ai) return [];
    const b = el("div", "gn-aibox");
    b.append(el("b", null, ai.title), el("p", null, ai.summary));
    if (ai.check) b.append(el("p", "gn-check2", `✔ 확인할 점: ${ai.check}`));
    b.append(el("small", null, "AI 정리 — 아래 기사 제목으로만 쓴 글이에요"));
    return [b];
  }
  function newsList(items) {
    const ul = el("ul", "gn-list");
    for (const t of items.slice(0, 40)) {
      const li = el("li"), a = el("a", null, t.t); a.href = t.u; a.target = "_blank"; a.rel = "noopener noreferrer";
      li.append(el("small", null, `${t.day >= kstDay(Date.now()) ? "🆕 오늘" : md(t.day)} ${THEME[t.theme] || ""}${t.key ? ` · ${nameOfKey(t.key)}` : ""}`), a, t.s ? el("small", "gn-src", ` ${t.s}`) : "");
      ul.append(li);
    }
    return ul;
  }
  function openDetail(D, g, ai) {
    const body = [...aiBox(ai)];
    if (g.key !== "broad") {
      const codes = codesOfKey(g.key), y = yoyOf(D, codes), f = fcOf(D, g.key);
      const st = el("div", "gn-stats");
      st.append(el("span", null, `호재 소식 ${g.items.length}건 (${Object.entries(g.counts).map(([k, v]) => `${THEME[k]} ${v}`).join(" · ")})`),
        el("span", null, `1년 아파트값 ${y ? pc(y.v) : "–"}`),
        f ? el("span", null, `${f.zone} AI 예측(3달): ${f.prob < 55 ? "모르겠음" : `${f.call === "up" ? "▲ 상승" : "▼ 하락"} ${f.prob}%`}${D.fcDay ? ` · ${md(D.fcDay)}` : ""}`) : "");
      const acts = el("div", "gn-acts");
      const a1 = el("button", null, "🔎 매매·전세·월세 통계·영향 보기"); a1.type = "button"; a1.addEventListener("click", () => goFind(g.key));
      const a2 = el("button", null, "🗺 지도에서 보기"); a2.type = "button"; a2.addEventListener("click", () => goMap(codes));
      acts.append(a1, a2);
      body.push(st, acts);
    }
    body.push(newsList(g.items));
    showDetail(el("b", null, g.key === "broad" ? "🇰🇷 나라·서울·경기 전체 호재" : `${ICON[g.main] || "📍"} ${nameOfKey(g.key)} 호재 소식`), body);
  }
  function openWorld(D, w, groups, ai) {
    const body = [...aiBox(ai), el("p", "gn-desc2", `최근 7일 세계·국내 뉴스의 ${w.label} 기사 ${w.n7.toLocaleString()}건${w.ratio ? ` — 그 전 4주 평균의 ${w.ratio.toFixed(1)}배` : ""}. 산업이 커지면 ${w.where} 주변의 일자리·수요가 늘 수 있어요(업황이 꺾이면 반대).`)];
    const box = el("div", "gn-wlist");
    for (const p of w.places) {
      const y = yoyOf(D, p.codes), loc = localOf(groups, p.codes), items = loc.flatMap(x => x.items).sort((a, b) => (a.day < b.day ? 1 : -1));
      const row = el("div", "gn-wrow");
      row.append(el("b", null, p.name), el("span", "gn-why", p.why), el("span", null, `1년 아파트값 ${y ? pc(y.v) : "–"} · 최근 ${days}일 호재 ${items.length}건`));
      const a1 = el("button", null, "🔎 통계·영향"); a1.type = "button"; a1.addEventListener("click", () => goFind(p.codes[0]));
      const a2 = el("button", null, "🗺 지도"); a2.type = "button"; a2.addEventListener("click", () => goMap(p.codes));
      row.append(a1, a2);
      box.append(row);
      if (items.length) box.append(newsList(items.slice(0, 3)));
    }
    body.push(box);
    showDetail(el("b", null, `${w.icon} 세계가 주목: ${w.label} → ${w.where}`), body);
  }

  globalThis.REGOOD = { render, load, setView };
  // 탭이 열려 있으면 10분마다 오늘 소식을 다시(읽는 중이면 — 자세히 칸이 열렸거나 아래로 내렸으면 — 건너뜀)
  setInterval(() => {
    if (!active || document.hidden || view !== "all") return;
    if (!document.getElementById("gnDetail")?.hidden || pane.scrollTop > 60) return;
    render();
  }, LIVE_MS);
  if (store.get("reGoodTab", 0)) setTimeout(() => showTab("good"), 0);

  const css = document.createElement("style");
  css.textContent = `
#pane-good { padding: 12px; display: grid; gap: 12px; align-content: start; overflow-y: auto; }
.gn { --gn-card: #1b2230; --gn-ink: #eef1f6; --gn-sub: #aab4c5; --gn-line: #2c3648; --gn-acc: #f5b800; --gn-green: #34d399; --gn-red: #fb7185; --gn-amber: #fbbf24;
  font-family: "Pretendard", "Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans KR", system-ui, sans-serif; }
html[data-theme=light] .gn { --gn-card: #ffffff; --gn-ink: #111827; --gn-sub: #4b5563; --gn-line: #e5e7eb; --gn-green: #047857; --gn-red: #be123c; --gn-amber: #92400e; }
.gn, .gn * { word-break: keep-all; overflow-wrap: anywhere; letter-spacing: -0.005em; }
.gn-top { display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap; } .gn-top > b { font-size: 17px; }
.gn-upd { color: var(--muted); font-size: 11.5px; margin-left: 8px; font-weight: 400; } .gn-top > b + small { flex: 1; }
.gn-chips { display: flex; gap: 4px; flex-wrap: wrap; align-items: center; } .gn-per-lab { color: var(--muted); font-size: 12px; margin-right: 2px; }
.gn-help { color: var(--muted); font-size: 12.5px; line-height: 1.55; margin: 6px 0 10px; word-break: keep-all; } .gn-chips button { font: inherit; font-size: 12px; padding: 3px 10px; border-radius: 999px; border: 1px solid var(--line); background: transparent; color: var(--muted); cursor: pointer; }
.gn-chips button.on { color: var(--text); font-weight: 800; border-color: var(--gn-acc); background: color-mix(in srgb, var(--gn-acc) 18%, transparent); }
.gn-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(270px, 1fr)); gap: 12px; align-items: stretch; }
.gn-card { position: relative; display: flex; flex-direction: column; gap: 8px; padding: 14px 16px 12px 20px; border-radius: 14px; background: var(--gn-card); color: var(--gn-ink);
  border: 1px solid var(--gn-line); box-shadow: 0 2px 10px rgba(0,0,0,.12); overflow: hidden; }
.gn-card::before { content: ""; position: absolute; left: 0; top: 0; bottom: 0; width: 5px; background: var(--gn-acc); }
.gn-chead { display: flex; align-items: center; gap: 8px; }
.gn-num { flex: 0 0 auto; width: 28px; height: 28px; border-radius: 50%; background: var(--gn-acc); color: #111; display: grid; place-items: center; font-weight: 800; font-size: 14px; font-variant-numeric: tabular-nums; }
.gn-icon { font-size: 22px; line-height: 1; }
.gn-tags { margin-left: auto; display: flex; gap: 4px; }
.gn-new { font-size: 11px; font-weight: 800; color: #fff; background: #e11d48; border-radius: 999px; padding: 2px 8px; }
.gn-ai { font-size: 11px; font-weight: 700; color: var(--gn-green); border: 1px solid currentColor; border-radius: 999px; padding: 1px 8px; }
.gn-title { margin: 0; font-size: 17px; font-weight: 800; line-height: 1.4; color: var(--gn-ink); }
.gn-prob { display: flex; align-items: baseline; flex-wrap: wrap; gap: 4px; padding: 5px 10px; border-radius: 10px; background: color-mix(in srgb, var(--gn-acc) 12%, transparent); }
.gn-prob b { font-size: 14px; } .gn-prob.up b { color: var(--up, #ef4444); } .gn-prob.down b { color: var(--down, #3b82f6); } .gn-prob small { color: var(--gn-sub); font-size: 11.5px; }
.gn-desc { margin: 0; font-size: 14px; line-height: 1.65; color: var(--gn-ink); opacity: .92; }
.gn-head { color: inherit; }
.gn-latest { margin: 0; font-size: 13px; line-height: 1.55; color: var(--gn-red); font-weight: 700; }
.gn-check { margin: 0; font-size: 13px; line-height: 1.55; color: var(--gn-amber); font-weight: 600; }
.gn-cfoot { margin-top: auto; display: flex; align-items: flex-end; gap: 10px; padding-top: 8px; border-top: 1px solid var(--gn-line); }
.gn-foot { flex: 1; font-size: 12.5px; line-height: 1.55; color: var(--gn-green); font-weight: 600; white-space: pre-line; }
.gn-arrow { flex: 0 0 auto; border: 0; border-radius: 999px; background: var(--gn-acc); color: #111; font: inherit; font-size: 13px; font-weight: 800; padding: 6px 14px; cursor: pointer; }
.gn-arrow:hover, .gn-more:hover { filter: brightness(1.07); }
.gn-card.cover { align-items: center; text-align: center; justify-content: center; gap: 10px; padding: 20px 18px; background: color-mix(in srgb, var(--gn-acc) 10%, var(--gn-card)); }
.gn-card.cover::before { display: none; }
.gn-smile { width: 52px; height: 52px; border-radius: 50%; background: var(--gn-acc); display: grid; place-items: center; font-size: 32px; }
.gn-card.cover .gn-title { display: grid; gap: 4px; } .gn-card.cover .gn-title small { font-size: 13.5px; font-weight: 600; color: var(--gn-sub); } .gn-card.cover .gn-title span { font-size: 21px; }
.gn-card.cover .gn-desc { font-size: 13.5px; color: var(--gn-sub); }
.gn-more { border: 0; border-radius: 999px; background: var(--gn-acc); color: #111; font: inherit; font-size: 13.5px; font-weight: 800; padding: 8px 18px; cursor: pointer; }
.gn-detail { border: 2px solid var(--gn-acc); border-radius: 12px; padding: 12px 14px; display: grid; gap: 8px; background: var(--panel); }
.gn-dh { display: flex; align-items: center; justify-content: space-between; gap: 8px; } .gn-dh b { font-size: 16px; }
.gn-x { font: inherit; font-size: 12px; padding: 3px 10px; border-radius: 8px; border: 1px solid var(--line); background: transparent; color: var(--text); cursor: pointer; }
.gn-aibox { border-left: 4px solid var(--gn-acc); padding: 6px 10px; background: color-mix(in srgb, var(--gn-acc) 8%, transparent); border-radius: 0 8px 8px 0; display: grid; gap: 4px; }
.gn-aibox b { font-size: 15px; } .gn-aibox p { margin: 0; font-size: 13.5px; line-height: 1.6; } .gn-aibox small { color: var(--muted); font-size: 11px; } .gn-check2 { font-weight: 700; }
.gn-stats { display: flex; flex-wrap: wrap; gap: 6px 14px; font-size: 13px; font-weight: 700; }
.gn-acts { display: flex; flex-wrap: wrap; gap: 6px; } .gn-acts button, .gn-wrow button { font: inherit; font-size: 12px; padding: 4px 10px; border-radius: 8px; border: 1px solid var(--gn-acc); background: color-mix(in srgb, var(--gn-acc) 14%, transparent); color: var(--text); cursor: pointer; }
.gn-list { list-style: none; margin: 0; padding: 0; display: grid; gap: 6px; font-size: 13.5px; line-height: 1.5; } .gn-list small { color: var(--muted); margin-right: 6px; } .gn-list a { color: var(--text); } .gn-src { color: var(--muted); }
.gn-desc2 { margin: 0; font-size: 13.5px; line-height: 1.6; }
.gn-wlist { display: grid; gap: 6px; } .gn-wrow { display: flex; flex-wrap: wrap; gap: 6px 10px; align-items: center; font-size: 13px; } .gn-why { color: var(--muted); font-size: 12px; }
.gn-note { margin: 0; font-size: 11.5px; color: var(--muted); line-height: 1.55; } .gn-warn { margin: 0; font-size: 12px; color: #f59e0b; font-weight: 700; }
/* 휴대폰: 한 줄에 하나, 글씨 조금 크게 */
@media (max-width: 600px) {
  #pane-good { padding: 10px; }
  .gn-grid { grid-template-columns: 1fr; gap: 12px; }
  .gn-title { font-size: 18px; } .gn-desc { font-size: 15px; } .gn-check, .gn-latest { font-size: 14px; } .gn-foot { font-size: 13px; }
  .gn-arrow { padding: 8px 16px; font-size: 14px; }
  .gn-detail { padding: 12px; } .gn-list { font-size: 14px; } .gn-aibox p { font-size: 14px; }
  .gn-wrow { font-size: 14px; } .gn-acts button, .gn-wrow button { font-size: 13px; padding: 6px 12px; }
}`;
  document.head.append(css);
})();
