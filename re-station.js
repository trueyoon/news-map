// 🚇 역까지 걷는 시간 (2026-12-17 사용자 "신청했어. 역까지 거리 넣어줘")
// - re-impact.js 가 re-why.js 앞에 불러옴. 표 re_kapt(서버 re-kapt — 공동주택관리정보시스템에 단지가 적은 값, 아파트만). 표가 없거나 자료가 없는 단지면 아무것도 안 붙음
// - 단지 상세 숫자 카드에 한 칸 + 순위 탭 아파트 줄 + 비싼 이유(re-why.js — 10분 안일 때만)
(() => {
  if (typeof db === "undefined" || typeof el !== "function") return;
  const memo = new Map();                                  // place_key → 줄 또는 null
  /** 단지 번호들 → Map(place_key → re_kapt 줄) */
  async function of(keys) {
    const need = [...new Set(keys)].filter(k => k && !memo.has(k));
    if (need.length) {
      const { data, error } = await db.from("re_kapt").select("station,line,walk,walk_max,bus,place_keys").overlaps("place_keys", need).limit(1000);
      if (error) throw error;
      for (const k of need) memo.set(k, null);
      for (const r of data || []) for (const k of r.place_keys || []) { const old = memo.get(k); if (r.walk && (!old || (r.walk_max ?? 99) < (old.walk_max ?? 99))) memo.set(k, r); }
    }
    return new Map(keys.filter(k => memo.get(k)).map(k => [k, memo.get(k)]));
  }
  /** 관리사무소마다 다르게 적은 역 이름 정리: "대치" "신답역, 답십리역" "2호선 왕십리역" "뚝섬역 8번출구/ 서울숲역" "종로 5가역" → 첫 역(all 이면 둘까지) */
  function nameOf(r, all = false) {
    const s = String(r?.station || "").replace(/\([^)]*\)/g, " ").replace(/종로\s+(\d)/g, "종로$1").replace(/\d+\s*번?\s*출구/g, " ").replace(/인천?\d호선|\d호선/g, " ");
    const xs = [];
    for (let w of s.split(/[^0-9a-zA-Z가-힣]+/)) {
      w = w.replace(/역$/, "").replace(/^효창공원$/, "효창공원앞");
      if (/^[가-힣]{2,9}$|^[가-힣]{2,}\d가$/.test(w) && !/^(경의|중앙|경춘|공항|신분당|수인|수인분당|분당|경강|서해|신림|우이신설|우이|김포|의정부|용인)$|선$|^(없음|도보|지하철|해당없음)$|출구|호선|공사|메트로|정류|버스/.test(w) && !xs.includes(w)) xs.push(w);
    }
    return (all ? xs.slice(0, 2) : xs.slice(0, 1)).map(x => `${x}역`).join("·");
  }
  /** 역 이름이 없을 때 호선이라도(두 개까지일 때만 — 여럿이면 가까운 역이 아니라 근처 노선을 다 적은 것) */
  const lineOf = r => { const xs = String(r?.line || "").split(/[,\s]+/).filter(x => /선$/.test(x)); return xs.length && xs.length <= 2 ? xs.join("·") : ""; };
  const text = r => `${nameOf(r) || `${lineOf(r) ? `${lineOf(r)} ` : "지하철"}역`} ${r.walk}`;
  document.addEventListener("re:detail", async e => {
    const { p, tiles } = e.detail || {};
    if (p?.kind !== "apt" || !p.place_key || !tiles) return;
    try {
      const r = (await of([p.place_key])).get(p.place_key);
      if (!r || !tiles.isConnected) return;
      const t = el("article", "tile st-tile"), v = el("div", "val"), n = nameOf(r, true);
      v.append(`걸어서 ${r.walk}`);
      t.append(el("div", "lbl", "🚇 지하철역까지"), v, el("div", "dlt", [n, lineOf(r), r.bus ? `버스 ${r.bus}` : ""].filter(Boolean).join(" · ")));
      t.title = "관리사무소가 공동주택관리정보시스템에 적은 값이에요. 실제와 다를 수 있어요.";
      t.append(el("small", "st-src", "관리사무소가 적은 값"));
      tiles.append(t);
    } catch { /* 표가 아직 없음 */ }
  });
  globalThis.STATION = { of, nameOf, text };
  const css = document.createElement("style");
  css.textContent = `.st-src { color: var(--muted); font-size: 11px; } .st-chip { justify-self: start; margin-top: 3px; font-size: 12px; font-weight: 600; color: #7dd3fc; } html[data-theme="light"] .st-chip { color: #0369a1; }`;
  document.head.append(css);
})();
