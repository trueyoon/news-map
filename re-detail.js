// 단지·건물 상세 화면과 [통계] 탭의 "매매" 표시 + 보기 쉬운 그래프·거래 기록 (2026-12-17 사용자 "전세인지 매매인지 글자가 있어야", "그래프·거래 기록 가독성")
// - re-impact.js 가 불러옴(real-estate.html 수정 없음). 상세 화면은 re:detail 알림으로 꾸미고, 그래프는 전역 drawScatter 를 바꿔 끼움(층 보기는 원래 것 + 밝은 색)
// - 이 화면들의 거래는 전부 매매(국토부 매매 실거래). 매매 = 금색(검색 탭·집 비교와 같은 약속, 전세 = 청록)
// ⚠️ 정규식에 (?<= (?<! 금지(옛 아이폰).
(() => {
  if (typeof drawScatter !== "function" || typeof openPlace !== "function" || typeof mk !== "function") return;
  const badge = (j = false) => el("span", `rd-sale${j ? " jeon" : ""}`, j ? "전세" : "매매");
  const SVGNS = "http://www.w3.org/2000/svg";
  const kindOfColor = c => Object.keys(KIND).find(k => KIND[k].color === c) || "apt";

  // ── 그래프: 점 = 거래(최근 12개월은 진하게), 금색 선 = 석 달마다 중간값 ──
  const base = drawScatter;
  drawScatter = function (box, rows, color, ...rest) {
    const floor = detailMode === "floor", kind = kindOfColor(color), panel = box.closest(".panel") || box.parentElement;
    titles(panel, floor);
    if (redrawJ) redrawJ();                               // 칸 너비가 바뀌면 전세 그래프도
    if (panel?.hidden) return;
    if (floor) return base.call(this, box, rows, `var(--rd-${kind})`, ...rest);
    try { priceChart(box, rows, kind, panel); } catch (e) { console.warn("re-detail", e); base.call(this, box, rows, color, ...rest); }
  };
  function titles(panel, floor) {
    const h3 = panel?.querySelector(".panel-head h3");
    if (!h3) return;
    const size = (h3.textContent.match(/ · 전용 .+$/) || [""])[0];
    h3.textContent = `${floor ? "층별 거래" : "한 평(3.3㎡)당 가격"}${size}`;
    if (!panel.querySelector(".rd-sale")) h3.before(badge());
    const b = [...panel.querySelectorAll(".seg button")].find(x => x.dataset.v === "price"); if (b) b.textContent = "가격";
  }
  const med = v => { const s = [...v].sort((a, b) => a - b), m = (s.length - 1) / 2; return (s[Math.floor(m)] + s[Math.ceil(m)]) / 2; };
  /** 석 달(전세는 한 달)마다 중간값 — 2건 이상인 칸만, 3곳 이상일 때만 선을 그림 */
  function quarters(pts, size = 3) {
    const m = new Map();
    for (const q of pts) { const d = new Date(q.t), k = Math.floor((d.getUTCFullYear() * 12 + d.getUTCMonth()) / size); (m.get(k) || m.set(k, []).get(k)).push(q); }
    const out = [...m].filter(([, v]) => v.length >= 2).sort((a, b) => a[0] - b[0]).map(([k, v]) => ({ k, n: v.length, t: v.reduce((s, q) => s + q.t, 0) / v.length, v: med(v.map(q => q.v)) }));
    return out.length >= 3 ? out : [];
  }
  /** j: 전세(줄 모양은 매매와 같게 price = 보증금) */
  function priceChart(box, rows, kind, panel, j = false) {
    const what = j ? "전세" : "매매";
    box.replaceChildren();
    const key = panel?.querySelector(".key");
    if (!rows.length) { if (key) key.textContent = ""; return box.append(el("p", "empty", j ? "최근 12개월 신규 전세 계약이 없어요." : "그릴 매매 거래가 없어요.")); }
    const cut = Date.now() - 365 * 86400e3;
    const pts = rows.map(r => ({ t: Date.parse(r.deal_date), v: (r.price / r.excl_area) * PYEONG, r })).sort((a, b) => a.t - b.t);
    const W = Math.max(280, box.clientWidth || 340), H = W >= 700 ? 340 : W >= 420 ? 290 : 240, L = 58, R = 14, T = 26, B = 26;
    const t0 = pts[0].t - 20 * 86400e3, t1 = Math.max(Date.now(), pts.at(-1).t) + 10 * 86400e3, X = t => L + ((t - t0) / (t1 - t0 || 1)) * (W - L - R);
    const vs = pts.map(q => q.v), ticks = niceTicks(Math.min(...vs) * 0.97, Math.max(...vs) * 1.02), lo = ticks[0], hi = ticks.at(-1), Y = v => T + (H - T - B) * (1 - (v - lo) / (hi - lo || 1));
    const svg = mk("svg", { viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": `${what} ${pts.length}건의 한 평당 가격, ${fmtMan(Math.min(...vs))}~${fmtMan(Math.max(...vs))}` });
    svg.style.height = `${H}px`; svg.classList.add("rd-svg"); if (j) svg.classList.add("rd-j");
    const text = (a, s, cls) => { const x = mk("text", a); x.textContent = s; if (cls) x.setAttribute("class", cls); svg.append(x); return x; };
    // 최근 12개월 바탕
    const xc = Math.max(L, X(cut));
    if (pts[0].t < cut) { svg.append(mk("rect", { x: xc, y: T, width: W - R - xc, height: H - T - B, class: "rd-recent" })); text({ x: W - R - 4, y: T - 9, "text-anchor": "end" }, "최근 12개월", "rd-cap"); }
    for (const v of ticks) { svg.append(mk("line", { x1: L, x2: W - R, y1: Y(v), y2: Y(v), class: "rd-grid" })); text({ x: L - 8, y: Y(v) + 4, "text-anchor": "end" }, fmtShort(v)); }
    for (let y = new Date(t0).getUTCFullYear() + 1; Date.UTC(y, 0, 1) <= t1; y++) { const x = X(Date.UTC(y, 0, 1)); svg.append(mk("line", { x1: x, x2: x, y1: T, y2: H - B, class: "rd-year" })); if (x < W - R - 24) text({ x: x + 4, y: H - 8 }, `${y}년`); }
    if (new Date(t0).getUTCFullYear() === new Date(t1).getUTCFullYear()) { text({ x: X(pts[0].t), y: H - 8, "text-anchor": "start" }, shortDate(pts[0].r.deal_date)); text({ x: W - R, y: H - 8, "text-anchor": "end" }, "지금"); }   // 한 해 안의 거래뿐이면 첫 거래 날
    const small = pts.length > 400;
    for (const q of pts) svg.append(mk("circle", { cx: X(q.t), cy: Y(q.v), r: q.t >= cut ? (small ? 3 : 4) : (small ? 2.2 : 3), fill: j ? "var(--rd-jd)" : `var(--rd-${kind})`, "fill-opacity": q.t >= cut ? (small ? 0.55 : pts.length > 150 ? 0.65 : 0.85) : 0.32 }));
    const qs = quarters(pts, j ? 1 : 3);
    if (qs.length) {
      const d = qs.map((q, i) => `${i ? "L" : "M"}${X(q.t).toFixed(1)},${Y(q.v).toFixed(1)}`).join("");
      svg.append(mk("path", { d, class: "rd-halo" }), mk("path", { d, class: "rd-line" }));
      for (const q of qs) svg.append(mk("circle", { cx: X(q.t), cy: Y(q.v), r: 3.4, class: "rd-knot" }));
      const z = qs.at(-1); text({ x: Math.min(X(z.t) + 4, W - R), y: Math.max(T + 12, Y(z.v) - 12), "text-anchor": "end" }, fmtShort(z.v), "rd-last");
    }
    const ring = mk("circle", { r: 7, class: "rd-ring", visibility: "hidden" });
    svg.append(ring); box.append(svg);
    if (key) {
      key.replaceChildren(el("span", `rd-k dot ${j ? "jeon" : kind}`, j ? "전세 계약 하나" : "거래 하나(최근 12개월)"));
      if (pts[0].t < cut) key.append(el("span", `rd-k dot old ${kind}`, "그 전 거래"));
      if (qs.length) key.append(el("span", `rd-k line${j ? " jeon" : ""}`, j ? "한 달마다 중간값" : "석 달마다 중간값"));
      key.append(el("span", "rd-kt", `${j ? "신규 전세만 그렸어요(갱신 계약과 월세는 없음)." : "매매만 그렸어요(취소된 거래는 없음)."} ${/전용/.test(panel.querySelector("h3")?.textContent || "") ? "같은 크기라도 층·향에 따라 차이가 나요." : "여러 크기가 섞여 있으면 위에서 면적 타입을 고르면 더 정확해요."}`));
    }
    const tip = box.appendChild(el("div", `tip rd-tip${j ? " jeon" : ""}`)); tip.hidden = true;
    const move = e => {
      const rc = svg.getBoundingClientRect(), k = W / rc.width, x = (e.clientX - rc.left) * k, y = (e.clientY - rc.top) * k;
      let best = null, bd = 900;
      for (const q of pts) { const dd = (X(q.t) - x) ** 2 + (Y(q.v) - y) ** 2; if (dd < bd) { bd = dd; best = q; } }
      if (!best) { ring.setAttribute("visibility", "hidden"); tip.hidden = true; return; }
      ring.setAttribute("cx", X(best.t)); ring.setAttribute("cy", Y(best.v)); ring.setAttribute("visibility", "visible");
      const r = best.r;
      tip.replaceChildren(el("div", null, `${what} · ${shortDate(r.deal_date)}`), el("b", null, fmtWon(r.price)), el("div", null, `${Math.round(r.excl_area)}㎡ · ${r.floor != null ? floorText(r.floor) : "층 모름"} · 평당 ${fmtMan(best.v)}`));
      tip.hidden = false;
      tip.style.left = `${Math.min(Math.max(0, X(best.t) / k - tip.offsetWidth / 2), rc.width - tip.offsetWidth)}px`;
      tip.style.top = `${Y(best.v) / k > tip.offsetHeight + 16 ? Y(best.v) / k - tip.offsetHeight - 12 : Y(best.v) / k + 14}px`;
    };
    svg.addEventListener("pointermove", move); svg.addEventListener("pointerdown", move);
    svg.addEventListener("pointerleave", e => { if (e.pointerType === "touch") return; ring.setAttribute("visibility", "hidden"); tip.hidden = true; });
  }

  // ── 거래 기록 표 ──
  const floorCell = td => { const s = td?.textContent || ""; if (/^\d+$/.test(s)) td.textContent = `${s}층`; else if (/^B\d+$/.test(s)) td.textContent = `지하 ${s.slice(1)}층`; };
  const perPy = (td, r) => { if (td && r?.excl_area > 0) td.append(el("small", "rd-py", `평당 ${fmtMan(Math.round((r.price / r.excl_area) * PYEONG))}`)); };
  function tableOf(panel, live) {
    const tbody = panel.querySelector("tbody"), counts = new Map();
    if (!tbody || panel.classList.contains("rd-table")) return;
    panel.classList.add("rd-table");
    const h3 = panel.querySelector("h3");
    h3.textContent = "거래 기록"; h3.before(badge());
    panel.querySelector(".panel-head").append(el("span", "rd-sub", "전세는 위의 [전세]를 누르세요"));
    for (const r of live) { const y = r.deal_date.slice(0, 4); counts.set(y, (counts.get(y) || 0) + 1); }
    const th = panel.querySelectorAll("th"); if (th[1]) th[1].textContent = "매매가"; if (th[2]) th[2].textContent = "전용면적";
    let i = 0, year = "";
    const dress = () => {
      for (const tr of [...tbody.children]) {
        if (tr.dataset.rd) continue;
        tr.dataset.rd = "1";
        const td = tr.children, cx = tr.classList.contains("cx"), d = td[0]?.firstChild?.textContent || "";
        // 취소 안 된 줄은 live 와 같은 순서 — 값·날짜가 맞을 때만 평당 값을 붙임
        while (!cx && i < live.length && !(shortDate(live[i].deal_date) === d && fmtWon(live[i].price) === td[1]?.textContent)) { if (shortDate(live[i].deal_date) === d || i + 1 >= live.length) break; i++; }
        const r = !cx && live[i] && shortDate(live[i].deal_date) === d && fmtWon(live[i].price) === td[1]?.textContent ? live[i++] : null;
        if (r) {
          const y = r.deal_date.slice(0, 4);
          if (y !== year) { year = y; const yr = el("tr", "rd-yr"), c = el("td", null, `${y}년`); c.colSpan = 4; c.append(el("small", null, ` 매매 ${counts.get(y).toLocaleString()}건`)); yr.append(c); yr.dataset.rd = "1"; tr.before(yr); }
        }
        perPy(td[1], r); floorCell(td[3]);
      }
    };
    new MutationObserver(dress).observe(tbody, { childList: true });
    dress();
  }
  const RENAME = [["3.3㎡당 중간값 (12개월)", "매매 · 평당 중간값 (12개월)"], ["마지막 거래", "마지막 매매"], ["거래 수", "매매 거래 수"], ["1년 전보다 (3.3㎡당 중간값)", "매매가 1년 전보다 (평당)"]];
  function dressDetail(body, live) {
    if (!body) return;
    for (const l of body.querySelectorAll(".tiles .lbl")) for (const [a, b] of RENAME) if (l.textContent.startsWith(a)) { l.textContent = b + l.textContent.slice(a.length); break; }
    for (const p of body.querySelectorAll(".panel")) if (p.querySelector("button.more") && p.querySelector("tbody")) tableOf(p, live || []);
  }
  // ── [매매 | 전세] (2026-12-17 사용자 "전세기록도 함께"): 최근 12개월 신규 전세(REDATA.rentsOf — 전세가율 카드가 이미 받은 자료) ──
  let mode = "sale", redrawJ = null;                     // 단지를 새로 열면 매매부터, 면적 타입을 바꿀 땐 보던 쪽 그대로
  let lastKey = "";
  function jeonseOf(p, sel, body, live) {
    const chart = body.querySelector(".chart")?.closest(".panel"), table = [...body.querySelectorAll(".panel")].find(x => x.querySelector("button.more") && x.querySelector("tbody"));
    if (!chart || !table || !globalThis.REDATA?.rentsOf) return;
    const key = `${p.kind}|${p.sgg_cd}|${p.umd_nm}|${p.place_key}`;
    if (key !== lastKey) { lastKey = key; mode = "sale"; }
    const bar = el("div", "rd-tabs"), bs = el("button", "sale"), bj = el("button", "jeon"); bar.setAttribute("role", "group"); bar.setAttribute("aria-label", "매매·전세 고르기");
    bs.type = bj.type = "button";
    bs.append(el("b", null, "매매"), el("small", null, `${live.length.toLocaleString()}건 · ${KEEP[p.kind]}`));
    bj.append(el("b", null, "전세"), el("small", null, "불러오는 중…"));
    bar.append(bs, bj); chart.before(bar);
    const jp = el("section", "panel"), head = el("div", "panel-head"), jc = el("div", "chart"), key2 = el("p", "key");
    head.append(badge(true), el("h3", null, `한 평(3.3㎡)당 보증금${sel ? ` · 전용 ${sel.label}` : ""}`)); const kp = el("div", "rd-jk"); jp.append(head, kp, jc, key2);
    const jt = el("section", "panel rd-table rd-jt"), jh = el("div", "panel-head"), wrap = el("div", "table-wrap"), more = el("button", "more", "더 보기"); more.type = "button";
    jh.append(badge(true), el("h3", null, "신규 전세 계약 기록"), el("span", "rd-sub", "최근 12개월 · 갱신·월세 제외"));
    wrap.innerHTML = '<table><thead><tr><th>계약일</th><th class="num">보증금</th><th class="num">전용면적</th><th class="num">층</th></tr></thead><tbody></tbody></table>';
    jt.append(jh, wrap, more);
    table.after(jp, jt);
    let rows = null;
    redrawJ = () => { if (mode === "jeon" && rows && jc.isConnected) priceChart(jc, rows, p.kind, jp, true); };
    const show = () => {
      const j = mode === "jeon";
      bs.setAttribute("aria-pressed", String(!j)); bj.setAttribute("aria-pressed", String(j));
      chart.hidden = table.hidden = j; jp.hidden = jt.hidden = !j;
      if (j) redrawJ(); else if (scatterArgs?.[0]?.isConnected) drawScatter(...scatterArgs);
    };
    bs.addEventListener("click", () => { mode = "sale"; show(); }); bj.addEventListener("click", () => { mode = "jeon"; show(); });
    jp.hidden = jt.hidden = true;
    REDATA.rentsOf(p).then(all => {
      if (!bar.isConnected) return;
      rows = all.filter(r => +r.excl_area > 0 && r.deposit > 0 && (!sel || inType(r, sel))).map(r => ({ ...r, price: r.deposit, excl_area: +r.excl_area })).sort((a, b) => (a.deal_date < b.deal_date ? 1 : -1));
      bj.lastChild.textContent = `${rows.length.toLocaleString()}건 · 최근 12개월`;
      if (rows.length) {
        const d = med(rows.map(r => r.price)), py = med(rows.map(r => (r.price / r.excl_area) * PYEONG)), z = rows[0];
        for (const [a, b, c] of [["보증금 중간값", fmtWon(Math.round(d)), sel ? `전용 ${sel.label}` : "모든 크기"], ["평당 중간값", fmtMan(Math.round(py)), "한 평(3.3㎡)당"], ["마지막 전세", fmtWon(z.price), `${shortDate(z.deal_date)} · ${Math.round(z.excl_area)}㎡`]]) { const k = el("div"); k.append(el("small", null, a), el("b", null, b), el("small", null, c)); kp.append(k); }
      }
      const tb = wrap.querySelector("tbody"); let n = 0, year = "";
      const add = () => {
        for (const r of rows.slice(n, n + PAGE)) {
          const y = r.deal_date.slice(0, 4);
          if (y !== year) { year = y; const yr = el("tr", "rd-yr"), c = el("td", null, `${y}년`); c.colSpan = 4; c.append(el("small", null, ` 전세 ${rows.filter(x => x.deal_date.startsWith(y)).length.toLocaleString()}건`)); yr.append(c); tb.append(yr); }
          const tr = el("tr"), pr = el("td", "num price", fmtWon(r.price)), ar = el("td", "num", `${Math.round(r.excl_area / PYEONG)}평 `); perPy(pr, r); ar.append(el("small", null, `${Math.round(r.excl_area)}㎡`));
          const fl = el("td", "num", r.floor == null ? "–" : r.floor < 0 ? `지하 ${-r.floor}층` : `${r.floor}층`);
          tr.append(el("td", null, shortDate(r.deal_date)), pr, ar, fl); tb.append(tr);
        }
        n += PAGE; more.hidden = n >= rows.length;
      };
      more.addEventListener("click", add); add();
      if (!rows.length) tb.append(Object.assign(el("tr"), { innerHTML: '<td colspan="4" class="empty">최근 12개월 신규 전세 계약이 없어요.</td>' }));
      redrawJ();
    }).catch(() => { if (bar.isConnected) bj.lastChild.textContent = "불러오지 못했어요"; });
    setTimeout(show, 0);                                  // 매매 그래프를 그린 다음
  }
  document.addEventListener("re:detail", e => {
    try {
      const { p, sel, live, tiles } = e.detail || {}, body = tiles?.parentElement;
      dressDetail(body, live);
      if (body && p) jeonseOf(p, sel, body, live || []);
    } catch (x) { console.warn("re-detail", x); }
  });

  // ── 통계 탭: 제목에 "매매", 최근 거래 표 ──
  if (typeof addTrades === "function") {
    const prev = addTrades;
    addTrades = function (rows, ...rest) {
      const tb = $("trades"), start = tb.children.length, r = prev.call(this, rows, ...rest);
      try { const trs = [...tb.children].slice(start); if (trs.length === rows.length) rows.forEach((x, i) => { if (!x.canceled) perPy(trs[i].children[2], x); floorCell(trs[i].children[4]); }); } catch (e) { console.warn("re-detail", e); }
      return r;
    };
  }
  const st = $("pane-stats");
  for (const [id, name] of [["priceChart", "가격 추이 (월별 중간값)"], ["volChart", "거래량 (월별 건수)"], ["trades", "최근 거래"]]) {
    const panel = $(id)?.closest(".panel"), h3 = panel?.querySelector("h3");
    if (h3 && st?.contains(h3)) { h3.textContent = name; h3.before(badge()); if (id === "trades") panel.classList.add("rd-table"); }
  }

  const css = document.createElement("style");
  css.textContent = `
:root { --rd-gold: #facc15; --rd-gold-t: #fde047; --rd-apt: #7dd3fc; --rd-villa: #5eead4; --rd-offi: #fdba74; --rd-jd: #5eead4; --rd-jl: #2dd4bf; --rd-jt: #5eead4; }
html[data-theme="light"] { --rd-gold: #d97706; --rd-gold-t: #92400e; --rd-apt: #2563eb; --rd-villa: #0f766e; --rd-offi: #ea580c; --rd-jd: #14b8a6; --rd-jl: #0f766e; --rd-jt: #0f766e; }
.rd-sale { flex: none; font-size: 12px; font-weight: 800; padding: 2px 9px; border-radius: 999px; background: #facc15; color: #1f1a00; }
.panel-head:has(.rd-sale) { justify-content: flex-start; } .panel-head .rd-sale ~ .seg, .panel-head .rd-sub { margin-left: auto; }
.rd-sub { font-size: 12px; color: var(--muted); }
.chart .rd-svg text { fill: var(--text); opacity: .82; font-size: 12.5px; }
.chart .rd-svg text.rd-cap { font-size: 11.5px; opacity: .7; }
.chart .rd-svg text.rd-last { fill: var(--rd-gold-t); opacity: 1; font-size: 15px; font-weight: 800; paint-order: stroke; stroke: var(--panel-2); stroke-width: 4px; }
.rd-recent { fill: var(--text); fill-opacity: .05; } .rd-grid { stroke: var(--text); stroke-opacity: .13; } .rd-year { stroke: var(--text); stroke-opacity: .22; stroke-dasharray: 3 4; }
.rd-line { fill: none; stroke: var(--rd-gold); stroke-width: 3; stroke-linejoin: round; stroke-linecap: round; } .rd-halo { fill: none; stroke: var(--panel-2); stroke-width: 7; stroke-linejoin: round; opacity: .8; }
.rd-knot { fill: var(--panel-2); stroke: var(--rd-gold); stroke-width: 2.2; } .rd-ring { fill: none; stroke: var(--text); stroke-width: 2.5; }
.rd-k { display: inline-flex; align-items: center; gap: 5px; margin-right: 14px; color: var(--text); }
.rd-k::before { content: ""; width: 10px; height: 10px; border-radius: 50%; background: var(--rd-apt); } .rd-k.villa::before { background: var(--rd-villa); } .rd-k.offi::before { background: var(--rd-offi); }
.rd-k.old::before { opacity: .35; } .rd-k.line::before { width: 20px; height: 3px; border-radius: 2px; background: var(--rd-gold); }
.rd-kt { display: block; margin-top: 4px; }
.rd-tip { font-size: 13px; } .rd-tip b { font-size: 16px; color: var(--rd-gold-t); }
.rd-table table { font-size: 14.5px; } .rd-table th { font-size: 12.5px; color: var(--text); opacity: .75; border-bottom: 2px solid var(--line); }
.rd-table td { padding: 10px 8px; vertical-align: middle; }
.rd-table tbody tr:nth-child(even):not(.rd-yr) td { background: color-mix(in srgb, var(--text) 4%, transparent); }
.rd-table tbody tr:not(.rd-yr):hover td { background: color-mix(in srgb, var(--rd-gold) 10%, transparent); }
.rd-table td.price { font-size: 16px; font-weight: 800; color: var(--rd-gold-t); } .rd-table td small { font-size: 12px; }
.rd-table .rd-py { display: block; font-weight: 500; color: var(--muted); }
.rd-table tr.cx td.price { font-size: 14px; font-weight: 500; color: var(--muted); }
.rd-table tr.rd-yr td { padding: 12px 8px 6px; font-size: 14px; font-weight: 800; border-bottom: 1px solid var(--rd-gold); background: none; } .rd-table tr.rd-yr small { font-weight: 500; color: var(--muted); }
.rd-sale.jeon { background: #2dd4bf; color: #042f2e; }
.rd-j, .rd-jt, .rd-tip.jeon, .rd-k.jeon { --rd-gold: var(--rd-jl); --rd-gold-t: var(--rd-jt); } .rd-k.dot.jeon::before { background: var(--rd-jd); }
.rd-tabs { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
.rd-tabs button { display: grid; gap: 1px; justify-items: center; padding: 10px; border-radius: 12px; border: 2px solid var(--line); background: var(--panel-2); color: var(--muted); }
.rd-tabs button b { font-size: 17px; } .rd-tabs button small { font-size: 12px; }
.rd-tabs button.sale[aria-pressed="true"] { border-color: var(--rd-gold); color: var(--text); background: color-mix(in srgb, var(--rd-gold) 14%, var(--panel-2)); } .rd-tabs button.sale[aria-pressed="true"] b { color: var(--rd-gold-t); }
.rd-tabs button.jeon[aria-pressed="true"] { border-color: var(--rd-jl); color: var(--text); background: color-mix(in srgb, var(--rd-jl) 14%, var(--panel-2)); } .rd-tabs button.jeon[aria-pressed="true"] b { color: var(--rd-jt); }
.rd-jk { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin: 4px 0 8px; } .rd-jk:empty { display: none; } .rd-jk > div { display: grid; gap: 1px; padding: 8px 10px; border-radius: 10px; background: color-mix(in srgb, var(--rd-jl) 10%, transparent); min-width: 0; }
.rd-jk b { font-size: 17px; color: var(--rd-jt); } .rd-jk small { font-size: 11.5px; color: var(--muted); }
@media (max-width: 600px) { .rd-jk b { font-size: 14px; } .rd-jk > div { padding: 7px; } .rd-table td, .rd-table th { padding-left: 4px; padding-right: 4px; } .rd-table table { font-size: 13.5px; } .rd-table td.price { font-size: 15px; white-space: nowrap; }
  .rd-table td.num small { display: block; } .rd-table td.nm2 { min-width: 0; word-break: break-word; overflow-wrap: anywhere; } .rd-table td.nm2 .tag { margin-left: 0; } .rd-table .rd-py { font-size: 11px; } }`;
  document.head.append(css);

  // 이 파일보다 먼저 열려 있던 화면
  try {
    const body = document.querySelector("#detail .detail-body");
    if (body && scatterArgs) { dressDetail(body, scatterArgs[1]); drawScatter(...scatterArgs); }
    for (const tr of $("trades").children) floorCell(tr.children[4]);
  } catch (e) { console.warn("re-detail", e); }
})();
