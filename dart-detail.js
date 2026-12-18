// 중요 공시 자세히 보기 (2026-12-18 사용자 "시세 탭 중요 공시를 누르면 경제 뉴스 쪽으로 넘어감 → 그 공시가 나오게, 회사 간단한 정보도")
// - list-sort.js 가 불러옴. index.html·dart-key.js 는 안 고침(dart-key.js 는 서버 ledger 함수와 글자까지 같은 복사본이라).
// - 예전: 공시 줄을 누르면 뉴스 탭으로 바뀌고 지도 위 여의도에 작은 창만 떠서(요약 창에 가리기도 함) 무엇이 열렸는지 안 보였음.
// - 이제: 시세 탭 그대로, 오른쪽에 "공시 자세히" 칸 — 공시 제목·원문 링크·이 공시 뒤 주가 · 🏢 회사(시장·종목코드·시가총액·주가 흐름)
//   · 이 회사 최근 공시(장부 lg_events) · 이 회사 관련 뉴스(화면에 받은 기사) · [🗺 지도에서 보기](예전 동작).
// - 새로 받는 표 없음: lg_events·ev_returns·ev_stats·stk_items·stk_daily(모두 회원 읽기 가능), 당일 시세는 LIVEQ(운영자만).
(function () {
  if (typeof document === "undefined" || typeof db === "undefined") return;
  const E = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  const won = v => v == null ? "–" : Math.round(v).toLocaleString();
  const big = v => { if (v == null) return "–"; const j = v / 1e12; if (j >= 1) return `${j.toFixed(j >= 10 ? 1 : 2)}조 원`; return `${Math.round(v / 1e8).toLocaleString()}억 원`; };
  const pct = v => v == null || !isFinite(v) ? "–" : `${v > 0 ? "▲" : v < 0 ? "▼" : ""}${Math.abs(v).toFixed(1)}%`;
  const cl = v => v > 0 ? "up" : v < 0 ? "down" : "flat";
  const strip = s => String(s || "").replace(/^\((유가|코스닥|코넥스|기타)\)\s*/, "").trim();
  const MKT = { KOSPI: "코스피(유가증권시장)", KOSDAQ: "코스닥" };

  // ── 패널 ──
  let box = null, cur = null, seq = 0;
  function shell() {
    if (box) return box;
    box = E("aside", "dkd"); box.id = "dkDetail"; box.hidden = true; box.setAttribute("role", "dialog"); box.setAttribute("aria-label", "공시 자세히");
    document.body.append(box);
    document.addEventListener("keydown", e => { if (e.key === "Escape" && !box.hidden) close(); });
    return box;
  }
  function close() { if (box) box.hidden = true; cur = null; }

  // ── 같은 회사인지(제목 속 회사 이름) ──
  const HANGUL = /[가-힣]/;
  const JOSA = /^(은|는|이|가|을|를|의|에|와|과|도|로|으로|만|측|,|·|\s|\)|"|'|…|$)/;
  function mentions(title, name) {
    if (!name || name.length < 2) return false;
    let i = title.indexOf(name);
    while (i >= 0) {
      const before = title[i - 1] || " ", after = title.slice(i + name.length);
      if (!(HANGUL.test(before) && HANGUL.test(name[0])) && (!HANGUL.test(after[0] || "") || JOSA.test(after))) return true;
      i = title.indexOf(name, i + 1);
    }
    return false;
  }

  async function findCode(it, company) {
    const tries = [
      db.from("lg_events").select("code").eq("url", it.url).limit(1),
      db.from("ev_returns").select("code").eq("url", it.url).limit(1),
      db.from("lg_events").select("code").eq("company", company).neq("code", "").order("day", { ascending: false }).limit(1),
      db.from("ev_returns").select("code").eq("name", company).not("code", "is", null).order("ev_day", { ascending: false }).limit(1),
      db.from("stk_items").select("code").eq("name", company).limit(1),
      db.from("dart_corps").select("code:stock_code").eq("corp_name", company).order("seen_at", { ascending: false }).limit(1),   // 표가 없으면 그냥 null
    ];
    const got = await Promise.all(tries.map(q => q.then(r => r.data?.[0]?.code || null, () => null)));
    return got.find(c => c && /^\d{6}$/.test(c)) || got.find(Boolean) || null;
  }

  async function open(it, d, typeName) {
    shell();
    const my = ++seq; cur = it;
    const company = strip(d?.company || it.title.split(" - ")[0]);
    const market = d?.market || (/^\(코스닥\)/.test(it.title) ? "KOSDAQ" : "KOSPI");
    const report = d?.report || it.title.split(" - ").slice(1).join(" - ");
    box.replaceChildren();
    const head = box.appendChild(E("div", "dkd-head"));
    const x = head.appendChild(E("button", "dkd-x", "✕")); x.type = "button"; x.title = "닫기 (Esc)"; x.addEventListener("click", close);
    head.append(E("span", "dkd-kicker", "📌 중요 공시 자세히"));
    const body = box.appendChild(E("div", "dkd-body"));

    // ① 공시
    const f = body.appendChild(E("section", "dkd-sec dkd-filing"));
    const t1 = f.appendChild(E("div", "dkd-chips"));
    if (typeName) t1.append(E("span", "dkd-type", typeName));
    if (d?.fix) t1.append(E("span", "dkd-chip", "정정"));
    t1.append(E("span", "dkd-chip", MKT[market] || market));
    f.append(E("h2", "dkd-co", company), E("p", "dkd-rep", report));
    f.append(E("p", "dkd-time", `${typeof ago === "function" ? ago(it._t) : ""} · ${typeof kst === "function" ? kst(it._t) : ""} · 금융감독원 DART`));
    const acts = f.appendChild(E("div", "dkd-acts"));
    const a = acts.appendChild(E("a", "dkd-btn main", "📄 공시 원문 보기 (DART)")); a.href = it.url; a.target = "_blank"; a.rel = "noopener noreferrer";
    const mapB = acts.appendChild(E("button", "dkd-btn", "🗺 지도에서 보기")); mapB.type = "button";
    mapB.addEventListener("click", () => { close(); try { showTab("news"); openItem(it, true); } catch (e) { console.warn("dart-detail", e); } });
    if (globalThis.QUOKKA?.askAbout) {
      const q = acts.appendChild(E("button", "dkd-btn", "🐾 쿼카에게 묻기")); q.type = "button";
      q.addEventListener("click", () => QUOKKA.askAbout(`이 공시가 무슨 뜻인지 쉽게 설명하고, 이 회사와 과거 같은 종류 공시 뒤 주가는 어땠는지 알려 줘: ${company} ${report}`, `${company} - ${report} (${MKT[market] || market}, DART 공시)`));
    }
    const thisRet = f.appendChild(E("div", "dkd-ret"));

    // ② 회사 · ③ 최근 공시 · ④ 관련 뉴스 — 칸을 먼저 만들고 채움
    const co = body.appendChild(E("section", "dkd-sec"));
    co.append(E("h3", null, "🏢 회사 정보"), E("p", "dkd-load", "불러오는 중…"));
    const fl = body.appendChild(E("section", "dkd-sec"));
    fl.append(E("h3", null, "📋 이 회사 최근 중요 공시"), E("p", "dkd-load", "불러오는 중…"));
    const nw = body.appendChild(E("section", "dkd-sec"));
    nw.append(E("h3", null, "📰 이 회사가 나온 뉴스"));
    body.append(E("p", "dkd-note", "공시·주가는 공공 자료(금융감독원 DART·금융위원회)로 계산한 참고 정보예요. 좋고 나쁨을 판단하거나 매매를 권하지 않아요."));
    box.hidden = false;
    box.scrollTop = 0;

    // ④ 관련 뉴스(화면에 받은 기사, DART 빼고)
    const news = (typeof items !== "undefined" ? items : []).filter(n => n.source_name !== "DART 공시" && !/dart\.fss\.or\.kr/.test(n.url || "") && mentions(n.title || "", company)).slice(0, 8);
    if (news.length) {
      const ul = nw.appendChild(E("ul", "dkd-news"));
      for (const n of news) {
        const li = ul.appendChild(E("li"));
        const b = li.appendChild(E("button", null)); b.type = "button";
        b.append(E("b", null, n.title), E("small", null, `${n.source_name || ""} · ${typeof ago === "function" ? ago(n._t) : ""}`));
        b.addEventListener("click", () => { close(); try { showTab("news"); openItem(n, true); } catch (e) { console.warn(e); } });
      }
    } else nw.append(E("p", "dkd-empty", `불러온 기간(${typeof rangeLabel === "function" ? rangeLabel() : "최근 며칠"}) 뉴스에 "${company}" 이(가) 나온 기사는 없어요.`));

    try {
      const code = await findCode(it, company);
      if (my !== seq) return;
      const [ret, st, evs, item, daily, corp] = await Promise.all([
        db.from("ev_returns").select("r1,m1,r5,m5,r20,m20,base_d,base_close").eq("url", it.url).limit(1).then(r => r.data?.[0] || null, () => null),
        d?.type ? db.from("ev_stats").select("h,n,med_ab,up_pct").eq("type", d.type).then(r => r.data || [], () => []) : Promise.resolve([]),
        db.from("lg_events").select("url,day,type,fix,report").eq("company", company).order("day", { ascending: false }).limit(12).then(r => r.data || [], () => []),
        code ? db.from("stk_items").select("code,name,market,mcap,rank,active").eq("code", code).limit(1).then(r => r.data?.[0] || null, () => null) : Promise.resolve(null),
        code ? db.from("stk_daily").select("d,close,chg,mcap").eq("code", code).order("d", { ascending: false }).limit(260).then(r => (r.data || []).reverse(), () => []) : Promise.resolve([]),
        loadCorp(company, code),
      ]);
      if (my !== seq) return;

      // ① 이 공시 뒤 주가 + 같은 종류 과거 평균
      thisRet.replaceChildren();
      const hz = [[1, "다음날"], [5, "5거래일"], [20, "20거래일"]];
      if (ret && hz.some(([h]) => ret[`r${h}`] != null)) {
        const line = thisRet.appendChild(E("p", "dkd-line"));
        line.append(E("b", null, "이 공시 뒤 주가 "));
        hz.forEach(([h, l]) => { const r = ret[`r${h}`], m = ret[`m${h}`]; if (r == null) return; line.append(`${l} `, E("span", cl(r), pct(r))); if (m != null) line.append(E("small", null, ` (시장 대비 ${pct(r - m)})`)); line.append("  "); });
      } else thisRet.append(E("p", "dkd-line dim", "이 공시 뒤 주가는 다음 영업일 오후부터 계산돼요."));
      const s5 = st.find(r => r.h === 5), s1 = st.find(r => r.h === 1);
      if (s5 || s1) {
        const line = thisRet.appendChild(E("p", "dkd-line" + ((s5 || s1).n < 30 ? " dim" : "")));
        line.append(E("b", null, `과거 같은 종류(${typeName || d.type}) 공시 뒤 `));
        if (s1) line.append(`다음날 시장 대비 중간값 `, E("span", cl(+s1.med_ab), pct(+s1.med_ab)), "  ");
        if (s5) line.append(`5거래일 `, E("span", cl(+s5.med_ab), pct(+s5.med_ab)), ` · ${(s5 || s1).n.toLocaleString()}건${(s5 || s1).n < 30 ? " (표본 적음)" : ""}`);
      }

      // ② 회사
      co.replaceChildren(E("h3", null, "🏢 회사 정보"));
      if (corp?.info_status === "ok") co.append(profile(corp));
      const g = co.appendChild(E("div", "dkd-grid"));
      const cell = (k, v, c) => { const b = g.appendChild(E("div", "dkd-cell")); b.append(E("small", null, k), E("b", c || null, v)); };
      cell("시장", MKT[item?.market || market] || market);
      cell("종목코드", code || "–");
      if (item) {
        cell("시가총액", big(daily.at(-1)?.mcap || item.mcap));
        if (item.rank) cell("시가총액 순위", `${item.rank}위${item.active === false ? " (예전)" : ""}`);
      }
      const last = daily.at(-1);
      if (last) {
        const live = code && globalThis.LIVEQ?.get ? LIVEQ.get(code) : null;
        const liveNew = live && live.price && String(live.ts || "").slice(0, 10) > last.d;
        cell(liveNew ? "📡 당일 시세" : `종가 (${last.d.slice(5).replace("-", "/")})`, `${won(liveNew ? live.price : last.close)}원`);
        const chgP = liveNew ? live.pct : (daily.length > 1 ? (last.close / daily.at(-2).close - 1) * 100 : null);
        cell(liveNew ? "전일 대비" : "하루", pct(chgP), cl(chgP));
        const back = n => daily.length > n ? (last.close / daily[daily.length - 1 - n].close - 1) * 100 : null;
        cell("1달 (약 21거래일)", pct(back(21)), cl(back(21)));
        cell("1년", pct(back(Math.min(daily.length - 1, 245))), cl(back(Math.min(daily.length - 1, 245))));
        const cs = daily.map(r => r.close), lo = Math.min(...cs), hi = Math.max(...cs);
        cell("1년 중 위치", hi > lo ? `${Math.round((last.close - lo) / (hi - lo) * 100)}% (최저 0 · 최고 100)` : "–");
        co.append(spark(daily));
      } else {
        co.append(E("p", "dkd-empty", code
          ? "주가 그래프는 시가총액 상위 200 종목만 받아 두고 있어요. 아래 네이버 증권에서 볼 수 있어요."
          : "아직 종목코드를 못 찾았어요(새로 나온 공시는 다음 영업일 오후에 이어져요)."));
        if (ret?.base_close) co.append(E("p", "dkd-line dim", `공시 전 마지막 종가 ${won(ret.base_close)}원 (${ret.base_d})`));
      }
      if (code) {
        const l = co.appendChild(E("div", "dkd-acts"));
        const n1 = l.appendChild(E("a", "dkd-btn", "네이버 증권 ↗")); n1.href = `https://finance.naver.com/item/main.naver?code=${encodeURIComponent(code)}`; n1.target = "_blank"; n1.rel = "noopener noreferrer";
      }

      // ③ 최근 중요 공시(장부, 최근 것부터)
      fl.replaceChildren(E("h3", null, "📋 이 회사 최근 중요 공시"));
      const list = evs.filter(r => r.url !== it.url);
      if (!list.length) fl.append(E("p", "dkd-empty", "장부(2026-10-20부터)에 이 회사의 다른 중요 공시는 없어요."));
      else {
        const rmap = new Map();
        try { const { data } = await db.from("ev_returns").select("url,r5,m5").in("url", list.map(r => r.url)); for (const r of data || []) rmap.set(r.url, r); } catch { /* 없으면 숫자 빼고 */ }
        if (my !== seq) return;
        const ul = fl.appendChild(E("ul", "dkd-fl"));
        for (const r of list.slice(0, 10)) {
          const li = ul.appendChild(E("li"));
          const aa = li.appendChild(E("a", null)); aa.href = r.url; aa.target = "_blank"; aa.rel = "noopener noreferrer";
          aa.append(E("span", "dkd-d", r.day.slice(2).replaceAll("-", ".")), E("span", "dkd-rt", `${r.report}${r.fix ? " (정정)" : ""}`));
          const rr = rmap.get(r.url);
          if (rr?.r5 != null && rr.m5 != null) aa.append(E("span", `dkd-r ${cl(rr.r5 - rr.m5)}`, `5일 시장 대비 ${pct(rr.r5 - rr.m5)}`));
        }
      }
    } catch (e) {
      if (my === seq) co.replaceChildren(E("h3", null, "🏢 회사 정보"), E("p", "dkd-empty", `불러오지 못했어요: ${e.message || e}`));
    }
  }

  // 기업 개요(dart_corps — 금융감독원 OpenDART 기업개황, 함수 dart-corp 가 20분마다 채움). 표가 없거나 아직 안 받았으면 null
  async function loadCorp(company, code) {
    try {
      const cols = "corp_name,corp_name_full,corp_name_eng,ceo_nm,induty_code,induty_nm,est_dt,acc_mt,hm_url,adres,info_status";
      let { data } = code ? await db.from("dart_corps").select(cols).eq("stock_code", code).limit(1) : { data: null };
      if (!data?.length) ({ data } = await db.from("dart_corps").select(cols).eq("corp_name", company).limit(1));
      return data?.[0] || null;
    } catch { return null; }
  }
  function profile(c) {
    const box = E("div", "dkd-prof");
    const nm = box.appendChild(E("div", "dkd-prof-name"));
    nm.append(E("b", null, c.corp_name_full || c.corp_name));
    if (c.corp_name_eng) nm.append(E("small", null, c.corp_name_eng));
    const rows = [];
    if (c.induty_nm || c.induty_code) rows.push(["업종", c.induty_nm ? `${c.induty_nm}` : `업종 코드 ${c.induty_code}`, c.induty_code ? `한국표준산업분류 ${c.induty_code}` : null]);
    if (c.ceo_nm) rows.push(["대표", c.ceo_nm]);
    if (c.est_dt) { const y = +c.est_dt.slice(0, 4), age = new Date().getFullYear() - y; rows.push(["설립", `${c.est_dt.slice(0, 4)}.${c.est_dt.slice(4, 6)}.${c.est_dt.slice(6, 8)}`, age > 0 ? `${age}년째` : null]); }
    if (c.acc_mt) rows.push(["결산", `${c.acc_mt}월`]);
    if (c.adres) rows.push(["본사", c.adres.split(" ").slice(0, 3).join(" "), c.adres]);
    const dl = box.appendChild(E("dl", "dkd-prof-dl"));
    for (const [k, v, tip] of rows) { const dt = E("dt", null, k), dd = E("dd", null, v); if (tip) dd.title = tip; dl.append(dt, dd); }
    if (c.hm_url) { const a = box.appendChild(E("a", "dkd-btn", `🌐 회사 홈페이지 ↗`)); a.href = c.hm_url; a.target = "_blank"; a.rel = "noopener noreferrer"; a.title = c.hm_url; }
    box.append(E("small", "dkd-prof-src", "기업 개요: 금융감독원 OpenDART 기업개황 · 업종은 한국표준산업분류(대략)"));
    return box;
  }

  function spark(daily) {
    const W = 320, H = 70, cs = daily.map(r => r.close), lo = Math.min(...cs), hi = Math.max(...cs);
    const ns = "http://www.w3.org/2000/svg", svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`); svg.setAttribute("class", "dkd-spark"); svg.setAttribute("preserveAspectRatio", "none");
    const pts = cs.map((c, i) => `${(i / Math.max(1, cs.length - 1) * W).toFixed(1)},${(H - 4 - (hi > lo ? (c - lo) / (hi - lo) : .5) * (H - 8)).toFixed(1)}`).join(" ");
    const p = document.createElementNS(ns, "polyline"); p.setAttribute("points", pts); p.setAttribute("fill", "none"); p.setAttribute("stroke-width", "2");
    p.setAttribute("class", cs.at(-1) >= cs[0] ? "up" : "down"); svg.append(p);
    const wrap = E("div", "dkd-sparkw"); wrap.append(svg, E("small", null, `최근 ${daily.length}거래일 종가 · ${daily[0].d} ~ ${daily.at(-1).d}`));
    return wrap;
  }

  // ── 시세 탭 중요 공시 줄을 누르면(예전엔 뉴스 탭으로 넘어감) 이 칸을 엶 ──
  document.addEventListener("click", e => {
    const b = e.target.closest?.("#market .dk-list li > button:not(.qk-ask)");
    if (!b) return;
    const it = (typeof items !== "undefined" ? items : []).find(n => n.title === b.title);
    if (!it) return;                                            // 못 찾으면 예전대로
    e.stopPropagation(); e.preventDefault();
    let d = null; try { d = globalThis.DARTKEY?.classify(it); } catch { /* 없음 */ }
    open(it, d, b.querySelector(".dk-type")?.textContent || null);
  }, true);

  globalThis.DARTDETAIL = { open, close };

  const css = E("style");
  css.textContent = `
.dkd { position: fixed; z-index: 60; top: 64px; right: 12px; bottom: 12px; width: min(520px, calc(100vw - 24px)); overflow-y: auto; background: var(--panel); color: var(--text);
  border: 1px solid var(--line); border-left: 5px solid #f59e0b; border-radius: 14px; box-shadow: 0 18px 50px rgba(0,0,0,.45); }
.dkd[hidden] { display: none !important; }
.dkd-head { position: sticky; top: 0; z-index: 1; display: flex; align-items: center; gap: 8px; padding: 10px 12px; background: var(--panel); border-bottom: 1px solid var(--line); }
.dkd-kicker { font-weight: 800; font-size: 14px; color: #f59e0b; } .dkd-x { order: 2; margin-left: auto; font: inherit; font-size: 15px; border: 1px solid var(--line); background: var(--panel-2); color: var(--text); border-radius: 8px; padding: 4px 10px; cursor: pointer; }
.dkd-body { padding: 12px 14px 18px; display: grid; gap: 12px; }
.dkd-sec { border: 1px solid var(--line); border-radius: 12px; padding: 12px; background: var(--panel-2); display: grid; gap: 8px; }
.dkd-sec h3 { margin: 0; font-size: 15.5px; }
.dkd-filing { border-color: color-mix(in srgb, #f59e0b 55%, var(--line)); background: color-mix(in srgb, #f59e0b 8%, var(--panel-2)); }
.dkd-chips { display: flex; flex-wrap: wrap; gap: 6px; } .dkd-type { font-size: 12.5px; font-weight: 800; padding: 3px 10px; border-radius: 999px; background: #f59e0b; color: #1f1300; }
.dkd-chip { font-size: 12px; padding: 3px 9px; border-radius: 999px; border: 1px solid var(--line); color: var(--muted); }
.dkd-co { margin: 2px 0 0; font-size: 22px; letter-spacing: -.02em; } .dkd-rep { margin: 0; font-size: 15px; line-height: 1.5; font-weight: 600; } .dkd-time { margin: 0; color: var(--muted); font-size: 12.5px; }
.dkd-acts { display: flex; flex-wrap: wrap; gap: 6px; }
.dkd-btn { font: inherit; font-size: 13px; font-weight: 700; padding: 7px 12px; border-radius: 10px; border: 1px solid var(--line); background: var(--bg); color: var(--text); cursor: pointer; text-decoration: none; }
.dkd-btn.main { background: #f59e0b; border-color: #f59e0b; color: #1f1300; }
.dkd-line { margin: 0; font-size: 13.5px; line-height: 1.6; } .dkd-line.dim, .dkd-empty, .dkd-load { color: var(--muted); } .dkd-empty, .dkd-load { margin: 0; font-size: 13px; line-height: 1.55; }
.dkd .up { color: var(--up); } .dkd .down { color: var(--down); } .dkd .flat { color: var(--muted); }
.dkd-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)); gap: 6px; }
.dkd-cell { display: grid; gap: 2px; padding: 8px 10px; border-radius: 10px; background: var(--bg); border: 1px solid var(--line); } .dkd-cell small { color: var(--muted); font-size: 11.5px; } .dkd-cell b { font-size: 15.5px; font-variant-numeric: tabular-nums; }
.dkd-prof { display: grid; gap: 8px; padding: 10px 12px; border-radius: 10px; background: var(--bg); border: 1px solid color-mix(in srgb, #38bdf8 45%, var(--line)); border-left: 4px solid #38bdf8; }
.dkd-prof-name { display: grid; gap: 1px; } .dkd-prof-name b { font-size: 16px; } .dkd-prof-name small { color: var(--muted); font-size: 11.5px; letter-spacing: .02em; }
.dkd-prof-dl { display: grid; grid-template-columns: 44px minmax(0, 1fr); gap: 4px 10px; margin: 0; font-size: 13.5px; } .dkd-prof-dl dt { color: var(--muted); } .dkd-prof-dl dd { margin: 0; font-weight: 600; }
.dkd-prof .dkd-btn { justify-self: start; } .dkd-prof-src { color: var(--muted); font-size: 11px; }
.dkd-sparkw { display: grid; gap: 2px; } .dkd-spark { width: 100%; height: 70px; } .dkd-spark polyline.up { stroke: var(--up); } .dkd-spark polyline.down { stroke: var(--down); } .dkd-sparkw small { color: var(--muted); font-size: 11.5px; }
.dkd-fl, .dkd-news { list-style: none; margin: 0; padding: 0; display: grid; gap: 5px; }
.dkd-fl a { display: grid; grid-template-columns: 70px minmax(0, 1fr); gap: 2px 8px; padding: 7px 9px; border-radius: 9px; background: var(--bg); border: 1px solid var(--line); color: var(--text); text-decoration: none; font-size: 13px; }
.dkd-fl .dkd-d { color: var(--muted); font-variant-numeric: tabular-nums; } .dkd-fl .dkd-r { grid-column: 2; font-size: 12px; }
.dkd-news button { width: 100%; text-align: left; font: inherit; display: grid; gap: 2px; padding: 8px 10px; border-radius: 9px; background: var(--bg); border: 1px solid var(--line); color: var(--text); cursor: pointer; }
.dkd-news b { font-size: 13.5px; line-height: 1.45; } .dkd-news small { color: var(--muted); font-size: 11.5px; }
.dkd-fl a:hover, .dkd-news button:hover { border-color: #f59e0b; }
.dkd-note { margin: 0; font-size: 12px; color: var(--muted); line-height: 1.55; }
#market .dk-list li > button:not(.qk-ask) { cursor: pointer; }
@media (max-width: 767px) { .dkd { top: auto; left: 0; right: 0; bottom: 0; width: auto; max-height: 86vh; border-radius: 16px 16px 0 0; border-left-width: 1px; border-top: 5px solid #f59e0b; } .dkd-co { font-size: 19px; } }`;
  document.head.append(css);
})();
