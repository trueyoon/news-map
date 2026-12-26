// 🩺 사이트 상태 — 운영자에게만(2026-12-21 사용자 "고장 알림과 백업부터"). admin-link.js 가 운영자일 때만 불러옴.
// 고장이 있을 때만 위쪽에 빨간 단추가 생김(평소엔 아무것도 안 늘어남). 평소 상태는 💰 AI 비용 창 맨 아래 한 줄 → 누르면 자세히.
// 점검 규칙은 서버(supabase/functions/health/lib.js). 메일 알림·백업은 GitHub(backup/watch.mjs). 새 표 없음.
(function () {
  "use strict";
  if (globalThis.HEALTH) return;
  const KEY = "healthLast", KEEP = 30 * 60e3;
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  let data = null, at = 0, loading = null, btn = null, pane = null, timer = null;
  try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && Date.now() - s.at < KEEP) { data = s.data; at = s.at; } } catch { /* 새로 받음 */ }

  async function load(force) {
    if (!force && data && Date.now() - at < KEEP) return data;
    if (loading) return loading;
    loading = (async () => {
      const { data: { session } } = await db.auth.getSession();
      const r = await fetch(`${SUPABASE_URL}/functions/v1/health`, { method: "POST", headers: { "Content-Type": "application/json", apikey: SUPABASE_KEY, Authorization: `Bearer ${session.access_token}` }, body: "{}" });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.checks) throw new Error(j.error || `HTTP ${r.status}`);
      data = j; at = Date.now();
      try { localStorage.setItem(KEY, JSON.stringify({ at, data })); } catch { /* 기억 못 해도 됨 */ }
      return j;
    })().finally(() => { loading = null; });
    return loading;
  }

  const css = el("style");
  css.textContent = `
#healthBtn { all: unset; cursor: pointer; white-space: nowrap; font: inherit; font-weight: 700; color: #fff; background: #dc2626; padding: 3px 10px; border-radius: 8px; }
#healthBtn[hidden] { display: none; } #healthBtn:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
.hl-line { margin-top: 14px; padding-top: 10px; border-top: 1px solid var(--line); display: flex; align-items: center; gap: 8px; flex-wrap: wrap; font-size: 13.5px; }
.hl-line button, #healthPane .hl-btn { all: unset; cursor: pointer; padding: 3px 10px; border-radius: 6px; border: 1px solid var(--line); background: var(--panel-2, var(--bg)); }
#healthPane { position: fixed; z-index: 906; top: 56px; right: 14px; width: min(480px, calc(100vw - 20px)); box-sizing: border-box; max-height: calc(100vh - 80px); overflow: auto; background: var(--panel); color: var(--text);
  border: 1px solid var(--line); border-radius: 12px; box-shadow: 0 14px 40px rgba(0,0,0,.45); padding: 14px 16px 16px; font-size: 14px; line-height: 1.6; }
#healthPane[hidden] { display: none; } #healthPane .hl-top { display: flex; align-items: center; gap: 8px; } #healthPane h3 { margin: 0; font-size: 17px; flex: 1; }
#healthPane .hl-sub { color: var(--muted); font-size: 13px; } #healthPane .hl-sum { margin: 10px 0; font-size: 16px; font-weight: 700; }
#healthPane .hl-card { margin: 8px 0; padding: 9px 12px; border-radius: 8px; border: 1px solid var(--line); border-left: 5px solid #dc2626; } #healthPane .hl-card.warn { border-left-color: #f59e0b; }
#healthPane .hl-card b { display: block; font-size: 14.5px; } #healthPane details { margin-top: 12px; } #healthPane summary { cursor: pointer; font-weight: 600; }
#healthPane table { width: 100%; border-collapse: collapse; margin-top: 6px; } #healthPane td { padding: 5px 2px; border-bottom: 1px solid var(--line); } #healthPane td:last-child { text-align: right; white-space: nowrap; color: var(--muted); }
`;
  document.head.append(css);

  const by = lv => data.checks.filter(c => c.level === lv);
  const limitOnly = () => by("bad").length > 0 && by("bad").every(c => c.limit);
  const usage = () => { const c = data.checks.find(c => c.name === "이번 달 전송량"), m = /약 \d+%/.exec(c?.when || ""); return m ? `이번 달 전송량 ${m[0]} · ` : ""; };      // 무료 한도 5GB(2026-12-27)
  const backupAt = () => data.checks.find(c => c.id === "backup")?.when || "없음";
  function paintBtn() {
    if (!btn) return;
    const n = data ? by("bad").length : 0;
    btn.hidden = !n; btn.textContent = limitOnly() ? "📶 전송량 한도 가까움" : `🚨 고장 ${n}곳`; btn.title = n ? by("bad").map(c => c.name).join(", ") : "";
  }
  function render() {
    if (!pane) return;
    const top = el("div", "hl-top"), re = el("button", "hl-btn", "다시 점검"), x = el("button", "hl-btn", "✕");
    re.type = x.type = "button"; x.setAttribute("aria-label", "닫기"); x.onclick = () => toggle(false);
    re.onclick = async () => { re.textContent = "점검 중…"; await refresh(true); };
    top.append(el("h3", null, "🩺 사이트 상태"), re, x); pane.replaceChildren(top);
    if (!data) { pane.append(el("p", "hl-sub", "점검하는 중이에요… (약 3초)")); return; }
    const bad = by("bad"), warn = by("warn"), ok = by("ok");
    pane.append(el("div", "hl-sum", limitOnly() ? "📶 이번 달 전송량이 한도에 가까워요" : bad.length ? `🚨 멈춘 곳이 ${bad.length}곳 있어요` : "✅ 모두 정상이에요"));
    pane.append(el("div", "hl-sub", `${new Date(data.at).toLocaleString("ko-KR", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" })} 점검 · 마지막 백업 ${backupAt()} · 운영자에게만 보여요`));
    const card = (c, cls) => { const d = el("div", `hl-card ${cls}`); d.append(el("b", null, c.name), el("div", null, c.why)); if (c.effect) d.append(el("div", "hl-sub", `이런 점이 불편해요: ${c.effect}`)); return d; };
    bad.forEach(c => pane.append(card(c, "")));
    if (bad.length) pane.append(el("div", "hl-sub", "Claude 에게 \"고장 알림 확인해 줘\"라고 말씀해 주세요."));
    if (warn.length) { pane.append(el("div", "hl-sum", "알아 두실 것")); warn.forEach(c => pane.append(card(c, "warn"))); }
    const d = pane.appendChild(el("details")); d.append(el("summary", null, `정상인 것 ${ok.length}가지 보기`));
    const tb = d.appendChild(el("table")); for (const c of ok) { const tr = tb.appendChild(el("tr")); tr.append(el("td", null, c.name), el("td", null, c.when)); }
  }
  async function refresh(force) {
    try { await load(force); } catch (e) { if (pane && !pane.hidden) { render(); pane.append(el("p", "hl-sub", `점검하지 못했어요: ${e.message || e}`)); } return; }
    paintBtn(); render(); document.querySelectorAll(".hl-line").forEach(fillLine);
  }
  function toggle(on) {
    if (on && !pane) { pane = el("section"); pane.id = "healthPane"; pane.setAttribute("role", "dialog"); pane.setAttribute("aria-label", "사이트 상태"); document.body.append(pane); }
    if (!pane) return;
    pane.hidden = !on; if (on) { render(); refresh(); }
  }
  function fillLine(box) {
    const n = data ? by("bad").length : 0, b = el("button", null, "자세히"); b.type = "button";
    b.onclick = e => { e.stopPropagation(); globalThis.AICOST?.close?.(); toggle(true); };
    box.replaceChildren(el("span", null, !data ? "🩺 사이트 상태 점검 중…" : `${limitOnly() ? "📶 전송량이 한도에 가까워요" : n ? `🚨 멈춘 곳 ${n}곳` : "🩺 사이트 상태 정상"} · ${usage()}마지막 백업 ${backupAt()}`), b);
  }
  // 💰 AI 비용 창이 다시 그려질 때 맨 아래에 한 줄
  function line(parent) { const box = parent.appendChild(el("div", "hl-line")); fillLine(box); if (!data) refresh(); }
  document.addEventListener("click", e => { if (pane && !pane.hidden && e.target.isConnected && !pane.contains(e.target) && !btn?.contains(e.target)) toggle(false); });
  document.addEventListener("keydown", e => { if (e.key === "Escape") toggle(false); });

  function place() {
    const out = document.getElementById("logout"); if (!out || btn) return;
    btn = el("button"); btn.type = "button"; btn.id = "healthBtn"; btn.hidden = true; btn.onclick = () => toggle(!pane || pane.hidden);
    (document.getElementById("adminLink") || document.getElementById("aiCostBtn") || out).before(btn);
    paintBtn(); refresh(); clearInterval(timer); timer = setInterval(() => { if (document.visibilityState === "visible") refresh(); }, 60 * 60e3);
  }
  function remove() { clearInterval(timer); btn?.remove(); btn = null; pane?.remove(); pane = null; data = null; at = 0; try { localStorage.removeItem(KEY); } catch { /* 없음 */ } }
  globalThis.HEALTH = { place, remove, line, open: () => toggle(true), refresh, preview: j => { data = j; at = Date.now(); paintBtn(); render(); } };
  place();
})();
