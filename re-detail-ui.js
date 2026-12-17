// 단지·건물 상세 화면 위쪽 정리 (사용자 요청 2026-12-17 "관심단지·매물 비교·AI 분석·집 비교 단추가 세로로 — 가로로 같은 크기, 밑의 칸도 읽기 쉽게")
// - 다른 파일(re-watch·re-finder·re-homecmp)이 p.sub 뒤에 하나씩 붙인 단추들을 한 줄(같은 폭 4칸, 좁으면 2칸)로 모음 — 단추의 동작·글은 그 파일들 그대로
//   "⚖️ 매물 비교 보기"·"🏠 집 비교 보기"(담은 게 있을 때만 보임)는 그 아래 작은 줄로
// - 건축물대장 줄("4,424세대 · 28개 동 · 최고 14층(지하 1층) · 사용승인 …")을 작은 칸 4개로 + 외관·로드뷰 링크를 같은 카드에
// - 면적 타입: 제목을 짧게(설명은 작은 글씨), 단추를 크게
// re-impact.js 가 맨 마지막에 불러옴(그래야 openPlace 를 가장 바깥에서 감싸 다른 단추가 다 붙은 뒤에 정리). real-estate.html 수정 없음
(() => {
  if (globalThis.REDETAILUI) return;
  const mk = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

  const css = mk("style");
  css.textContent = `
#detail .dt-acts { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px; margin: 4px 0 0; }
#detail .dt-acts > .rf-add { margin: 0; width: 100%; min-height: 48px; padding: 8px 6px; border-radius: 12px; border: 1px solid var(--line);
  background: var(--panel-2); color: var(--text); font-size: 13px; font-weight: 600; line-height: 1.3; white-space: normal; word-break: keep-all;
  display: flex; align-items: center; justify-content: center; text-align: center; transition: border-color .15s, background .15s; }
#detail .dt-acts > .rf-add:hover { border-color: var(--accent); }
#detail .dt-acts > .rf-add.on { border-color: #eab308; color: #eab308; background: color-mix(in srgb, #eab308 12%, var(--panel-2)); }
#detail .dt-acts > .rf-ai-btn { border-color: var(--accent) !important; background: color-mix(in srgb, var(--accent) 22%, var(--panel-2)); color: var(--text) !important; }
#detail .dt-go { display: flex; gap: 6px; flex-wrap: wrap; justify-content: flex-end; margin: 0; }
#detail .dt-go:not(:has(> :not([hidden]))), #detail .rf-ai-detail:empty { display: none; }
#detail .dt-go > .rf-add { margin: 0; font-size: 12px; padding: 3px 11px; color: var(--accent); border-color: color-mix(in srgb, var(--accent) 45%, var(--line)); }


#detail .dt-info { background: var(--panel-2); border: 1px solid var(--line); border-radius: 12px; padding: 12px 14px; display: grid; gap: 10px; }
#detail .dt-info-h { font-size: 13.5px; font-weight: 700; }
#detail .dt-info .bldinfo > b.dt-raw { display: none; }
#detail .dt-bstats { display: grid; grid-template-columns: repeat(auto-fit, minmax(96px, 1fr)); gap: 8px; margin-bottom: 6px; }
#detail .dt-bstat { background: var(--bg); border: 1px solid var(--line); border-radius: 10px; padding: 8px 10px; display: grid; gap: 2px; }
#detail .dt-bstat span { font-size: 11.5px; color: var(--muted); }
#detail .dt-bstat b { font-size: 16px; font-variant-numeric: tabular-nums; white-space: nowrap; }
#detail .dt-bstat.date b { font-size: 14.5px; }
#detail .dt-bstat small { display: inline !important; font-size: 11.5px; color: var(--muted); font-weight: 500; }
#detail .dt-info .bldinfo { font-size: 13.5px; }
#detail .dt-info .maplinks { border-top: 1px dashed var(--line); padding-top: 10px; }
#detail .dt-info .maplinks > span { font-weight: 600; color: var(--text); }

#detail .type-pick { background: var(--panel-2); border: 1px solid var(--line); border-radius: 12px; padding: 12px 14px; gap: 8px; }
#detail .type-pick .lbl b { display: block; font-size: 13.5px; color: var(--text); margin-bottom: 2px; }
#detail .type-pick .lbl span { font-size: 11.5px; }
#detail .type-pick .chips button { padding: 7px 14px; font-size: 13.5px; font-weight: 600; border-radius: 10px; }
/* 숫자 칸 테두리 색 (사용자 2026-12-17 "칸들이 가독성이 안 좋아 테두리에 색을"): 매매 금색 · 거래 수 보라 · 분양 분홍 · 전세 청록 · 역 하늘색 */
:root { --dt-sale: #facc15; --dt-cnt: #a78bfa; --dt-new: #f472b6; --dt-jeon: #2dd4bf; --dt-stn: #38bdf8; }
html[data-theme="light"] { --dt-sale: #d97706; --dt-cnt: #7c3aed; --dt-new: #db2777; --dt-jeon: #0f766e; --dt-stn: #0284c7; }
#detail .tile[data-tone] { --tn: var(--dt-sale); border: 1.5px solid color-mix(in srgb, var(--tn) 55%, var(--line)); border-left: 5px solid var(--tn);
  background: color-mix(in srgb, var(--tn) 7%, var(--panel-2)); }
#detail .tile[data-tone] .lbl { color: var(--tn); font-weight: 700; }
#detail .tile[data-tone="cnt"] { --tn: var(--dt-cnt); } #detail .tile[data-tone="new"] { --tn: var(--dt-new); }
#detail .tile[data-tone="jeon"] { --tn: var(--dt-jeon); } #detail .tile[data-tone="stn"] { --tn: var(--dt-stn); }
@container side (max-width: 520px) {
  #detail .dt-acts, #detail .dt-bstats { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  #detail .type-pick .chips { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); }
  #detail .type-pick .chips button { white-space: normal; text-align: left; line-height: 1.35; }
  #detail .type-pick .chips button small:first-of-type::before { content: "\\A"; white-space: pre; }
}`;
  document.head.append(css);

  // 건축물대장 한 줄 → 작은 칸들
  const NAME = [[/세대$|호$/, "세대수"], [/개 동$/, "동 수"], [/^최고/, "최고층"], [/^사용승인/, "사용승인"]];
  function statsOf(bld) {
    const b = [...bld.children].find(x => x.tagName === "B" && !x.classList.contains("dt-raw"));
    if (!b || bld.querySelector(".dt-bstats")) return;
    const parts = b.textContent.split(" · ").map(s => s.trim()).filter(Boolean);
    if (!parts.length) return;
    const g = mk("div", "dt-bstats");
    for (const s of parts) {
      const hit = NAME.find(([re]) => re.test(s.replace(/\(.*\)$/, "").trim()));
      const c = mk("div", "dt-bstat"), v = mk("b");
      let val = s, extra = "";
      if (hit?.[1] === "최고층") { val = s.replace(/^최고\s*/, ""); const m = /\((.+)\)$/.exec(val); if (m) { extra = m[1]; val = val.slice(0, m.index).trim(); } }
      else if (hit?.[1] === "사용승인") val = s.replace(/^사용승인\s*/, "");
      v.append(val); if (extra) v.append(mk("small", null, ` ${extra}`));
      if (hit?.[1] === "사용승인") c.classList.add("date");
      c.append(mk("span", null, hit ? hit[1] : "건물"), v); g.append(c);
    }
    b.classList.add("dt-raw"); b.before(g);
  }

  // 칸 이름으로 색 정하기(전세가율 이름엔 '매매'도 들어 있어 전세를 먼저)
  const TONE = [[/전세/, "jeon"], [/분양/, "new"], [/지하철|역까지/, "stn"], [/거래 수/, "cnt"], [/매매|중간값|1년 전|마지막/, "sale"]];
  function tone(box) {
    for (const t of box.querySelectorAll(".tile:not([data-tone])")) {
      const l = t.querySelector(".lbl")?.textContent || "";
      const hit = TONE.find(([re]) => re.test(l));
      if (hit) t.dataset.tone = hit[1];
    }
  }
  let watched = null;
  function arrange() {
    const box = document.getElementById("detail"), sub = box?.querySelector(":scope > p.sub");
    if (!box || !sub) return;
    // ① 단추 한 줄
    const btns = [...box.querySelectorAll(":scope > button.rf-add")];
    if (btns.length) {
      let acts = box.querySelector(":scope > .dt-acts"), go = box.querySelector(":scope > .dt-go");
      if (!acts) { acts = mk("div", "dt-acts"); go = mk("div", "dt-go"); sub.after(acts, go); }
      const isGo = b => b.classList.contains("rf-go-cmp") || /보기$/.test(b.textContent.trim());
      const rank = b => b.classList.contains("rw-star") ? 0 : b.classList.contains("rf-ai-btn") ? 2 : b.classList.contains("hc-add") ? 3 : 1;
      btns.filter(b => !isGo(b)).sort((a, b) => rank(a) - rank(b)).forEach(b => acts.append(b));
      btns.filter(isGo).forEach(b => go.append(b));
      const ai = box.querySelector(":scope > .rf-ai-detail");
      if (ai) go.after(ai);
    }
    // ② 건물 정보 카드(건축물대장 + 외관·로드뷰)
    const bld = box.querySelector(":scope > .bldinfo"), links = box.querySelector(":scope > .maplinks");
    if (bld && !box.querySelector(":scope > .dt-info")) {
      const card = mk("section", "dt-info");
      bld.before(card);
      card.append(mk("div", "dt-info-h", "🏢 건물 정보"), bld);
      if (links) card.append(links);
      statsOf(bld);
      new MutationObserver(() => statsOf(bld)).observe(bld, { childList: true });   // 건축물대장은 나중에 채워짐
    }
    // ③ 숫자 칸 색 — 면적 타입을 바꾸면 칸이 새로 그려지고, 전세가율·역 칸은 나중에 붙으므로 계속 지켜봄
    tone(box);
    if (watched !== box) { watched = box; new MutationObserver(() => tone(box)).observe(box, { childList: true, subtree: true }); }
    // ④ 면적 타입 제목
    const lbl = box.querySelector(":scope > .type-pick > .lbl");
    if (lbl && !lbl.querySelector("b")) {
      const [, note = lbl.textContent] = /^면적 타입\s*—\s*(.*)$/.exec(lbl.textContent) || [];
      lbl.replaceChildren(mk("b", null, "📐 면적 타입 고르기"), mk("span", null, note));
    }
  }

  if (typeof openPlace === "function") {
    const baseOpen = openPlace;
    openPlace = async function (...args) {
      const r = await baseOpen.apply(this, args);
      try { arrange(); } catch (e) { console.warn("re-detail-ui", e); }
      return r;
    };
  }
  globalThis.REDETAILUI = { arrange };
})();
