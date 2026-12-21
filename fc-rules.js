// 🧮 AI 예측 셈 규칙 (2026-12-17 사용자 "10건 중 3건 맞추는 적중률을 잡아 줘") — [예측] 탭(AI 예측 결과·향후 예측)·상품담기가 같이 씀
// - 새 방식(NEW 날짜부터, 서버 ai-brief 판 10·cart 판 2): 방향은 과거로 시험한 계산식(밤사이 미국 시장)이 정하고, 근거가 약하면(확률 55% 미만) "모르겠음" — 맞음·틀림에 안 셈.
//   대신 80% 범위(보통 움직임 × K)를 보여 주고 그 안에 들었는지 따로 셈. 무승부는 없음(작은 움직임도 그대로 셈 — 시험도 그렇게 했음).
// - 옛 방식 기록은 지우지 않고 따로 보여 줌. 예전 무승부 규칙(보통 움직임의 절반 미만은 뺌) 그대로.
// - 둘 다: 같은 상품·기간·기준일을 여러 날 되풀이한 것은 마지막 하나만(주말), 예측한 날 이미 지나간 날을 맞힌 것은 뺌(공식 값이 늦던 원유·금·국고채).
// list-sort.js 가 ai-brief.js 보다 먼저 불러옴. ⚠️ 정규식에 (?<= (?<! 금지(옛 아이폰).
(() => {
  const NEW = "2026-12-17", K = { "1d": 2.04, "3d": 2.09, "1w": 2.11, "1m": 2.3 }, HOLD = 55;
  const isNew = r => String(r.day) >= NEW;
  const isHold = r => (r.hold != null ? !!r.hold : isNew(r) && r.prob < HOLD);
  const range = r => (K[r.horizon] && Number(r.band) > 0 ? Number(r.band) * 2 * K[r.horizon] : null);      // band = 보통 움직임의 절반
  // 되풀이·이미 지난 날 빼기. 반환 { rows, past, dup } (뺀 수)
  function dedupe(rows, keyOf = r => r.pid) {
    const last = new Map(), out = []; let past = 0, dup = 0;
    const keep = rows.filter(r => { const ok = !(r.target_date && String(r.target_date).slice(0, 10) < String(r.day)); if (!ok) past++; return ok; });
    for (const r of keep) { const k = `${keyOf(r)}|${r.horizon}|${r.base_date}|${isNew(r)}`, p = last.get(k); if (!p || String(r.day) > String(p.day) || (r.day === p.day && String(r.made_at || "") > String(p.made_at || ""))) last.set(k, r); }
    for (const r of keep) { if (last.get(`${keyOf(r)}|${r.horizon}|${r.base_date}|${isNew(r)}`) === r) out.push(r); else dup++; }
    return { rows: out, past, dup };
  }
  // 화면용 결과: 1 맞음 · 0 틀림 · 2 무승부(옛 방식만) · 3 모르겠음(채점 끝, 범위만) · null 채점 전. inR = 80% 범위 안에 들었나
  function mark(r) {
    const R = range(r);
    r.hold = isHold(r);
    r.inR = r.outcome != null && r.move != null && R ? Math.abs(Number(r.move)) <= R : null;
    if (r.outcome == null) return r;
    if (r.hold) { r.was = r.outcome; r.outcome = 3; }
    else if (!isNew(r) && Number(r.band) > 0 && Math.abs(Number(r.move)) < Number(r.band)) { r.was = r.outcome; r.outcome = 2; }
    return r;
  }
  const txt = v => Math.abs(v).toFixed(v < 10 ? (v < 1 ? 2 : 1) : 0);
  // "±4.4%" — 금리는 %p
  const rangeTxt = (v, unit) => (v == null ? null : `±${txt(Number(v))}${unit === "%p" ? "%p" : "%"}`);
  // 값으로: 5,039 ±4.4% → [4818, 5261]
  const rangeOf = (base, v, unit) => (base == null || v == null ? null : unit === "%p" ? [Number(base) - v, Number(base) + v] : [Number(base) * (1 - v / 100), Number(base) * (1 + v / 100)]);
  // ⏰ 아침 시작 가격 기준 성적(2026-12-22 사용자 "화면에 넣어 줘") — 같은 예측을 두 자로 채점한 지난 시험: cc = 어제 종가부터, oc = 그날 시작 가격부터, liq = oc 중 거래대금 100억↑
  //   2025-07~2026-12, ETF 55개, 안 본 날로(방법은 CLAUDE.md "아침 시작 가격부터 샀을 때도 맞나"). 계산식을 바꾸면 다시 잴 것. 1주는 안 쟀음.
  const OPEN = { "1d": { cc: 71, oc: 54, liq: 52, n: 14584 }, "3d": { cc: 74, oc: 52, liq: 49, n: 1849 } };
  let openOn = false;
  const mk = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  function openBox(h = "1d") {
    const o = OPEN[h]; if (!o) return null;
    const d = mk("details", "fcr-open"); d.open = openOn; d.ontoggle = () => { openOn = d.open; };
    const s = mk("summary"); s.append(`⏰ ${h === "3d" ? "3거래일 뒤" : "다음 거래일"} 예측의 지난 시험: 어제 종가부터 세면 `, mk("b", null, `${o.cc}%`), " 맞지만, 아침 9시 시작 가격부터 세면 ", mk("b", "low", `${o.oc}%`)); d.append(s);
    for (const [t, v] of [["어제 종가부터", o.cc], ["9시 시작 가격부터", o.oc], ["↳ 거래 많은 ETF만", o.liq]]) { const r = mk("div", "fcr-r"), b = mk("span", "fcr-b"), i = mk("i", v >= 60 ? "ok" : ""); i.style.width = `${v}%`; b.append(i, mk("b")); r.append(mk("span", null, t), b, mk("strong", null, `${v}%`)); d.append(r); }
    d.append(mk("p", null, "밤사이 소식은 대부분 시작 가격에 이미 들어가 있어요. 그래서 이 예측은 \"아침에 높게 시작할까, 낮게 시작할까\"를 보는 데 맞고, 9시에 사면 오른다는 뜻은 아니에요."),
      mk("small", null, `세로선 = 50%(동전 던지기). ${h === "3d" ? "3거래일 뒤" : "다음 거래일"} 예측을 2025년 7월~2026년 12월의 ETF 55개로 ${o.n.toLocaleString()}번 시험한 값이에요. 수수료는 빼지 않았어요.`));
    return d;
  }
  if (typeof document !== "undefined") { const css = mk("style"); css.textContent = `
.fcr-open { padding: 9px 12px; border-radius: 11px; border: 1px solid var(--line, #2a3340); border-left: 4px solid #f59e0b; background: var(--panel); font-size: 13px; line-height: 1.6; min-width: 0; } .fcr-open > summary { cursor: pointer; } .fcr-open > summary b { font-size: 15px; } .fcr-open > summary b.low { color: #f59e0b; }
.fcr-r { display: grid; grid-template-columns: minmax(104px, 34%) 1fr 40px; gap: 8px; align-items: center; margin: 6px 0; font-size: 12.5px; } .fcr-r strong { text-align: right; } .fcr-b { position: relative; height: 10px; border-radius: 5px; background: var(--line, #2a3340); }
.fcr-b i { position: absolute; left: 0; top: 0; bottom: 0; border-radius: 5px; background: #f59e0b; } .fcr-b i.ok { background: #22c55e; } .fcr-b b { position: absolute; left: 50%; top: -3px; bottom: -3px; width: 2px; background: var(--text); } .fcr-open p { margin: 8px 0 4px; } .fcr-open small { color: var(--muted); }
html[data-theme=light] .fcr-open > summary b.low { color: #b45309; }`; document.head.append(css); }
  globalThis.FCR = { NEW, K, HOLD, isNew, isHold, range, dedupe, mark, rangeTxt, rangeOf, OPEN, openBox };
})();
