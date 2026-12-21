// 🧭 쿼카 길 안내 — 쿼카 답 속 [전세가율 지도](go:r-mapjeonse) 단추를 누르면 그 화면을 열고 해당 칸을 잠깐 반짝임 (2026-12-18 사용자 요청)
// 목록은 guide-core.js 한 곳. 다른 페이지에 있는 곳이면 그 페이지를 ?go=열쇠 로 열고, 로그인·자료가 준비되면 이어서 열어 줌. 누를 때만 움직임.
(() => {
  if (typeof db === "undefined") return;
  const RE = /real-estate/.test(location.pathname), here = RE ? "re" : "news";
  const $1 = s => document.querySelector(s), sleep = ms => new Promise(r => setTimeout(r, ms));
  const shown = e => !!e && e.isConnected && e.getClientRects().length > 0;
  async function wait(f, ms = 12000) {
    for (const t = Date.now(); Date.now() - t < ms; await sleep(120)) { try { const v = f(); if (v) return v; } catch { /* 아직 */ } }
    return null;
  }
  const css = document.createElement("style");
  css.textContent = `
.qk-here { outline: 3px solid #f5b800 !important; outline-offset: 3px; border-radius: 8px; animation: qkHere .7s ease-in-out 4; }
@keyframes qkHere { 50% { outline-color: transparent; } }
@media (prefers-reduced-motion: reduce) { .qk-here { animation: none; } }
.qk-toast { position: fixed; left: 50%; bottom: 24px; transform: translateX(-50%); z-index: 950; max-width: min(560px, calc(100vw - 110px)); box-sizing: border-box; padding: 10px 16px; border-radius: 14px;
  background: #3a2a1e; color: #fff8ee; border: 1px solid #c49a72; box-shadow: 0 10px 28px rgba(0,0,0,.4); font-size: 14px; line-height: 1.5; word-break: keep-all; pointer-events: none; }
.qk-toast b { display: block; font-size: 15px; } .qk-toast[hidden] { display: none; }
@media (max-width: 600px) { .qk-toast { left: 10px; right: 78px; transform: none; max-width: none; bottom: 12px; font-size: 13px; } }`;
  document.head.append(css);
  const toast = document.createElement("div"); toast.className = "qk-toast"; toast.hidden = true; toast.setAttribute("role", "status"); document.body.append(toast);
  let toastT = 0, run = 0;
  addEventListener("pointerdown", () => { toast.hidden = true; }, { capture: true, passive: true });   // 다른 걸 누르면 안내 글은 사라짐(휴대폰에서 글 쓰는 칸을 안 가리게)
  function say(title, sub, ms = 6000) {
    const b = document.createElement("b"); b.textContent = title;
    toast.replaceChildren(b, sub || ""); toast.hidden = false;
    clearTimeout(toastT); toastT = setTimeout(() => { toast.hidden = true; }, ms);
  }
  function flash(e, again) {
    const tall = e.getBoundingClientRect().height > innerHeight * 0.6;
    e.scrollIntoView({ block: tall ? "nearest" : "center", behavior: again ? "auto" : "smooth" });
    document.querySelectorAll(".qk-here").forEach(x => x.classList.remove("qk-here"));
    e.classList.add("qk-here"); setTimeout(() => e.classList.remove("qk-here"), 3000);
  }
  // 여는 법대로 열고 반짝일 곳을 찾는 함수를 돌려줌 — 칸이 늦게 오거나 다시 그려져도 다시 찾을 수 있게
  async function act(g) {
    if (RE && !g.front && globalThis.REFRONT) REFRONT.close();
    if (g.hid || g.grp) {                                          // 필터로 숨겨 둔 시세 묶음이면 다시 켬
      const k = g.hid || g.grp;
      if (hiddenMkt.delete(k)) { local.set("hiddenMkt", [...hiddenMkt]); renderFilter(); renderMarket(); }
    }
    if (g.tab) showTab(g.tab);
    if (g.gn) (await wait(() => globalThis.REGOOD?.setView))?.(g.gn);
    if (g.vd) (await wait(() => globalThis.AIVERDICT))?.setView(g.vd);
    if (g.fu) (await wait(() => globalThis.AIFUTURE))?.setView(g.fu);
    if (g.rank) (await wait(() => globalThis.RERANK))?.set(g.rank);
    if (g.fold) { await wait(() => $1(`#${g.fold}`)); REIMPTAB.openFold(g.fold); }
    if (g.front) (await wait(() => globalThis.REFRONT))?.open(g.front);
    if (g.color) { (await wait(() => globalThis.RECOLOR))?.setMode(g.color); return () => [...document.querySelectorAll(g.color === "gap" ? ".cm-gapbtn" : ".cm-btn:not(.cm-gapbtn)")].find(shown); }
    if (g.dz) {
      const b = await wait(() => $1(`.dz-btn.dz-${g.dz}`));
      if (b && b.getAttribute("aria-pressed") !== "true") b.click();   // 누르면 단추가 새로 그려짐
      return () => $1(`.dz-btn.dz-${g.dz}[aria-pressed="true"]`);
    }
    if (g.press) { const b = await wait(() => [$1(g.press)].find(shown)); if (!b) return null; if (b.getAttribute("aria-expanded") !== "true") b.click(); }
    if (g.focus) { $1(g.focus)?.focus(); return () => $1(g.focus); }
    if (g.grp) { const t = T[LANG].mGroups[g.grp]; return () => [...document.querySelectorAll("#market > h3")].find(h => h.textContent === t && shown(h)); }
    if (g.head) return () => [...document.querySelectorAll(`${g.head[0]} :is(h3, .rfn-h)`)].find(h => h.textContent.includes(g.head[1]) && shown(h));
    if (g.sel) return () => [...document.querySelectorAll(g.sel)].find(shown);
    if (g.front) return () => [$1("#reFront")].find(shown);
    return null;
  }
  // 위 칸이 늦게 채워져 밀려나거나 통째로 다시 그려지면 한 번 더 데려감(사용자가 직접 움직이면 그만)
  async function stay(my, find, e) {
    let free = false;
    const stop = () => { free = true; };
    for (const n of ["wheel", "touchstart", "pointerdown", "keydown"]) addEventListener(n, stop, { once: true, passive: true, capture: true });
    for (const t = Date.now(); Date.now() - t < 6000 && !free && my === run; await sleep(400)) {
      if (Date.now() - t < 800) continue;                           // 부드럽게 움직이는 동안
      const b = e.getBoundingClientRect(), out = b.bottom < 0 || b.top > innerHeight;
      if (e.isConnected && !out) continue;
      const n = find(); if (n) { e = n; flash(e, true); await sleep(800); }
    }
    for (const n of ["wheel", "touchstart", "pointerdown", "keydown"]) removeEventListener(n, stop, { capture: true });
  }
  // 2026-12-21 화면 정리로 없앤 자리 → 합친 자리(예전 대화·저장한 답 속 단추가 계속 되게)
  const MOVED = { "n-forecast": "n-future", "n-futchart": "n-future", "n-score": "n-verdict", "r-findcmp": "r-homecmp", "r-ranksgg": "r-sale" };
  async function go(id) {
    id = MOVED[id] || id;
    const p = globalThis.QKPLACES?.get(id);
    if (!p) { say("🐾 이 화면은 지금 없어요", "메뉴가 바뀐 것 같아요. 쿼카에게 다시 물어봐 주세요."); return false; }
    if (p.go.saved) { globalThis.QUOKKA?.saved(); return true; }
    const page = QKPLACES.pageOf(id);
    if (page !== here && !(p.go.sel && Object.keys(p.go).length === 1 && shown($1(p.go.sel)))) {   // 두 페이지에 다 있는 단추(밝게)는 그 자리에서
      location.href = `${page === "re" ? "real-estate.html" : "./"}?go=${encodeURIComponent(id)}`; return true;
    }
    const my = ++run;
    globalThis.QUOKKA?.close();                                    // 쿼카 창이 안내할 곳을 가리지 않게(대화는 그대로)
    say(`🐾 ${p.name}`, p.where);
    let e = null, find = null;
    try { find = await act(p.go); e = find && await wait(() => my !== run || find(), p.go.head ? 40000 : 12000); } catch (err) { console.warn("길 안내", err); }
    if (my !== run) return false;                                   // 그사이 다른 곳을 누름
    if (e) { flash(e); say(`🐾 여기예요 — ${p.name}`, p.where); stay(my, find, e); }
    else say(`🐾 ${p.name} 칸을 아직 못 찾았어요`, `${p.where}에 있어요. 자료를 불러오는 중이거나 지금 보여 줄 내용이 없을 수 있어요.`, 8000);
    return !!e;
  }
  // 다른 페이지에서 넘어온 경우
  async function arrive() {
    const q = new URLSearchParams(location.search), id = MOVED[q.get("go")] || q.get("go");
    if (!id) return;
    q.delete("go"); history.replaceState(null, "", location.pathname + (q.size ? `?${q}` : "") + location.hash);   // 새로 고침 때 다시 움직이지 않게
    if (!QKPLACES.get(id)) return;
    const app = document.getElementById("app");
    const ready = () => (!app || !app.hidden) && typeof map !== "undefined" && map && (RE ? globalThis.REFRONT && globalThis.RERANK && globalThis.RECOLOR : items.length);
    if (!await wait(ready, 15 * 60e3)) return;                       // 로그인 화면이면 로그인할 때까지
    await sleep(900);                                              // 페이지가 마지막 탭을 되살린 뒤에
    const want = QKPLACES.get(id).go, t0 = Date.now();
    go(id);
    const mine = run; let free = false;
    for (const n of ["pointerdown", "keydown"]) addEventListener(n, () => { free = true; }, { once: true, capture: true });
    const t = setInterval(() => {                                  // 하루 처음 저절로 뜨는 요약 창이 안내할 곳을 가리지 않게
      if (free || run !== mine || Date.now() - t0 > 6000) return clearInterval(t);   // 직접 누르기 시작하면 손 떼기
      if (RE) { const f = $1("#reFront"); if (!want.front && shown(f)) { REFRONT.close(); clearInterval(t); } }
      else { const b = $1("#briefBtn"); if (want.press !== "#briefBtn" && b?.getAttribute("aria-expanded") === "true") { b.click(); clearInterval(t); } }
    }, 200);
  }
  globalThis.QKGUIDE = { go };
  arrive();
})();
