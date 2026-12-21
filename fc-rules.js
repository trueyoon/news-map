// 🧮 AI 예측 셈 규칙 (2026-12-17 사용자 "10건 중 3건 맞추는 적중률을 잡아 줘") — 예측 창·성적표·AI 판단 결과·상품담기가 같이 씀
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
  // 사이트 예측 줄(모두) — 10분 기억, 예측 창·성적표가 같이 씀
  let cache = null, at = 0, wait = null;
  function load() {
    if (cache && Date.now() - at < 600e3) return Promise.resolve(cache);
    return wait || (wait = (async () => {
      const rows = [];
      try {
        for (let off = 0; off < 20000; off += 1000) {
          const r = await db.from("ai_forecasts").select("day,slot,pid,horizon,name,call,prob,unit,move,band,outcome,base_date,target_date").neq("slot", "wide").order("day").order("pid").order("horizon").range(off, off + 999);
          if (r.error) throw r.error;
          rows.push(...(r.data || []));
          if (!r.data || r.data.length < 1000) break;
        }
        const d = dedupe(rows); d.rows.forEach(mark);
        cache = d; at = Date.now();
        return cache;
      } finally { wait = null; }
    })());
  }
  globalThis.FCR = { NEW, K, HOLD, isNew, isHold, range, dedupe, mark, rangeTxt, rangeOf, load };
})();
