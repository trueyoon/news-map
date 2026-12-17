// 시세 탭 "수출입"·"계산값" 카드 + AI 판단 결과 탭 시세 카드에도 오름 초록·내림 노랑 테두리 (2026-12-17 사용자 요청 "수출입과 계산값도 테두리 처리")
// - 다른 카드는 index.html 의 전일 대비(.dlt up/down)로 live-quotes.js CSS 가 테두리를 칠함. 이 두 묶음은 비교 줄이 없어서 칠해지지 않았음.
// - 여기서 비교 줄(.dlt up/down/flat)을 하나 더 붙이면 같은 CSS 가 그대로 테두리·색 바탕을 줌(index.html 수정 없음, list-sort.js 가 불러옴).
//   수출입: 이달 1일부터의 누계라 전일 대비가 없음 → **지난달 같은 기간**(1~10일 ↔ 1~10일, 1~20일 ↔ 1~20일, 말일 ↔ 말일) 누계와 견줌.
//   계산값: 한미·미일 금리차·기대 인플레이션·장단기 금리차·테더 프리미엄·금 토큰 달러 값 — 두 품목의 하루 값(market.daily)으로 같은 계산을 해서 바로 전 날과 견줌.
// 자료는 화면이 이미 받은 market.latest·market.daily 뿐(새로 받는 것 없음).
(() => {
  if (typeof el !== "function") return;
  const TX = {
    ko: { mom: "지난달 대비", momTip: "지난달 같은 기간(1~10일·1~20일·한 달 전체) 누계와 비교", prev: "전일 대비", same: "전일과 같음", sameM: "지난달과 같음" },
    en: { mom: "vs last month", momTip: "Compared with the same period of last month", prev: "vs prev.", same: "unchanged", sameM: "same as last month" },
    ja: { mom: "前月比", momTip: "前月の同じ期間の累計と比較", prev: "前日比", same: "前日と同じ", sameM: "前月と同じ" },
  };
  const tx = k => (TX[typeof LANG === "string" ? LANG : "ko"] || TX.ko)[k];
  const D = 86400e3;
  const dayKey = t => new Date(t).toISOString().slice(0, 10);
  const lastDay = t => { const d = new Date(t); return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate(); };

  // 한 줄 붙이기: dir up/down/flat
  function put(box, dir, txt, tip) {
    const old = box.querySelector(":scope > .dlt.px-x");
    if (old && old.textContent === txt && old.classList.contains(dir)) return;   // 같으면 안 건드림(감시가 다시 부르는 고리 막기)
    old?.remove();
    const line = el("div", `dlt ${dir} px-x`, txt);
    if (tip) line.title = tip;
    const val = box.querySelector(":scope > .val:last-of-type");
    val ? val.after(line) : box.append(line);
  }
  const dirOf = (d, eps) => (Math.abs(d) < eps ? "flat" : d > 0 ? "up" : "down");
  const sign = d => (d > 0 ? "▲" : d < 0 ? "▼" : "–");

  // ① 수출입: 지난달 같은 기간 누계와 비교
  function trade() {
    for (const box of document.querySelectorAll('#market .tile[id^="px-EXP10_"], #market .tile[id^="px-IMP10_"]')) {
      const sym = box.id.slice(3), r = market.latest.get(sym);
      if (!r || r.value == null) continue;
      const t = r._t ?? Date.parse(r.ts), d = new Date(t), end = d.getUTCDate() === lastDay(t);
      const pm = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - 1, 1));
      const want = end ? lastDay(pm.getTime()) : d.getUTCDate();
      const key = dayKey(Date.UTC(pm.getUTCFullYear(), pm.getUTCMonth(), want));
      const prev = (market.daily.get(sym) || []).find(p => dayKey(p.t) === key);
      if (!prev || !prev.v) continue;
      const pct = (r.value / prev.v - 1) * 100;
      put(box, dirOf(pct, 0.005), Math.abs(pct) < 0.005 ? tx("sameM") : `${sign(pct)} ${Math.abs(pct).toFixed(1)}% ${tx("mom")}`, tx("momTip"));
    }
  }

  // ② 계산값: 두 품목 하루 값으로 같은 계산을 해서 바로 전 날과 견줌
  //    카드 값이 쓴 두 품목 중 늦은 쪽 날짜에 하루 값이 있으면 그 전 날, 없으면(한쪽이 늦게 발표) 가장 최근 날과 비교
  function series(a, b, f) {
    const A = new Map((market.daily.get(a) || []).map(p => [dayKey(p.t), p.v]));
    return (market.daily.get(b) || []).filter(p => A.has(dayKey(p.t))).map(p => ({ k: dayKey(p.t), v: f(A.get(dayKey(p.t)), p.v) }))
      .filter(p => Number.isFinite(p.v)).sort((x, y) => (x.k < y.k ? -1 : 1));
  }
  const curKey = (...syms) => syms.map(s => market.latest.get(s)).filter(Boolean).map(r => dayKey(r._t ?? Date.parse(r.ts))).sort().pop();
  function prevOf(s, key) {
    if (!s.length) return null;
    const last = s[s.length - 1];
    return last.k >= key ? s[s.length - 2]?.v ?? null : last.v;
  }
  const L = s => market.latest.get(s)?.value;
  function calc() {
    if (typeof t !== "function") return;
    const byLabel = new Map();
    for (const box of document.querySelectorAll("#market .tile:not([id])")) {
      const lbl = box.querySelector(":scope > .lbl")?.textContent;
      if (lbl) byLabel.set(lbl, box);
    }
    const diff = (x, y) => x - y;
    // 금리차들 (%p) — 카드 값 = 최신값끼리의 차
    for (const [key, a, b] of [["mSpreadKrUs", "UST10Y", "KTB10Y"], ["mSpreadUsJp", "UST10Y", "JGB10Y"], ["mBreakeven", "UST10Y", "TIPS10Y"], ["mCurve", "UST10Y", "UST3M"]]) {
      const box = byLabel.get(t(key)[0]);
      if (!box || L(a) == null || L(b) == null) continue;
      const cur = L(a) - L(b), prev = prevOf(series(a, b, diff), curKey(a, b));
      if (prev == null) continue;
      const d = Math.round((cur - prev) * 100) / 100;
      put(box, dirOf(d, 0.005), Math.abs(d) < 0.005 ? tx("same") : `${sign(d)} ${Math.abs(d).toFixed(2)}%p ${tx("prev")}`);
    }
    const dv = market.derived;
    if (!dv) return;
    // 테더 프리미엄 (%) = 빗썸 테더 ÷ ECB 원/달러 − 1
    const tb = byLabel.get(t("mTether"));
    if (tb && dv.usdt_premium_pct != null) {
      const cur = +dv.usdt_premium_pct, prev = prevOf(series("USDTKRW", "USDKRW", (x, y) => (x / y - 1) * 100), curKey("USDTKRW", "USDKRW"));
      if (prev != null) {
        const d = Math.round((cur - prev) * 100) / 100;
        put(tb, dirOf(d, 0.005), Math.abs(d) < 0.005 ? tx("same") : `${sign(d)} ${Math.abs(d).toFixed(2)}%p ${tx("prev")}`);
      }
    }
    // 금 토큰 달러/온스 = XAUT(원) ÷ USDT(원)
    const gb = byLabel.get(t("mGoldUsd"));
    if (gb && dv.gold_token_usd_per_oz != null) {
      const cur = +dv.gold_token_usd_per_oz, prev = prevOf(series("XAUTKRW", "USDTKRW", (x, y) => x / y), curKey("XAUTKRW", "USDTKRW"));
      if (prev) {
        const pct = (cur / prev - 1) * 100;
        put(gb, dirOf(pct, 0.005), Math.abs(pct) < 0.005 ? tx("same") : `${sign(pct)} ${Math.abs(pct).toFixed(2)}% ${tx("prev")}`);
      }
    }
  }

  // ③ AI 판단 결과 탭 "시세별 규칙상 기울기" 카드(reflect.js .rf-card): 카드 머리의 전일 대비(.rf-d up/down — 이미 일어난 움직임)로
  //    시세 탭과 같은 테두리(오름 초록·내림 노랑)와 색 바탕 글씨. 규칙상 기울기(예측) 쪽은 매매 신호처럼 안 보이게 예전처럼 회색 그대로.
  const css = document.createElement("style");
  css.textContent = `
#reflect .rf-card:has(.rf-d.up) { --lv: #22c55e; } #reflect .rf-card:has(.rf-d.down) { --lv: #facc15; }
html[data-theme="light"] #reflect .rf-card:has(.rf-d.up) { --lv: #16a34a; } html[data-theme="light"] #reflect .rf-card:has(.rf-d.down) { --lv: #eab308; }
#reflect .rf-card:has(.rf-d.up, .rf-d.down) { border-color: var(--lv); box-shadow: inset 4px 0 0 var(--lv); }
#reflect .rf-d:is(.up, .down) { padding: 2px 8px; border-radius: 6px; font-size: 13px; font-weight: 800; font-variant-numeric: tabular-nums; }
#reflect .rf-d.up { background: color-mix(in srgb, var(--up) 20%, transparent); }
#reflect .rf-d.down { background: color-mix(in srgb, var(--down) 20%, transparent); }`;
  document.head.append(css);

  let busy = false;
  function decorate() {
    if (busy || typeof market === "undefined" || !market?.latest || !market?.daily) return;
    busy = true;
    try { trade(); calc(); } catch (e) { console.warn("px-extra", e); } finally { busy = false; }
  }
  function boot() {
    const m = document.getElementById("market");
    if (!m) return setTimeout(boot, 500);
    let tm;
    new MutationObserver(() => { if (busy) return; clearTimeout(tm); tm = setTimeout(decorate, 150); }).observe(m, { childList: true, subtree: true });
    decorate();
  }
  boot();
})();
