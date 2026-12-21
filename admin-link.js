// 운영자에게만 보이는 "👥 회원" 단추(2026-12-06) — 로그아웃 단추 앞에, 새 가입 신청이 있으면 숫자. 누르면 admin.html(새 탭 아님).
// index.html 수정 없음(list-sort.js 가 불러옴). 회원(운영자 아닌 사람)에게는 아무것도 안 생김. 신청 수는 10분마다(화면이 보일 때만).
// 부동산 페이지(re-impact.js 가 불러옴, 2026-12-21)에서는 "👥 회원" 없이 💰 AI 비용 단추만.
(function () {
  "use strict";
  const RE = /real-estate/.test(location.pathname);
  const OWNER = "trueyoon04@gmail.com";
  const FN = () => `${SUPABASE_URL}/functions/v1/members`;
  let btn = null, timer = null;
  const isOwner = s => (s?.user?.email || "").toLowerCase() === OWNER;
  async function count() {
    if (!btn || document.visibilityState !== "visible") return;
    try {
      const { data: { session } } = await db.auth.getSession();
      if (!isOwner(session)) return;
      const r = await fetch(`${FN()}?mode=count`, { method: "POST", headers: { "Content-Type": "application/json", apikey: SUPABASE_KEY, Authorization: `Bearer ${session.access_token}` }, body: "{}" });
      const j = await r.json().catch(() => ({}));
      const n = r.ok ? j.pending || 0 : 0;
      btn.querySelector("b").textContent = n ? ` ${n}` : "";
      btn.title = n ? `새 가입 신청 ${n}건` : "회원 관리";
    } catch { /* 다음에 다시 */ }
  }
  // 💰 AI 비용 계기판(2026-12-18) — 운영자일 때만 파일을 불러옴, 회원 단추 바로 옆(부동산 페이지는 로그아웃 앞)
  function cost() {
    if (globalThis.AICOST) globalThis.AICOST.place();
    else if (!document.querySelector("script[src^='ai-cost.js']")) { const s = document.createElement("script"); s.src = "ai-cost.js"; document.head.append(s); }
    // 🩺 사이트 상태(2026-12-21) — 고장이 있을 때만 단추가 보임
    if (globalThis.HEALTH) globalThis.HEALTH.place();
    else if (!document.querySelector("script[src^='health.js']")) { const s = document.createElement("script"); s.src = "health.js"; document.head.append(s); }
  }
  function place(session) {
    const out = document.getElementById("logout");
    if (!out) return;
    if (!isOwner(session)) { btn?.remove(); btn = null; clearInterval(timer); globalThis.AICOST?.remove(); globalThis.HEALTH?.remove(); return; }
    if (RE) return cost();
    if (btn) return;
    btn = document.createElement("a");
    btn.href = "admin.html"; btn.id = "adminLink"; btn.title = "회원 관리";
    btn.append("👥 회원", document.createElement("b"));
    btn.style.cssText = "text-decoration:none;white-space:nowrap";
    btn.querySelector("b").style.cssText = "color:var(--accent);margin-left:2px";
    out.before(btn);
    cost();
    count();
    clearInterval(timer); timer = setInterval(count, 10 * 60e3);
  }
  function boot() {
    if (typeof db === "undefined" || !document.getElementById("logout")) return setTimeout(boot, 500);
    db.auth.getSession().then(({ data }) => place(data.session)).catch(() => {});
    db.auth.onAuthStateChange((_e, s) => setTimeout(() => place(s), 0));
    document.addEventListener("visibilitychange", count);
  }
  boot();
})();
