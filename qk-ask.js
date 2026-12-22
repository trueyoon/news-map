// 🐾 쿼카 3단계 — 카드·기사마다 "쿼카에게 묻기" 작은 단추 (2026-12-17 사용자 "3단계 진행해줘")
// site-ai.js 가 불러옴(뉴스 지도·부동산 두 페이지). index.html·real-estate.html 수정 없음.
// 누르면 쿼카 창이 열리고 그 카드에 맞는 질문 + 카드 글(context.popup)이 바로 나감 — 질문 1번으로 셈.
// 화면이 자주 다시 그려지므로 MutationObserver 로 단추가 없는 카드에만 다시 붙임(붙인 뒤엔 바뀌는 것 없음 → 감시 반복 없음).
(() => {
  if (globalThis.QKASK) return;
  const RE = /real-estate/.test(location.pathname);
  const clean = (el, n = 540) => {
    const a = el.querySelector("a[href^='http']");
    let txt = el.innerText || el.textContent || "";                       // 화면에 보이는 글(줄 나눔 그대로) — 단추 글은 뺌
    for (const b of el.querySelectorAll(".qk-ask")) txt = txt.replace(b.textContent, "");
    txt = txt.replace(/\s+/g, " ").trim();
    return `${txt.slice(0, a ? n - 60 : n)}${a ? ` (${a.href.slice(0, 55)})` : ""}`;
  };
  const firstLine = el => ((el?.innerText || el?.textContent || "").split("\n").map(s => s.trim()).find(Boolean) || "").slice(0, 40);

  // 어디에 무엇을 물을지 — sel: 카드, place: 단추 넣을 자리(없으면 카드 끝), q: 질문, ctx: 보낼 글
  const RULES = RE ? [
    { sel: "#detail", where: el => el.querySelector(":scope > .sub") || el.querySelector("h2"), after: true, label: "🐾 쿼카에게 이 집 분석 묻기", wide: true,
      q: el => `지금 보는 ${firstLine(el.querySelector("h2")) || "단지"} 분석해 줘 — 크기별 시세·전세가율·동네 소식·권역 예측까지`, ctx: () => "" },
    { sel: ".gn-card:not(.cover)", q: el => `이 호재가 집값에 어떻게 이어질 수 있는지, 그 지역 시세·거래와 함께 알려 줘: ${firstLine(el.querySelector("h3, .gn-title, b") || el)}` },
  ] : [
    { sel: ".maplibregl-popup-content .dz-card", label: "🐾 쿼카에게 이 재난 묻기", wide: true,
      q: el => `이 재난이 지금 어떤 상황인지 쉽게 설명하고, 경제·시세에 닿을 만한 점이 있으면 알려 줘: ${firstLine(el.querySelector(".title"))} ${firstLine(el.querySelector(".dz-where"))}` },
    { sel: ".maplibregl-popup-content .card:not(.dz-card)", label: "🐾 쿼카에게 이 기사 묻기", wide: true,
      q: el => `이 기사가 무슨 뜻인지 쉽게 설명하고, 어떤 시세·종목·ETF에 닿을 수 있는지 알려 줘: ${firstLine(el.querySelector(".title") || el)}` },
    { sel: "#market article.stk-tile", q: el => `${firstLine(el.querySelector(".lbl a") || el)} 요즘 왜 뉴스에 나와? 최근 공시·주가 흐름과 함께 정리해 줘` },
    { sel: "#market article.etf-tile", q: el => `${firstLine(el.querySelector(".lbl a") || el)} — 관련 뉴스 주제와 최근 값 흐름을 이어서 설명해 줘` },
    { sel: "#market article.tile:not(.stk-tile):not(.etf-tile)", q: el => `${firstLine(el.querySelector(".lbl") || el)} 요즘 왜 이렇게 움직였어? 관련 뉴스와 함께 알려 줘` },
    { sel: "#market .dk-list li", label: "🐾 묻기", q: el => `이 공시가 무슨 뜻인지 쉽게 설명하고, 과거 같은 종류 공시 뒤 주가는 어땠는지 알려 줘: ${firstLine(el.querySelector(".dk-top b") || el)} ${firstLine(el.querySelector(".dk-rep"))}` },
    { sel: "#aiFuture .fl-body", q: el => `이 AI 예측의 근거와 틀릴 수 있는 경우를 쉽게 설명해 줘: ${firstLine(el.parentElement.querySelector(".fl-nm b") || el)}` },
  ];

  const css = document.createElement("style");
  css.textContent = `
.qk-ask { all: unset; box-sizing: border-box; cursor: pointer; display: inline-flex; align-items: center; gap: 4px; margin-top: 6px; padding: 3px 9px; border-radius: 999px;
  font: 600 11.5px/1.5 system-ui, -apple-system, "Malgun Gothic", sans-serif; color: #f3dfc4; background: rgba(176, 125, 74, .18); border: 1px solid rgba(176, 125, 74, .55); justify-self: start; align-self: flex-start; white-space: nowrap; }
.qk-ask:hover, .qk-ask:focus-visible { background: rgba(176, 125, 74, .38); outline: none; }
.qk-ask.wide { display: flex; justify-content: center; width: 100%; margin: 8px 0 4px; padding: 7px 10px; font-size: 13px; }
html[data-theme=light] .qk-ask { color: #6b4423; background: #fbf1e4; border-color: #d9b48c; }
html[data-theme=light] .qk-ask:hover { background: #f3dfc4; }
.dk-list li > .qk-ask { margin: 2px 0 6px 6px; }
`;
  document.head.append(css);

  function attach(el, r) {
    const b = document.createElement("button");
    b.type = "button"; b.className = `qk-ask${r.wide ? " wide" : ""}`; b.textContent = r.label || "🐾 쿼카에게 묻기";
    if (r.where) b.dataset.qkRule = "detail";
    b.title = "쿼카가 이 내용을 바탕으로 자료를 찾아 답해요(질문 1번으로 셈)";
    b.addEventListener("click", e => {
      e.preventDefault(); e.stopPropagation();
      if (!globalThis.QUOKKA?.askAbout) return;
      const q = r.q(el), ctx = r.ctx ? r.ctx(el) : clean(el);
      globalThis.QUOKKA.askAbout(q, ctx);
    });
    const at = r.where ? r.where(el) : null;
    if (at && r.after) at.after(b); else el.append(b);
  }
  let queued = false;
  function scan() {
    queued = false;
    for (const r of RULES) for (const el of document.querySelectorAll(r.sel)) {
      if (r.where) { if (el.querySelector("h2") && !el.querySelector(".qk-ask[data-qk-rule='detail']") && !el.hidden) attach(el, r); continue; }
      if (!el.querySelector(".qk-ask")) attach(el, r);
    }
  }
  const kick = () => { if (!queued) { queued = true; requestAnimationFrame(scan); } };
  new MutationObserver(kick).observe(document.body, { childList: true, subtree: true });
  kick();
  globalThis.QKASK = { scan, RULES };
})();
