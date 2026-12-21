// 오늘의 TOP5 (2026-10-11 사용자 요청, 2단계). 검색창 옆 버튼 → 최근 24시간 중 우리 시세에 반영될 만한 사건 5개.
// 2026-11-17 사용자 요청: 버튼 이름 "오늘의 주요뉴스 TOP5", 펼친 칸을 두 탭으로 — [일반뉴스 TOP5](한국·일본·미국마다 가장 많이 보도된 주제 5개, hot-news.js)
//   / [시세반영 뉴스 TOP5](아래 원래 계산 그대로). 처음엔 일반뉴스·한국. 마지막 탭·나라는 브라우저가 기억(rfTop5Tab·rfTop5Country).
//   같은 날 추가: 시세반영 탭에도 한국·일본·미국·세계 — 기사 장소(news.country)로 나눔(MKT_PLACE). 처음엔 "그 나라 시세에 닿는 주제"로 나눴다가
//   한국 탭 1위가 미국 소식(이란)이라 사용자가 장소 기준 + 세계 탭으로 바꿈. 시세반영 탭의 나라는 따로 기억(rfTop5MktCountry).
// - 계산은 reflect-core.js(서버 기록장과 같은 파일)의 RF.top5: 시세 관련 주제 × 출처 × 보도한 곳 수 × 최신성 × 크기 낱말 × 일정 × 평소보다 관심.
//   같은 사건은 언어가 달라도 한 묶음, 한 주제는 최대 2개. 원인이나 가격 예측이 아니라 "규칙으로 고른 순서"라고 함께 적음(사용자 결정: 정직한 방식).
// - 새 자료를 거의 읽지 않음: 화면이 이미 읽어 둔 소식(items)을 씀. 평소 대비 관심(지난 13일 기록 rf_daily)만 한 번 읽고 1시간마다 다시.
// - index.html 맨 아래 <script src="reflect.js"></script> 한 줄로 불러오고, 이 파일이 reflect-core.js 를 불러옴. 문제가 생겨도 기존 화면은 그대로.
(() => {
  if (typeof card !== "function" || typeof render !== "function" || typeof openItem !== "function" || typeof T !== "object") return;
  const core = document.createElement("script");
  core.src = "reflect-core.js";
  core.onload = () => { try { if (globalThis.RF && typeof RF.top5 === "function") start(); } catch (e) { console.warn("reflect", e); } };
  document.head.append(core);

  function start() {
    const H = 3600e3;
    const TX = {
      ko: { btn: "오늘의 주요뉴스 TOP5", head: "오늘의 주요뉴스 TOP5", tabGen: "일반뉴스 TOP5", tabMkt: "시세반영 뉴스 TOP5",
        ctry: { kr: "한국", jp: "일본", us: "미국" }, genMeta: (n, s) => `기사 ${n}건 · ${s}곳 보도`, genEmpty: "이 나라 소식이 아직 적어요.",
        genNote: "최근 24시간 동안 그 나라를 다룬 기사 중 많이 보도된 주제 순서예요(평소보다 늘어난 주제를 조금 더 앞에). 중요도 판단이 아니라 보도량이에요. 한국은 한국어 기사만, 시·도청 보도자료는 빼고 셌어요.",
        genFew: "기사가 적은 날은 몇 건짜리 주제도 들어가요.", genMore: "같은 주제 다른 기사", span: "최근 24시간", spanCut: h => `선택한 기간(${h}시간) 안에서`, loading: "고르는 중…",
        note: "시세에 반영될 만한 소식을 규칙으로 고른 순서예요. 원인이나 가격 예측을 뜻하지 않아요.",
        empty: "오늘은 시세와 관련된 큰 소식이 적어요.", reported: (s, n) => (n > 1 ? `${s} 외 ${n - 1}곳 보도` : `${s} 보도`), first: s => `첫 보도 ${s}`,
        why: "왜 올라왔나", st: { official: "공식 발표", wire: "통신사", media: "언론" }, mag: "속보·사상 최대 같은 말", z1: "평소보다 관심 많음", z2: "평소보다 관심 아주 많음",
        sched: "예정된 일정 가까움", related: "관련 시세", disaster: "큰 재난", close: "닫기",
        mktSyms: { kr: "한국·북한에서 일어난 소식 중 시세에 반영될 만한 것", jp: "일본에서 일어난 소식 중 시세에 반영될 만한 것", us: "미국에서 일어난 소식 중 시세에 반영될 만한 것", world: "세 나라 밖(중동·러시아·중국·유럽 등)에서 일어난 소식 중 시세에 반영될 만한 것" }, world: "세계" },
      en: { btn: "Today's Top 5 News", head: "Today's Top 5 News", tabGen: "General news Top 5", tabMkt: "Market-related Top 5",
        ctry: { kr: "Korea", jp: "Japan", us: "US" }, genMeta: (n, s) => `${n} stories · ${s} outlets`, genEmpty: "Few stories about this country yet.",
        genNote: "Topics most covered in the last 24 hours about that country (topics up from usual rank a little higher). It is coverage volume, not a judgment of importance. Korea counts Korean-language stories only, excluding city/province press releases.",
        genFew: "On quiet days, topics with only a few stories can appear.", genMore: "More on this topic", span: "last 24 hours", spanCut: h => `within the selected ${h} h`, loading: "Picking…",
        note: "Ranked by rules for likely market relevance. It does not mean cause or a price forecast.",
        empty: "Few big market-related stories today.", reported: (s, n) => (n > 1 ? `${s} and ${n - 1} more` : s), first: s => `first ${s}`,
        why: "Why it's here", st: { official: "official release", wire: "wire service", media: "media" }, mag: "words like breaking/record", z1: "more attention than usual", z2: "far more attention than usual",
        sched: "scheduled event nearby", related: "Related prices", disaster: "Major disaster", close: "Close",
        mktSyms: { kr: "Market-relevant stories that happened in South or North Korea", jp: "Market-relevant stories that happened in Japan", us: "Market-relevant stories that happened in the US", world: "Market-relevant stories from outside these three (Middle East, Russia, China, Europe…)" }, world: "World" },
      ja: { btn: "今日の主要ニュースTOP5", head: "今日の主要ニュースTOP5", tabGen: "一般ニュースTOP5", tabMkt: "相場関連ニュースTOP5",
        ctry: { kr: "韓国", jp: "日本", us: "米国" }, genMeta: (n, s) => `記事${n}件 · ${s}社`, genEmpty: "この国のニュースはまだ少ないです。",
        genNote: "直近24時間にその国を扱った記事のうち、多く報じられた話題の順です（普段より増えた話題を少し上に）。重要度ではなく報道量です。韓国は韓国語の記事のみ、市・道庁の発表は除いています。",
        genFew: "記事が少ない日は数件だけの話題も入ります。", genMore: "同じ話題のほかの記事", span: "直近24時間", spanCut: h => `選んだ期間（${h}時間）の中で`, loading: "選んでいます…",
        note: "相場に反映されそうなニュースをルールで並べた順番です。原因や価格予測を意味しません。",
        empty: "今日は相場に関わる大きなニュースが少ないです。", reported: (s, n) => (n > 1 ? `${s}ほか${n - 1}社` : s), first: s => `初報 ${s}`,
        why: "選ばれた理由", st: { official: "公式発表", wire: "通信社", media: "報道" }, mag: "速報・過去最大などの言葉", z1: "普段より注目多め", z2: "普段よりかなり注目",
        sched: "予定された日程が近い", related: "関連する相場", disaster: "大規模災害", close: "閉じる",
        mktSyms: { kr: "韓国・北朝鮮で起きた、相場に反映されそうなニュース", jp: "日本で起きた、相場に反映されそうなニュース", us: "米国で起きた、相場に反映されそうなニュース", world: "3か国以外（中東・ロシア・中国・欧州など）で起きた、相場に反映されそうなニュース" }, world: "世界" },
    };
    const tx = k => (TX[LANG] || TX.ko)[k];
    for (const k of Object.keys(TX)) if (T[k]) T[k].rfTop5 = TX[k].btn;    // 언어를 바꾸면 applyStatic 이 이름표를 바꿈(data-i18n)

    // ── 버튼(검색창 바로 뒤) + 펼쳐지는 칸 ──
    const btn = el("button", null, tx("btn"));
    btn.type = "button"; btn.id = "rfTop5Btn"; btn.dataset.i18n = "rfTop5";
    btn.setAttribute("aria-expanded", "false"); btn.setAttribute("aria-controls", "rfTop5");
    $("q").after(btn);
    const pop = el("section", "rf-pop");
    pop.id = "rfTop5"; pop.hidden = true; pop.tabIndex = -1; pop.setAttribute("role", "dialog");
    $("app").append(pop);                               // 앱 안에 둠 → 자동 로그아웃으로 앱이 숨으면 같이 숨음
    // 일반뉴스 TOP5 계산(hot-news.js) — 못 불러오면 일반뉴스 탭만 "고르는 중"으로 남고 시세반영 탭은 그대로
    const hotJs = document.createElement("script");
    hotJs.src = "hot-news.js";
    hotJs.onload = () => { if (!pop.hidden) draw(); };
    document.head.append(hotJs);
    let tabSel = local.get("rfTop5Tab", "gen"), ctry = local.get("rfTop5Country", "kr");
    if (!["gen", "mkt"].includes(tabSel)) tabSel = "gen";
    if (!["kr", "jp", "us"].includes(ctry)) ctry = "kr";
    const hotCache = new Map();                         // 나라마다 계산 결과(소식·언어·기간이 같으면 5분 동안 다시 씀)
    function hot(c) {
      const now = Date.now(), sp = Math.min(24, Number($("range").value) || 72), o = hotCache.get(c);
      if (o && o.items === items && o.lang === LANG && o.sp === sp && now - o.at < 5 * 60e3) return o.res;
      const res = HOT.top(items, { now, country: c, lang: LANG, span: sp });
      hotCache.set(c, { items, lang: LANG, sp, at: now, res });
      return res;
    }

    // 평소 대비 관심 계산용 지난 기록(rf_daily, 같은 규칙 판) — 못 읽어도 TOP5 는 나옴(관심 배수만 1). 실패하면 다음에 다시
    let base = [], baseAt = 0, basePending = null;
    function loadBase() {
      if (Date.now() - baseAt < H) return Promise.resolve();
      return basePending || (basePending = (async () => {
        try {
          const { data, error } = await db.from("rf_daily").select("day,themes,partial,total_w,core_ver").eq("core_ver", RF.VER).order("day", { ascending: false }).limit(14);   // 아래에서 오늘과 겹치는 날을 빼도 13일 남게
          if (!error && data) { base = data; baseAt = Date.now(); }
        } catch { /* 다음에 다시 */ } finally { basePending = null; }
      })());
    }

    // 시세반영 뉴스의 나라 탭(2026-11-17 사용자 결정 "장소 기준 + 세계 탭"): 기사 장소(news.country)가 그 나라인 소식만 → RF.top5.
    //   세계 = 세 나라 밖(장소 없는 기사 포함) — 크림대교·중동·중국 같은 큰 시세 소식이 빠지지 않게.
    const MKT_PLACE = { kr: ["South Korea", "North Korea"], jp: ["Japan"], us: ["United States"] };
    const PLACED = new Set(Object.values(MKT_PLACE).flat());
    // 한국 탭: 지방 기관이 주어인 제목은 뺌("인천해수청, 유가보조금…" "경기도·8개 시, …" — 2026-11-17 실제 자료)
    const KR_LOCAL = /^\s*(\[[^\]]+\]\s*)?[가-힣]{1,6}(시|군|구|도|도청|시청|군청|구청|해수청|교육청|지방청)\s?[,·]/;   // 관세청·국세청 같은 중앙 기관은 남김
    const inCtry = (it, c) => (c === "world" ? !PLACED.has(it.country) : MKT_PLACE[c].includes(it.country) && !(c === "kr" && KR_LOCAL.test(it.title || "")));
    let lastItems = null, lastLang = null, lastBase = null, lastAt = 0, result = null, span = 24, byCtry = {};
    function compute(c) {
      if (!(items === lastItems && LANG === lastLang && base === lastBase && result && Date.now() - lastAt < 5 * 60e3)) {
        const now = Date.now(), range = Number($("range").value) || 72;
        span = Math.min(24, range);
        // 각국 현지어 경제 기사(2026-11-18, lang-detect.js)는 빼고 계산 — 서버 기록장(reflect)도 같은 기사를 안 읽음(기준이 갑자기 바뀌지 않게)
        const rows = items.filter(it => it._t >= now - span * H && it._t <= now + 10 * 60e3 && !globalThis.LANGX?.foreign(it.title));
        // 평소 대비는 하루(24시간) 기록과 비교하므로 24시간을 볼 때만(1·6시간은 하루와 비교하면 엉뚱하게 "관심 많음")
        const liveBase = base.filter(b => Date.parse(`${b.day}T07:00:00+09:00`) <= now - 24 * H);   // 지금 24시간과 겹치는 기록 날은 기준에서 뺌(서버와 같게)
        const stats = liveBase.length && span >= 24 ? RF.dayStats(rows, liveBase) : null;
        byCtry = {};
        for (const k of ["kr", "jp", "us", "world"]) byCtry[k] = RF.top5(rows.filter(it => inCtry(it, k)), { now, lang: LANG, stats });   // 관심 배수(stats)는 전체 기준 그대로
        result = byCtry;
        lastItems = items; lastLang = LANG; lastBase = base; lastAt = now;
      }
      return byCtry[c] || [];
    }
    // 나라 고르기 줄 — 일반뉴스는 한국·일본·미국(ctry), 시세반영은 + 세계(mctry, 따로 기억)
    let mctry = local.get("rfTop5MktCountry", "kr");
    if (!["kr", "jp", "us", "world"].includes(mctry)) mctry = "kr";
    function ctryBar(mkt) {
      const bar = el("div", "rf-ctry"), cur = mkt ? mctry : ctry;
      for (const c of mkt ? ["kr", "jp", "us", "world"] : ["kr", "jp", "us"]) {
        const b = bar.appendChild(el("button", cur === c ? "on" : null, c === "world" ? tx("world") : tx("ctry")[c]));
        b.type = "button"; b.setAttribute("aria-pressed", String(cur === c));
        b.addEventListener("click", () => {
          if (mkt) { mctry = c; local.set("rfTop5MktCountry", c); } else { ctry = c; local.set("rfTop5Country", c); }
          draw(); pop.querySelector(".rf-ctry .on")?.focus();
        });
      }
      return bar;
    }

    const themeName = id => (id === "disaster" ? tx("disaster") : (RF.THEMES.find(x => x.id === id)?.label[li()] || id));
    function draw() {
      if (pop.hidden) return;
      if (!items.length) {                              // 소식을 아직 못 받았으면(로그인 직후·실패) "적어요"라고 하지 않음
        pop.replaceChildren(el("p", "empty", $("count").textContent === t("loadFail") ? t("loadFail") : tx("loading")));
        return place();
      }
      const focused = pop.contains(document.activeElement) ? [...pop.querySelectorAll("button")].indexOf(document.activeElement) : -1;
      const close = el("button", "rf-x", "×");
      close.type = "button"; close.title = tx("close"); close.setAttribute("aria-label", tx("close"));
      close.addEventListener("click", () => toggle(false));
      span = Math.min(24, Number($("range").value) || 72);
      const head = el("div", "rf-head");
      head.append(el("strong", null, tx("head")), el("span", null, span < 24 ? tx("spanCut")(span) : tx("span")), close);
      // 탭 두 개: 일반뉴스 TOP5 / 시세반영 뉴스 TOP5
      const tabs = el("div", "rf-tabs");
      tabs.setAttribute("role", "tablist");
      for (const [id, label] of [["gen", tx("tabGen")], ["mkt", tx("tabMkt")]]) {
        const b = tabs.appendChild(el("button", "rf-tab" + (tabSel === id ? " on" : ""), label));
        b.type = "button"; b.setAttribute("role", "tab"); b.setAttribute("aria-selected", String(tabSel === id));
        b.addEventListener("click", () => { tabSel = id; local.set("rfTop5Tab", id); draw(); pop.querySelector(".rf-tab.on")?.focus(); });
      }
      if (tabSel === "gen") {
        pop.replaceChildren(head, tabs, ...drawGeneral());
        pop.setAttribute("aria-label", tx("head"));
        if (focused >= 0) pop.querySelectorAll("button")[focused]?.focus();
        return place();
      }
      const list = compute(mctry);
      const ol = el("ol", "rf-list");
      for (const [i, x] of list.entries()) {
        if (!x.item) continue;
        const li0 = el("li");
        const go = li0.appendChild(el("button", "rf-go"));
        go.type = "button";
        go.append(el("span", "rf-rank", String(i + 1)), card(x.item, false, true));     // 제목은 중요 제목 번역(MyMemory 우선)
        go.addEventListener("click", () => { toggle(false); openItem(x.item, true); });   // 지도가 그 소식으로 + 팝업(같은 시기 시세 그래프)
        const meta = li0.appendChild(el("div", "rf-meta"));
        meta.append(el("span", "rf-theme", themeName(x.theme)), `${tx("reported")(x.rep.src, x.srcs)} · ${tx("first")(ago(x.first))}`);
        const why = [tx("st")[x.why.st]];
        if (x.why.mag) why.push(tx("mag"));
        if (x.why.z != null && x.why.z >= 2) why.push(tx("z2")); else if (x.why.z != null && x.why.z >= 1) why.push(tx("z1"));
        if (x.why.sched) why.push(tx("sched"));
        li0.appendChild(el("div", "rf-why", `${tx("why")}: ${why.join(" · ")}`));
        const rel = li0.appendChild(el("div", "rf-rel"));
        rel.append(el("span", null, `${tx("related")}:`));
        for (const s of x.syms) {                        // 이름만(방향 화살표는 넣지 않음 — 매매 신호로 읽히지 않게)
          const b = rel.appendChild(el("button", null, SYM[s]?.[li()] || s));
          b.type = "button";
          b.addEventListener("click", () => { toggle(false); showTab("market", s); });
        }
        ol.append(li0);
      }
      const few = ol.children.length && ol.children.length < 5 ? el("p", "rf-note", tx("empty")) : null;   // 5개가 안 되면(두 곳 이상 보도한 소식이 적은 날) 그대로 알림
      pop.replaceChildren(...[head, tabs, ctryBar(true), el("p", "rf-note rf-ctry-syms", tx("mktSyms")[mctry]), ol.children.length ? ol : el("p", "empty", tx("empty")), few, el("p", "rf-note", tx("note"))].filter(Boolean));
      pop.setAttribute("aria-label", tx("head"));
      if (focused >= 0) pop.querySelectorAll("button")[focused]?.focus();   // 5분마다 다시 그려도 키보드 위치 유지
      place();
    }
    // 일반뉴스 TOP5: 나라 고르기(한국·일본·미국) + 주제 5개(대표 기사 카드 · 이름표 낱말 · 기사 수 · 같은 주제 다른 기사 2개)
    function drawGeneral() {
      const bar = ctryBar();
      if (!globalThis.HOT) return [bar, el("p", "empty", tx("loading"))];
      let list = [];
      try { list = hot(ctry); } catch (e) { console.warn("hot-news", e); }
      const ol = el("ol", "rf-list");
      for (const [i, x] of list.entries()) {
        const li0 = el("li");
        const go = li0.appendChild(el("button", "rf-go"));
        go.type = "button";
        go.append(el("span", "rf-rank", String(i + 1)), card(x.item, false, true));     // 제목은 중요 제목 번역(MyMemory 우선)
        go.addEventListener("click", () => { toggle(false); openItem(x.item, true); });
        const meta = li0.appendChild(el("div", "rf-meta"));
        for (const k of x.chips) meta.append(el("span", "rf-theme", k));
        meta.append(`${tx("genMeta")(x.n, x.srcs)} · ${tx("first")(ago(x.first))}`);
        if (x.more.length) {
          const more = li0.appendChild(el("div", "rf-more"));
          more.append(el("span", null, `${tx("genMore")}:`));
          for (const m of x.more) {
            const b = more.appendChild(el("button", null, m.title));
            b.type = "button"; b.title = m.title;
            b.addEventListener("click", () => { toggle(false); openItem(m, true); });
          }
        }
        ol.append(li0);
      }
      const few = list.length && (list.length < 5 || list.some(x => x.n < 5)) ? el("p", "rf-note", tx("genFew")) : null;
      return [bar, list.length ? ol : el("p", "empty", tx("genEmpty")), few, el("p", "rf-note", tx("genNote"))].filter(Boolean);
    }
    function place() {                                  // 위쪽 머리글 바로 아래, 버튼 근처(화면 밖으로 안 나가게)
      const top = Math.max(8, document.querySelector("header").getBoundingClientRect().bottom + 4);
      pop.style.top = `${top}px`;
      // 실제로 보이는 높이로(휴대폰 100vh 는 주소창이 숨은 높이라 맨 아래 안내문이 가려졌음)
      pop.style.maxHeight = `${Math.max(160, Math.min(640, window.innerHeight - top - 12))}px`;
      if (isPhone()) { pop.style.left = "8px"; pop.style.right = "8px"; return; }
      const w = Math.min(460, window.innerWidth - 16), r = btn.getBoundingClientRect();
      pop.style.right = "auto";
      pop.style.left = `${Math.max(8, Math.min(r.left, window.innerWidth - w - 8))}px`;
    }
    async function toggle(open = pop.hidden) {
      pop.hidden = !open;
      btn.setAttribute("aria-expanded", String(open));
      if (!open) return;
      if (!result) { pop.replaceChildren(el("p", "empty", tx("loading"))); place(); }
      const had = base;
      setTimeout(() => { draw(); (pop.querySelector(".rf-go") || pop).focus({ preventScroll: true }); }, 0);   // 버튼 눌림 표시가 먼저 그려지게 + 키보드는 첫 항목으로
      await loadBase();
      if (base !== had) draw();                         // 평소 기준을 받았으면 다시(관심 배수 반영)
    }
    btn.addEventListener("click", () => toggle());
    document.addEventListener("keydown", e => { if (e.key === "Escape" && !pop.hidden) { toggle(false); btn.focus(); } });
    document.addEventListener("pointerdown", e => { if (!pop.hidden && !pop.contains(e.target) && !btn.contains(e.target)) toggle(false); });
    window.addEventListener("resize", () => { if (!pop.hidden) place(); });

    // ════════════════════ [AI 판단 결과] 탭 ════════════════════
    // 여기서는 탭 단추와 빈 칸(#reflect)만 만듦. 내용은 ai-verdict.js(AI 예측 결과)·ai-future.js(향후 예측)가 채움.
    // 2026-12-21 사용자 요청 "예전 방식을 제거": 뉴스 규칙으로 만들던 "시세별 규칙상 기울기"·채점 기록 화면을 뺌.
    //   서버 기록(rf_daily·rf_forecasts)은 그대로 — rf_daily 는 위 TOP5 와 아침 AI 예측이 계속 씀.
    const TAB = { ko: "AI 판단 결과", en: "AI calls", ja: "AI判断結果" };
    for (const k of Object.keys(TAB)) if (T[k]) T[k].tabReflect = TAB[k];

    const tabBtn = el("button", null, TAB[LANG] || TAB.ko);
    tabBtn.id = "tabReflect"; tabBtn.type = "button"; tabBtn.dataset.i18n = "tabReflect";
    tabBtn.setAttribute("role", "tab"); tabBtn.setAttribute("aria-controls", "reflect"); tabBtn.setAttribute("aria-selected", "false");
    $("tabMarket").after(tabBtn);
    const panel = el("section");
    panel.id = "reflect"; panel.setAttribute("role", "tabpanel"); panel.setAttribute("aria-labelledby", "tabReflect");
    $("side").append(panel);

    // 옆 칸 탭 바꾸기를 감쌈: 원래 함수가 뉴스·시세 선택 표시를 정한 뒤, 반영 탭이면 바로잡음. 마지막 탭 기억은 따로(원래 코드가 시작할 때 "뉴스"로 덮어써서)
    const baseShow = showTab;
    showTab = function (tab, symbol) {
      // 휴대폰: 반영 탭은 지도 높이(60vh↔40vh)가 달라 탭 줄이 위아래로 튐 → 바꾸기 전 위치로 맞춤(사파리는 스크롤 고정이 없음)
      const keep = isPhone() && !symbol ? tabBtn.getBoundingClientRect().top : null;
      baseShow.call(this, tab, symbol);
      const on = tab === "reflect";
      $("tabNews").setAttribute("aria-selected", String(tab === "news"));
      tabBtn.setAttribute("aria-selected", String(on));
      local.set("reflectTab", on);
      if (keep != null) { const dy = tabBtn.getBoundingClientRect().top - keep; if (dy) window.scrollBy(0, dy); }
      if (on) { if (!$("filterPanel").hidden) toggleFilter(false); }
      requestAnimationFrame(() => { try { map?.resize(); } catch { /* 지도 준비 전 */ } });   // 옆 칸 폭이 바뀌면 지구본 크기도 다시
    };
    tabBtn.addEventListener("click", () => showTab("reflect"));

    // 소식을 새로 받거나(5분마다) 언어를 바꾸면: TOP5 칸이 열려 있을 때 다시
    const baseRender = render;
    render = function () { baseRender.apply(this, arguments); if (!pop.hidden) draw(); };
    if (local.get("reflectTab", false)) showTab("reflect");   // 마지막에 반영 탭을 보고 있었으면 다시(위 준비가 다 끝난 뒤에)

    const css = document.createElement("style");
    css.textContent = `
.rf-pop { position: fixed; z-index: 20; width: min(460px, calc(100vw - 16px)); overflow-y: auto; overscroll-behavior: contain;
  background: var(--panel); border: 1px solid var(--line); border-radius: 12px; box-shadow: 0 10px 32px rgba(0,0,0,.55); padding: 10px 12px 12px; }
.rf-head { display: flex; align-items: baseline; gap: 8px; padding: 2px 2px 8px; border-bottom: 1px solid var(--line); }
.rf-head strong { font-size: 15px; }
.rf-head span { color: var(--muted); font-size: 12px; flex: 1; }
.rf-x { background: none; border: 0; color: var(--muted); font-size: 20px; line-height: 1; padding: 0 4px; cursor: pointer; }
.rf-list { list-style: none; margin: 0; padding: 0; }
.rf-list > li { border-bottom: 1px solid var(--line); padding: 8px 0; display: grid; gap: 4px; }
.rf-go { display: grid; grid-template-columns: 22px 1fr; gap: 8px; width: 100%; text-align: left; background: none; border: 0; padding: 4px 2px; border-radius: 8px; cursor: pointer; color: inherit; }
.rf-go:hover { background: var(--panel-2); }
.rf-rank { font-size: 18px; font-weight: 800; color: var(--accent); line-height: 1.2; }
.rf-meta, .rf-why, .rf-rel { padding-left: 32px; font-size: 12px; color: var(--muted); line-height: 1.5; }
.rf-theme { display: inline-block; border: 1px solid var(--line); border-radius: 999px; padding: 0 7px; margin-right: 6px; color: var(--text); }
.rf-rel { display: flex; flex-wrap: wrap; gap: 4px; align-items: center; }
.rf-rel button { background: var(--bg); border: 1px solid var(--line); border-radius: 999px; padding: 1px 8px; font-size: 12px; color: var(--text); cursor: pointer; }
.rf-rel button:hover { border-color: var(--accent); }
.rf-note { margin: 10px 2px 0; font-size: 11.5px; color: var(--muted); line-height: 1.5; }
.rf-pop .empty { padding: 16px 4px; }
.rf-tabs { display: flex; gap: 4px; margin: 8px 0 4px; border-bottom: 1px solid var(--line); }
.rf-tab { flex: 1; background: none; border: 0; border-bottom: 2px solid transparent; padding: 6px 4px; font-size: 13px; font-weight: 700; color: var(--muted); cursor: pointer; }
.rf-tab.on { color: var(--text); border-bottom-color: var(--accent); }
.rf-ctry { display: flex; gap: 6px; margin: 8px 0 2px; }
.rf-ctry button { background: var(--bg); border: 1px solid var(--line); border-radius: 999px; padding: 3px 12px; font-size: 12.5px; color: var(--text); cursor: pointer; }
.rf-ctry button.on { border-color: var(--accent); background: var(--panel-2); font-weight: 700; }
.rf-more { padding-left: 32px; font-size: 12px; color: var(--muted); display: grid; gap: 2px; min-width: 0; }
.rf-more button { background: none; border: 0; padding: 0; text-align: left; color: var(--text); font-size: 12px; cursor: pointer; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 100%; }
.rf-more button:hover { text-decoration: underline; }
/* 반영 탭: 이 탭일 때만 옆 칸을 넓히고(넓은 화면 절반, 중간 55%) 휴대폰은 지도 높이를 줄임(사용자 결정 2026-10-11) */
#side:not([data-tab="reflect"]) #reflect { display: none; }
#side[data-tab="reflect"] > :not(.side-top):not(#reflect) { display: none !important; }
#side[data-tab="reflect"] #filterBtn { display: none; }
#reflect { overflow-y: auto; flex: 1; padding: 4px 12px 16px; }
/* 2026-11-17 사용자 요청: 뉴스·시세 탭도 반영 탭처럼 옆 칸을 넓게(넓은 화면 절반, 중간 55%). 휴대폰은 그대로 */
@media (min-width: 1024px) { #side { width: 50%; } }
@media (min-width: 768px) and (max-width: 1023px) { #side { width: 55%; } }
@media (max-width: 767px) { #reflect { overflow: visible; } main:has(#side[data-tab="reflect"]) #map { height: 40vh; } }`;
    document.head.append(css);
    requestAnimationFrame(() => { try { map?.resize(); } catch { /* 지도 준비 전 */ } });   // 옆 칸 폭이 넓어졌으니 지구본 크기도 다시
  }
})();
