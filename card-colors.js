// 뉴스 목록 카드 색 (2026-12-17 사용자 "뉴스 기사 나오는 화면 색이 눈에 안 띄어 — 바꿔 줘")
// - 기사마다 카드로 나누고 왼쪽 띠·옅은 바탕을 분야 색(지도 점과 같은 CAT_COLORS)으로. 제목은 더 밝고 크게. 팝업은 왼쪽 띠만.
// - list-sort.js 가 불러옴(index.html 수정 없음). card() 를 감싸 분야 이름표(data-cat)만 붙이고 나머지는 CSS.
(() => {
  if (typeof card !== "function" || typeof catOf !== "function") return;
  const prev = card;
  card = function (it, ...rest) {
    const box = prev(it, ...rest);
    try { box.dataset.cat = catOf(it); } catch { /* 색만 빠짐 */ }
    return box;
  };
  const css = document.createElement("style");
  css.textContent = `
.card { --cat: #64748b; --cat-t: #cbd5e1; }
.card[data-cat="politics"] { --cat: #ef4444; } .card[data-cat="economy"] { --cat: #3b82f6; } .card[data-cat="diplomacy"] { --cat: #22c55e; }
.card[data-cat="disaster"] { --cat: #f97316; } .card[data-cat="conflict"] { --cat: #d4d4d8; }
html[data-theme="light"] .card { --cat: #64748b; --cat-t: #475569; }
html[data-theme="light"] .card[data-cat="politics"] { --cat: #dc2626; } html[data-theme="light"] .card[data-cat="economy"] { --cat: #2563eb; }
html[data-theme="light"] .card[data-cat="diplomacy"] { --cat: #16a34a; } html[data-theme="light"] .card[data-cat="disaster"] { --cat: #ea580c; }
html[data-theme="light"] .card[data-cat="conflict"] { --cat: #3f3f46; }
#list li { border-bottom: 0; }
#list li > button { padding: 4px 10px; }
#list li > button:hover { background: none; }
#list .card { padding: 11px 13px; border-radius: 10px; border: 1px solid var(--line); border-left: 5px solid var(--cat); background: var(--panel-2);
  background: color-mix(in srgb, var(--cat) 13%, var(--panel-2)); border-color: color-mix(in srgb, var(--cat) 32%, var(--line)); border-left-color: var(--cat); }
#list li > button:hover .card, #list li > button:focus-visible .card { background: color-mix(in srgb, var(--cat) 24%, var(--panel-2)); border-color: var(--cat); }
html[data-theme="light"] #list .card { background: color-mix(in srgb, var(--cat) 8%, #fff); }
html[data-theme="light"] #list li > button:hover .card { background: color-mix(in srgb, var(--cat) 16%, #fff); }
#list .card .title { font-size: 15.5px; font-weight: 700; color: #fff; }
html[data-theme="light"] #list .card .title { color: #0b1220; }
#list .card .meta, #list .card .where { color: var(--cat-t); }
#list .chip.new { background: #facc15; color: #1f1a00; }
.maplibregl-popup-content .card { border-left: 4px solid var(--cat); padding-left: 10px; }`;
  document.head.append(css);
  try { if (items.length) renderList(); } catch { /* 다음에 그릴 때 */ }
})();
