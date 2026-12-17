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
  /** "대치" → "대치역". 여러 역이면 첫 역(all 이면 둘까지) */
  function nameOf(r, all = false) {
    const xs = String(r?.station || "").split(/[,/·、]|\s{2,}/).map(s => s.trim()).filter(s => s && s.length <= 14).map(s => (/역$|역\(|\d$/.test(s) ? s : `${s}역`));
    return xs.length ? (all ? xs.slice(0, 2).join("·") : xs[0]) : "";
  }
  const text = r => `${nameOf(r) || "지하철역"} ${r.walk}`;
  document.addEventListener("re:detail", async e => {
    const { p, tiles } = e.detail || {};
    if (p?.kind !== "apt" || !p.place_key || !tiles) return;
    try {
      const r = (await of([p.place_key])).get(p.place_key);
      if (!r || !tiles.isConnected) return;
      const t = el("article", "tile st-tile"), v = el("div", "val"), n = nameOf(r, true);
      v.append(`걸어서 ${r.walk}`);
      t.append(el("div", "lbl", "🚇 지하철역까지"), v, el("div", "dlt", [n || "역 이름 없음", n && r.line && r.line.length <= 24 ? r.line : "", r.bus ? `버스 ${r.bus}` : ""].filter(Boolean).join(" · ")));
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
