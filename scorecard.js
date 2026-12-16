// 🎯 AI 예측 성적표 (2026-12-04 사용자 "1번 AI 예측 성적표부터") — 이 사이트 AI 예측(ai_forecasts)이 실제로 얼마나 맞았는지
// - list-sort.js 가 불러옴(index.html 수정 없음). 🔮 예측 버튼 바로 뒤 [🎯 성적] 버튼 + 🔮 예측 창의 성적 줄 밑 "자세히 보기"
// - 자료: ai_forecasts(채점된 줄·기다리는 줄) · re_forecasts(부동산 권역 3개월, 채점 전 수만). Claude 를 부르지 않음(비용 0), 새 표·SQL 없음
// - 보여 주는 것: 기간 탭 [전체|내일|1주|1달] → ① 맞은 비율(큰 숫자) + 실력 범위(윌슨 95%) + 동전 50%·"늘 상승" 비교 + 판정 한 줄
//   ② 말한 확률 vs 실제(50~54·55~59·60~64·65+) ③ 🎯 주목할 예측(58% 이상) 성적 ④ 상승·하락 예측별 ⑤ 맞은 비율 흐름(채점 날짜순 누적)
//   ⑥ 상품별 ⑦ 최근 채점 20개 ⑧ 채점 기다리는 예측·첫 채점 예정 ⑨ 읽는 법·한계(같은 날 여러 상품이 같이 움직여 실제 표본은 더 적음)
(() => {
  if (typeof db === "undefined" || typeof el !== "function") return;
  const H = 3600e3, DAY = 24 * H;
  const store = {
    get(k, d) { try { const v = JSON.parse(localStorage.getItem(k) || "null"); return v == null ? d : v; } catch { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* 기억 없음 */ } },
  };
  const HZ = { all: "전체", "1d": "내일", "3d": "3일", "1w": "1주", "1m": "1달", "3m": "3개월" };
  const STEPS_DAYS = { "1d": 1, "3d": 4, "1w": 7, "1m": 30, "3m": 150 };   // 채점까지 대략 걸리는 날(달력)
  const kstDay = t => new Date(t + 9 * H).toISOString().slice(0, 10);
  const md = d => `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}`;
  const pct = (k, n) => (n ? Math.round((k / n) * 100) : 0);
  const sgn = (v, d = 1) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v).toFixed(d)}`;
  /** 윌슨 95% 범위 — 표본이 적을 때 "진짜 실력"이 있을 법한 범위 */
  function wilson(k, n) {
    if (!n) return [0, 100];
    const z = 1.96, p = k / n, d = 1 + (z * z) / n, c = p + (z * z) / (2 * n), m = z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n));
    return [Math.max(0, Math.round(((c - m) / d) * 100)), Math.min(100, Math.round(((c + m) / d) * 100))];
  }

  // ── 버튼 + 창 ──
  const btn = el("button", "fc-btn sc-btn", "🎯 성적");
  btn.type = "button"; btn.id = "aiScoreBtn"; btn.title = "AI 예측이 실제로 얼마나 맞았는지"; btn.setAttribute("aria-expanded", "false"); btn.setAttribute("aria-controls", "aiScore");
  const pop = el("section", "rf-pop brief sc");
  pop.id = "aiScore"; pop.hidden = true; pop.tabIndex = -1; pop.setAttribute("role", "dialog"); pop.setAttribute("aria-label", "AI 예측 성적표");
  (function mount(tries = 0) {
    const after = document.getElementById("aiFcBtn");
    if (!after && tries < 60) return setTimeout(() => mount(tries + 1), 250);
    (after || document.getElementById("briefBtn") || document.getElementById("q"))?.after(btn);
    (document.getElementById("app") || document.body).append(pop);
    watchFc();
  })();
  // 🔮 예측 창의 성적 줄 밑에 "자세히 보기"
  function watchFc() {
    const fc = document.getElementById("aiFc");
    if (!fc) return setTimeout(watchFc, 500);
    const add = () => {
      const s = fc.querySelector(".fc-score");
      if (!s || s.nextElementSibling?.classList.contains("sc-more")) return;
      const b = el("button", "sc-more", "🎯 AI 예측 성적표 자세히 보기 ›"); b.type = "button";
      b.addEventListener("click", e => { e.stopPropagation(); document.getElementById("aiFcBtn")?.click(); toggle(true); });
      s.after(b);
    };
    new MutationObserver(add).observe(fc, { childList: true });
    add();
  }

  // ── 자료(10분 기억) ──
  let data = null, dataAt = 0;
  async function load() {
    if (data && Date.now() - dataAt < 10 * 60e3) return data;
    const { rows, past, dup } = await FCR.load();   // 되풀이·이미 지난 날을 뺀 줄, 무승부·모르겠음 표시까지(fc-rules.js)
    let re = [];
    try { const r = await db.from("re_forecasts").select("day,zone,outcome,target_months").limit(2000); if (!r.error) re = r.data || []; } catch { /* 없음 */ }
    data = { rows, re, past, dup }; dataAt = Date.now();
    return data;
  }

  let hz = store.get("aiScoreHz2", "1d"), era = store.get("aiScoreEra", "new");   // era: 새 방식(12/17~) | 예전 방식
  async function draw() {
    const head = el("div", "rf-head");
    const x = el("button", "rf-x", "×"); x.type = "button"; x.setAttribute("aria-label", "닫기"); x.addEventListener("click", () => toggle(false));
    head.append(el("strong", null, "🎯 AI 예측 성적표"), el("span", null, "이 사이트 AI 예측이 실제로 맞았는지"), x);
    pop.replaceChildren(head, el("p", "empty", "불러오는 중…"));
    let D;
    try { D = await load(); } catch (e) { pop.replaceChildren(head, el("p", "empty", `불러오지 못했어요: ${e.message || e}`)); return; }
    if (pop.hidden) return;
    const mineEra = D.rows.filter(r => FCR.isNew(r) === (era === "new"));
    const graded = mineEra.filter(r => r.outcome === 0 || r.outcome === 1);
    const parts = [head];
    const es = el("div", "fc-seg sc-seg");
    for (const [e, t] of [["new", "새 방식 (12/17부터)"], ["old", "예전 방식 (~12/16)"]]) {
      const b = es.appendChild(el("button", e === era ? "on" : null, t)); b.type = "button"; b.setAttribute("aria-pressed", String(e === era));
      b.addEventListener("click", () => { era = e; store.set("aiScoreEra", e); draw(); });
    }
    parts.push(es, el("p", "sc-draw", era === "new"
      ? "새 방식: 방향은 과거 10년으로 시험한 계산식(밤사이 미국 시장)이 정하고, 근거가 약하면 '모르겠음'이라고 해요. 아래 맞은 비율은 방향을 말한 것만 센 거예요. 최근 60일로 시험했을 때 내일 예측은 64%, 3일 뒤는 64%였어요."
      : "예전 방식: 12월 5일에 넣은 '하락은 거르기' 규칙 때문에 거의 모든 예측이 상승으로 바뀌어 많이 틀렸어요. 그래서 그 규칙을 없앴고, 기록은 지우지 않고 남겨 둬요."));
    // 기간 탭
    const seg = el("div", "fc-seg sc-seg");
    for (const h of ["all", "1d", "3d", "1w", "1m"]) {
      const n = h === "all" ? graded.length : graded.filter(r => r.horizon === h).length;
      const b = seg.appendChild(el("button", h === hz ? "on" : null, `${HZ[h]}${n ? ` ${n}` : ""}`));
      b.type = "button"; b.setAttribute("aria-pressed", String(h === hz));
      b.addEventListener("click", () => { hz = h; store.set("aiScoreHz2", h); draw(); });
    }
    parts.push(seg);
    const G = hz === "all" ? graded : graded.filter(r => r.horizon === hz);
    const inHz = hz === "all" ? mineEra : mineEra.filter(r => r.horizon === hz), nDraw = inHz.filter(r => r.outcome === 2).length;
    const nUnk = inHz.filter(r => r.outcome === 3).length, rg = era === "new" ? inHz.filter(r => r.inR != null) : [];
    if (nUnk) parts.push(el("p", "sc-draw", `🤷 '모르겠음' ${nUnk}번은 방향을 말하지 않은 것이라 맞음·틀림에 넣지 않았어요(방향을 말한 건 ${G.length}번).`));
    if (rg.length) parts.push(el("p", "sc-draw", `📏 80% 범위: ${rg.length}번 중 ${rg.filter(r => r.inR).length}번(${pct(rg.filter(r => r.inR).length, rg.length)}%)이 범위 안에서 끝났어요 — 80%에 가까울수록 범위가 정확한 거예요.`));
    if (nDraw) parts.push(el("p", "sc-draw", `🤝 무승부 ${nDraw}번은 빼고 셌어요 — 실제 변화가 그 기간 보통 움직임의 절반도 안 돼 방향이 거의 우연으로 갈린 것이에요.`));
    if (!G.length && era === "new" && (hz === "1w" || hz === "1m")) parts.push(el("p", "sc-empty", `${HZ[hz]} 뒤 방향은 시험해 보니 동전 던지기와 다르지 않아서, 새 방식은 방향을 말하지 않고 범위만 보여 줘요.`));
    else if (!G.length) parts.push(el("p", "sc-empty", `아직 채점된 ${HZ[hz]} 예측이 없어요. 아래 "채점 기다리는 예측"에서 첫 채점 예정일을 볼 수 있어요.`));
    else parts.push(verdict(G), calib(G), dirs(G), trend(G), byProduct(G), recent(G));
    if (era === "new") parts.push(pending({ rows: mineEra, re: D.re }));
    if (D.past || D.dup) parts.push(el("p", "sc-draw", `🧹 같은 날을 여러 번 맞힌 예측 ${D.dup}개(주말 등)와, 예측할 때 이미 지나간 날을 맞힌 예측 ${D.past}개는 셈에서 뺐어요.`));
    parts.push(el("div", "sc-how", null));
    const how = parts.at(-1);
    how.append(el("b", null, "읽는 법 · 한계"), el("ul", null));
    for (const t of [
      "맞음 = 예측한 기간 뒤 값이 예측할 때보다 높으면 '상승' 맞음, 낮으면 '하락' 맞음. 매일 밤 9시 반에 자동 채점(AI 를 부르지 않아 비용 없음).",
      "새 방식은 작은 움직임도 그대로 맞음·틀림으로 세요(시험할 때와 같은 방법).",
      "맞음이 곧 수익은 아니에요 — 어제 마감 값과 오늘 마감 값을 견준 것이라, 아침 시작 가격에 이미 반영된 몫이 커요.",
      "무승부(예전 방식만) = 실제 변화가 그 기간 보통 움직임의 절반도 안 되는 것. 우연을 실력으로 세지 않으려고 맞음·틀림 셈에서 빼요.",
      "실력 범위 = 표본이 적을 때 진짜 맞히는 비율이 있을 법한 범위(95%). 이 범위가 50% 위로 올라가야 '동전보다 낫다'고 말할 수 있어요.",
      "같은 날 여러 상품이 함께 오르내리면(예: 증시 급락일) 여러 예측이 한꺼번에 맞거나 틀려요 → 실제로 독립된 표본은 숫자보다 적어요. 몇 주 운이 좋거나 나쁠 수 있어요.",
      "'늘 상승이라고 했다면' = 아무 생각 없이 매번 상승이라고 했을 때의 맞은 비율. 오르는 장에서는 이 값이 높아서, AI 가 이것보다 나아야 의미가 있어요.",
      "과거 성적이 앞으로를 보장하지 않아요. 투자 권유가 아니에요.",
    ]) how.lastChild.append(el("li", null, t));
    pop.replaceChildren(...parts);
    place();
  }

  // ① 큰 숫자 + 판정
  function verdict(G) {
    const n = G.length, k = G.filter(r => r.outcome === 1).length, [lo, hi] = wilson(k, n);
    const mv = G.filter(r => r.move != null && Number(r.move) !== 0), upShare = pct(mv.filter(r => Number(r.move) > 0).length, mv.length);
    const box = el("div", "sc-verdict");
    const big = el("div", "sc-big");
    big.append(el("b", pct(k, n) > 50 ? "good" : pct(k, n) < 50 ? "bad" : null, `${pct(k, n)}%`), el("span", null, `${n}번 중 ${k}번 맞음`));
    box.append(big);
    // 막대: 실력 범위 + 50% 선
    const bar = el("div", "sc-range");
    const band = el("i", "sc-band"); band.style.left = `${lo}%`; band.style.width = `${Math.max(1, hi - lo)}%`;
    const dot = el("i", "sc-dot"); dot.style.left = `${pct(k, n)}%`;
    const coin = el("i", "sc-coin"); coin.style.left = "50%";
    bar.append(band, coin, dot);
    box.append(bar, el("div", "sc-rangelab", `실력 범위 ${lo}~${hi}% · 가운데 선 = 동전 던지기 50%`));
    const cmp = el("div", "sc-cmp");
    cmp.append(el("span", null, `🪙 동전 던지기 50%`), el("span", null, `📈 늘 '상승'이라고 했다면 ${upShare}%`));
    box.append(cmp);
    let v;
    if (n < 30) v = `아직 ${n}번뿐이라 판단하기엔 적어요 — 30번은 넘어야 조금씩 의미가 생겨요.`;
    else if (lo > 50) v = `동전 던지기보다 낫다고 말할 수 있어요(실력 범위가 50% 위).`;
    else if (hi < 50) v = `동전 던지기보다 못했어요 — 이 기간 예측은 거꾸로 맞은 셈이라 조심해야 해요.`;
    else v = `아직 동전 던지기(50%)와 확실히 구별되지 않아요 — 기록이 더 쌓여야 해요.`;
    if (n >= 30 && pct(k, n) <= upShare) v += ` 그리고 '늘 상승'(${upShare}%)보다 낫지 않아요.`;
    box.append(el("p", "sc-say", v));
    return box;
  }
  // ② 말한 확률 vs 실제
  function calib(G) {
    const box = el("div", "sc-sec");
    box.append(el("h4", null, "말한 확률, 믿어도 될까?"), el("p", "sc-note", "AI 가 '60%'라고 했을 때 실제로 60%쯤 맞았는지. 막대 = 실제 맞은 비율, 세로선 = AI 가 말한 확률 평균."));
    const B = [[50, 54, "50~54%"], [55, 59, "55~59%"], [60, 64, "60~64%"], [65, 100, "65% 이상"]];
    const rows = [];
    for (const [a, b, lab] of B) {
      const g = G.filter(r => r.prob >= a && r.prob <= b); if (!g.length) continue;
      const k = g.filter(r => r.outcome === 1).length, said = Math.round(g.reduce((t, r) => t + r.prob, 0) / g.length);
      rows.push({ lab, n: g.length, k, said, act: pct(k, g.length) });
      const row = el("div", `sc-cal${g.length < 5 ? " thin" : ""}`);
      const bar = el("span", "sc-cbar"), f = el("i"); f.style.width = `${pct(k, g.length)}%`; f.className = pct(k, g.length) >= said ? "ok" : "low";
      const mk = el("b", "sc-said"); mk.style.left = `${said}%`;
      bar.append(f, mk);
      row.append(el("span", "sc-clab", lab), bar, el("span", "sc-cv", `${pct(k, g.length)}% (${k}/${g.length})`));
      box.append(row);
    }
    const ok = rows.filter(r => r.n >= 5);
    if (ok.length >= 2) {
      const rising = ok.every((r, i) => !i || r.act >= ok[i - 1].act - 3);
      box.append(el("p", "sc-say", rising
        ? "👍 AI 가 확신을 높게 말할수록 실제로도 더 잘 맞았어요 → 확률이 높은 예측을 더 믿을 만해요(표본이 쌓이며 바뀔 수 있어요)."
        : "확신을 높게 말한 예측이 꼭 더 잘 맞지는 않았어요 → 확률 숫자를 그대로 믿기는 이르러요."));
    } else box.append(el("p", "sc-note", "구간마다 5번 이상 쌓이면 판단해 드려요."));
    // 🎯 또렷한 예측(새 방식 65% 이상, 예전 방식 58% 이상)
    const CUT = era === "new" ? 65 : 58, S = G.filter(r => r.prob >= CUT), W = G.filter(r => r.prob < CUT);
    if (S.length) {
      const ks = S.filter(r => r.outcome === 1).length, kw = W.filter(r => r.outcome === 1).length;
      box.append(el("p", "sc-focus", `🎯 또렷한 예측(확률 ${CUT}% 이상): ${S.length}번 중 ${ks}번 맞음 (${pct(ks, S.length)}%)${W.length ? ` · 나머지(${CUT}% 미만): ${pct(kw, W.length)}% (${kw}/${W.length})` : ""}`));
    }
    return box;
  }
  // ④ 상승·하락 예측별
  function dirs(G) {
    const box = el("div", "sc-sec sc-dirs");
    box.append(el("h4", null, "상승이라고 했을 때 · 하락이라고 했을 때"));
    for (const [c, lab, cls] of [["up", "▲ 상승 예측", "fc-up"], ["down", "▼ 하락 예측", "fc-down"]]) {
      const g = G.filter(r => r.call === c); if (!g.length) continue;
      const k = g.filter(r => r.outcome === 1).length;
      const d = el("div", "sc-dir"); d.append(el("b", cls, lab), el("span", null, `${g.length}번 중 ${k}번 맞음`), el("strong", null, `${pct(k, g.length)}%`));
      box.append(d);
    }
    const up = G.filter(r => r.call === "up"), dn = G.filter(r => r.call === "down");
    if (up.length >= 5 && dn.length >= 5) {
      const a = pct(up.filter(r => r.outcome === 1).length, up.length), b = pct(dn.filter(r => r.outcome === 1).length, dn.length);
      if (Math.abs(a - b) >= 15) box.append(el("p", "sc-note", `${a > b ? "상승" : "하락"} 예측이 더 잘 맞았어요. 이 기간 시장이 ${a > b ? "주로 올라서" : "주로 내려서"}일 수 있어요 — 시장 분위기가 바뀌면 달라져요.`));
    }
    return box;
  }
  // ⑤ 맞은 비율 흐름(채점 날짜순 누적)
  function trend(G) {
    const box = el("div", "sc-sec");
    const by = new Map();
    for (const r of G) { const d = r.target_date || r.day; const x = by.get(d) || { n: 0, k: 0 }; x.n++; x.k += r.outcome; by.set(d, x); }
    const days = [...by.keys()].sort();
    if (days.length < 3) return el("div");
    let n = 0, k = 0;
    const pts = days.map(d => { const x = by.get(d); n += x.n; k += x.k; return { d, v: (k / n) * 100, n, day: x }; });
    box.append(el("h4", null, "맞은 비율 흐름 (채점된 날까지 누적)"));
    const W = 520, Hh = 120, L = 30, R = 8, T = 8, B = 18, NS = "http://www.w3.org/2000/svg";
    const X = i => L + ((W - L - R) * i) / Math.max(1, pts.length - 1), Y = v => T + (Hh - T - B) * (1 - v / 100);
    const svg = document.createElementNS(NS, "svg"); svg.setAttribute("viewBox", `0 0 ${W} ${Hh}`); svg.setAttribute("class", "sc-svg"); svg.setAttribute("role", "img"); svg.setAttribute("aria-label", "맞은 비율 흐름");
    const mk = (t, a, txt) => { const e = document.createElementNS(NS, t); for (const q in a) e.setAttribute(q, a[q]); if (txt != null) e.textContent = txt; svg.append(e); return e; };
    for (const v of [0, 50, 100]) { mk("line", { x1: L, x2: W - R, y1: Y(v), y2: Y(v), class: v === 50 ? "sc-50" : "sc-grid" }); mk("text", { x: L - 4, y: Y(v) + 3, "text-anchor": "end", class: "sc-ax" }, `${v}%`); }
    mk("path", { d: pts.map((p, i) => `${i ? "L" : "M"}${X(i).toFixed(1)},${Y(p.v).toFixed(1)}`).join(""), class: "sc-line" });
    for (const [i, p] of pts.entries()) { const c = mk("circle", { cx: X(i), cy: Y(p.v), r: 3, class: "sc-pt" }); const t = document.createElementNS(NS, "title"); t.textContent = `${md(p.d)} 채점 ${p.day.k}/${p.day.n} · 누적 ${Math.round(p.v)}% (${p.n}번)`; c.append(t); }
    mk("text", { x: L, y: Hh - 4, class: "sc-ax" }, md(pts[0].d)); mk("text", { x: W - R, y: Hh - 4, "text-anchor": "end", class: "sc-ax" }, md(pts.at(-1).d));
    box.append(svg, el("p", "sc-note", "가운데 점선 = 50%. 점에 마우스를 올리면 그날 채점 결과. 초반엔 표본이 적어 크게 흔들려요."));
    return box;
  }
  // ⑥ 상품별
  function byProduct(G) {
    const box = el("div", "sc-sec");
    box.append(el("h4", null, "상품별 성적"));
    const m = new Map();
    for (const r of G) { const x = m.get(r.pid) || { name: r.name || r.pid, n: 0, k: 0, kind: r.pid.startsWith("etf:") ? "ETF" : r.pid.startsWith("re:") ? "부동산" : "시세" }; x.n++; x.k += r.outcome; m.set(r.pid, x); }
    const list = [...m.values()].sort((a, b) => b.n - a.n || pct(b.k, b.n) - pct(a.k, a.n));
    const t = el("div", "sc-prods");
    for (const p of list) {
      const row = el("div", `sc-prod${p.n < 5 ? " thin" : ""}`);
      const bar = el("span", "sc-pbar"), f = el("i"); f.style.width = `${pct(p.k, p.n)}%`; f.className = pct(p.k, p.n) > 50 ? "ok" : pct(p.k, p.n) < 50 ? "low" : ""; bar.append(f, el("b", "sc-said", null)); bar.lastChild.style.left = "50%";
      row.append(el("span", "sc-pn", null), bar, el("span", "sc-cv", `${pct(p.k, p.n)}% (${p.k}/${p.n})`));
      row.firstChild.append(el("small", null, p.kind), ` ${p.name}`);
      t.append(row);
    }
    box.append(t, el("p", "sc-note", "흐린 줄 = 5번 미만(표본 적음). 막대 가운데 선 = 50%. 상품마다 표본이 적어서 한두 번에 크게 바뀌어요."));
    return box;
  }
  // ⑦ 최근 채점
  function recent(G) {
    const d = el("details", "sc-sec sc-recent");
    d.append(el("summary", null, `최근 채점 ${Math.min(20, G.length)}개 보기`));
    const ul = el("ul");
    for (const r of [...G].sort((a, b) => String(b.target_date || b.day).localeCompare(String(a.target_date || a.day)) || b.prob - a.prob).slice(0, 20)) {
      const li = el("li");
      const mv = r.move == null ? "" : `실제 ${sgn(Number(r.move), r.unit === "%p" ? 2 : 1)}${r.unit === "%p" ? "%p" : "%"}`;
      li.append(el("span", "sc-ok", r.outcome === 1 ? "✅" : "❌"), el("span", "sc-rn", `${r.name || r.pid}`),
        el("small", null, `${md(r.day)} 예측 · ${HZ[r.horizon] || r.horizon}`), el("b", r.call === "up" ? "fc-up" : r.call === "down" ? "fc-down" : null, `${r.call === "up" ? "▲ 상승" : r.call === "down" ? "▼ 하락" : "→ 보합"} ${r.prob}%`), el("small", null, mv));
      ul.append(li);
    }
    d.append(ul);
    return d;
  }
  // ⑧ 채점 기다리는 예측
  function pending(D) {
    const box = el("div", "sc-sec sc-pend");
    box.append(el("h4", null, "⏳ 채점 기다리는 예측"));
    const today = kstDay(Date.now()), ul = el("ul");
    for (const h of ["1d", "3d", "1w", "1m", "3m"]) {
      const p = D.rows.filter(r => r.horizon === h && r.outcome == null); if (!p.length) continue;
      const first = p.map(r => r.day).sort()[0], est = kstDay(Date.parse(`${first}T00:00:00Z`) + STEPS_DAYS[h] * DAY);
      const g = D.rows.some(r => r.horizon === h && r.outcome != null);
      ul.append(el("li", null, `${HZ[h]} 예측 ${p.length}개${g ? "" : ` — 첫 채점 ${est <= today ? "곧(오늘 밤 9시 반쯤)" : `${est.slice(0, 4) === today.slice(0, 4) ? md(est) : `${est.slice(0, 4)}년 ${Number(est.slice(5, 7))}월`}쯤`}`}`));
    }
    const rp = D.re.filter(r => r.outcome == null);
    if (rp.length) {
      const last = rp.map(r => [...(r.target_months || [])].sort().at(-1)).filter(Boolean).sort()[0];   // 목표 3달의 마지막 달이 가장 이른 예측
      const est = last ? (() => { const d = new Date(`${String(last).slice(0, 7)}-01T00:00:00Z`); d.setUTCMonth(d.getUTCMonth() + 2); return `${d.getUTCFullYear()}년 ${d.getUTCMonth() + 1}월`; })() : null;
      ul.append(el("li", null, `부동산 권역 3개월 예측 ${rp.length}개${est ? ` — 실거래 신고가 다 모인 뒤 채점, 첫 채점 ${est}쯤` : ""}`));
    }
    if (!ul.childElementCount) ul.append(el("li", null, "없어요."));
    box.append(ul);
    return box;
  }

  function place() {
    const top = Math.max(8, (document.querySelector("header")?.getBoundingClientRect().bottom || 0) + 4);
    if (typeof isPhone === "function" && isPhone()) { pop.style.top = `${top}px`; pop.style.left = "8px"; pop.style.right = "8px"; }
    else {
      const w = Math.min(600, window.innerWidth - 16), r = btn.getBoundingClientRect();
      pop.style.right = "auto"; pop.style.top = `${top}px`; pop.style.left = `${Math.max(8, Math.min(r.right - w, window.innerWidth - w - 8))}px`;
    }
    pop.style.maxHeight = `${Math.max(160, Math.min(800, window.innerHeight - top - 12))}px`;
  }
  function toggle(open = pop.hidden) {
    if (open === !pop.hidden) return;
    pop.hidden = !open;
    btn.setAttribute("aria-expanded", String(open));
    if (!open) return;
    for (const [id, b] of [["brief", "briefBtn"], ["rfTop5", "rfTop5Btn"], ["aiFc", "aiFcBtn"]]) if (!document.getElementById(id)?.hidden) document.getElementById(b)?.click();
    pop.scrollTop = 0;
    place();
    draw();
    pop.focus({ preventScroll: true });
  }
  btn.addEventListener("click", () => toggle());
  document.addEventListener("keydown", e => { if (e.key === "Escape" && !pop.hidden) { toggle(false); btn.focus(); } });
  document.addEventListener("pointerdown", e => { if (!pop.hidden && !pop.contains(e.target) && !btn.contains(e.target) && !e.target.closest?.(".sc-more")) toggle(false); });
  window.addEventListener("resize", () => { if (!pop.hidden) place(); });
  globalThis.AISCORE = { open() { toggle(true); }, load, wilson };

  const css = document.createElement("style");
  css.textContent = `
.rf-pop.sc { width: min(600px, calc(100vw - 16px)); font-size: 13.5px; line-height: 1.55; }
.sc-btn { white-space: nowrap; }
@media (max-width: 767px) { #aiScoreBtn { padding-left: 8px; padding-right: 8px; } }
.sc-more { display: block; margin: -2px 0 8px; background: none; border: 0; padding: 0; color: var(--accent, #6366f1); font: inherit; font-size: 12.5px; font-weight: 700; cursor: pointer; }
.sc-seg { margin: 10px 0 8px; }
.sc-empty { color: var(--muted); padding: 10px 2px; }
.sc-draw { margin: 0; font-size: 12.5px; color: var(--muted); padding: 6px 9px; border-radius: 8px; background: rgba(148, 163, 184, .1); }
.sc-verdict { border: 1px solid var(--line); border-radius: 12px; padding: 12px 14px; display: grid; gap: 6px; background: color-mix(in srgb, var(--accent, #6366f1) 6%, transparent); }
.sc-big { display: flex; align-items: baseline; gap: 10px; flex-wrap: wrap; }
.sc-big b { font-size: 34px; font-weight: 900; letter-spacing: -0.5px; line-height: 1.1; } .sc-big b.good { color: #22c55e; } .sc-big b.bad { color: #ef4444; }
.sc-big span { color: var(--muted); font-size: 13.5px; }
.sc-range { position: relative; height: 12px; border-radius: 6px; background: var(--line); margin: 4px 0 0; }
.sc-band { position: absolute; top: 0; bottom: 0; border-radius: 6px; background: color-mix(in srgb, var(--accent, #6366f1) 45%, transparent); }
.sc-coin { position: absolute; top: -4px; bottom: -4px; width: 2px; margin-left: -1px; background: var(--muted); }
.sc-dot { position: absolute; top: -3px; width: 18px; height: 18px; margin-left: -9px; border-radius: 50%; background: var(--text); border: 3px solid var(--panel); box-sizing: border-box; }
.sc-rangelab { font-size: 11.5px; color: var(--muted); }
.sc-cmp { display: flex; gap: 6px 14px; flex-wrap: wrap; font-size: 12.5px; color: var(--muted); }
.sc-say { margin: 4px 0 0; font-weight: 700; font-size: 13.5px; line-height: 1.6; }
.sc-sec { margin-top: 12px; border-top: 1px solid var(--line); padding-top: 10px; }
.sc-sec h4 { margin: 0 0 4px; font-size: 14px; }
.sc-note { margin: 2px 0 6px; font-size: 11.5px; color: var(--muted); line-height: 1.5; }
.sc-cal, .sc-prod { display: grid; grid-template-columns: 84px 1fr 92px; gap: 8px; align-items: center; margin: 5px 0; }
.sc-prod { grid-template-columns: minmax(110px, 38%) 1fr 92px; }
.sc-cal.thin, .sc-prod.thin { opacity: .55; }
.sc-clab, .sc-pn { font-size: 12.5px; } .sc-pn small { color: var(--muted); font-size: 10.5px; border: 1px solid var(--line); border-radius: 999px; padding: 0 5px; }
.sc-cv { text-align: right; font-size: 12.5px; font-weight: 700; white-space: nowrap; }
.sc-cbar, .sc-pbar { position: relative; height: 10px; border-radius: 5px; background: var(--line); }
.sc-cbar i, .sc-pbar i { position: absolute; left: 0; top: 0; bottom: 0; border-radius: 5px; background: var(--muted); }
.sc-cbar i.ok, .sc-pbar i.ok { background: #22c55e; } .sc-cbar i.low, .sc-pbar i.low { background: #f59e0b; }
.sc-said { position: absolute; top: -3px; bottom: -3px; width: 2px; margin-left: -1px; background: var(--text); }
.sc-focus { margin: 8px 0 0; padding: 6px 10px; border-radius: 8px; background: color-mix(in srgb, #f59e0b 12%, transparent); font-weight: 700; font-size: 13px; }
.sc-dirs .sc-dir { display: flex; align-items: baseline; gap: 10px; margin: 3px 0; } .sc-dir span { color: var(--muted); flex: 1; font-size: 12.5px; } .sc-dir strong { font-size: 16px; }
.sc-svg { width: 100%; height: auto; display: block; }
.sc-grid { stroke: var(--line); } .sc-50 { stroke: var(--muted); stroke-dasharray: 4 3; } .sc-ax { fill: var(--muted); font-size: 10.5px; }
.sc-line { fill: none; stroke: var(--accent, #6366f1); stroke-width: 2.2; } .sc-pt { fill: var(--accent, #6366f1); }
.sc-recent > summary { cursor: pointer; font-weight: 700; font-size: 13.5px; }
.sc-recent ul { list-style: none; margin: 6px 0 0; padding: 0; display: grid; gap: 4px; }
.sc-recent li { display: flex; flex-wrap: wrap; gap: 2px 8px; align-items: baseline; font-size: 12.5px; border-bottom: 1px dashed var(--line); padding-bottom: 3px; }
.sc-recent .sc-rn { font-weight: 700; } .sc-recent small { color: var(--muted); }
.sc-pend ul, .sc-how ul { margin: 4px 0 0; padding-left: 18px; font-size: 12.5px; line-height: 1.6; }
.sc-how { margin-top: 12px; border-top: 1px solid var(--line); padding-top: 10px; font-size: 12.5px; color: var(--muted); } .sc-how b { color: var(--text); }
@media (max-width: 600px) { .sc-cal { grid-template-columns: 70px 1fr 84px; } .sc-prod { grid-template-columns: 1fr 84px; } .sc-prod .sc-pbar { grid-column: 1 / -1; grid-row: 2; } }`;
  document.head.append(css);
})();
