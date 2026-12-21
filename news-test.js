// 🧪 뉴스 신호 시험 칸 (2026-12-22 사용자 "뉴스에 있는 내용을 참고하는 값은 들어갔을까?" → "시작해 줘")
// - [예측] → [AI 예측 결과] 맨 아래 접는 칸. ai-verdict.js 가 NEWSTEST.box() 로 붙임, 펼칠 때만 자료를 받음(ai_notes 의 slot 'news' 마지막 한 줄 — 성적 합계도 그 안에).
// - 기록·채점은 서버 news-signal(매 거래일 아침). 예측의 방향·확률에는 안 쓰임 — 두세 달 모아 도움이 되는지 보고 정함(판단 기준은 그 함수 lib.js 머리말).
(() => {
  if (globalThis.NEWSTEST || typeof db === "undefined") return;
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const NEED = 40, DECIDE = "2027년 3월 22일";
  let open = false, data = null, at = 0;
  async function load() {
    if (data && Date.now() - at < 30 * 60e3) return data;
    const { data: r, error } = await db.from("ai_notes").select("day,raw").eq("slot", "news").order("day", { ascending: false }).limit(1);
    if (error) throw error;
    at = Date.now(); return (data = r?.[0]?.raw || {});
  }
  function bar(label, x) {
    const [k, n] = x || [0, 0], r = el("div", `av-cal${n < 30 ? " thin" : ""}`), b = el("span", "av-cbar"), v = n ? Math.round(k / n * 100) : 0;
    if (n) { const f = el("i", v >= 50 ? "ok" : "low"), m = el("b"); f.style.width = `${v}%`; m.style.left = "50%"; b.append(f, m); }
    r.append(el("span", null, label), b, el("span", "av-cv", n ? `${v}% (${k}/${n})` : "아직 없음")); return r;
  }
  function draw(host, raw) {
    const S = raw.score || { days: 0, T: {} }, T = S.T || {}, out = [];
    out.push(el("p", null, "아침마다 그때까지 24시간 뉴스를 읽어 주제별로 \"좋은 소식 쪽 / 나쁜 소식 쪽\"을 따로 적어 두고, 다음 거래일 ETF 값으로 채점해요. 위의 예측에는 아직 쓰지 않아요. 도움이 된다는 증거가 모이면 그때 계산식에 넣을지 정해요."));
    out.push(el("p", "nt-prog", `채점한 거래일 ${S.days}일 / ${NEED}일 · 판단은 ${DECIDE} 뒤`));
    out.push(el("h4", null, "뉴스만 보고 맞힌 비율"), bar("낱말로 본 뉴스", T.w), ...(raw.ai || T.a ? [bar("AI 가 읽은 뉴스", T.a)] : []));
    const same = (raw.ai || T.a) ? "a" : "w";
    out.push(el("h4", null, "지금 계산식이 맞은 비율"), bar("뉴스도 같은 쪽일 때", T[`${same}same`]), bar("뉴스는 반대쪽일 때", T[`${same}anti`]));
    out.push(el("small", "av-muted", "아래 두 줄의 차이가 클수록 뉴스를 넣을 값어치가 있어요. 세로선 = 50%(동전), 흐린 줄은 30번 미만이라 아직 믿을 수 없어요."));
    const xs = (raw.items || []).filter(i => i.wc || i.a);
    if (raw.day) out.push(el("h4", null, `${raw.day.slice(5).replace("-", "/")} 아침에 뉴스가 기운 주제${raw.retro ? " (시작 전에 연습으로 적은 것 — 성적에는 안 셈)" : ""}`));
    if (raw.day && !xs.length) out.push(el("p", "av-muted", "평소와 다르게 기운 주제가 없었어요."));
    const name = i => globalThis.ETFX?.BY?.get(i.t)?.ko || i.name;
    for (const i of xs) {
      const d = el("div", "nt-row"), s = i.a || i.wc, say = v => (v > 0 ? "좋은 소식 쪽" : "나쁜 소식 쪽");
      d.append(el("b", null, name(i)), el("span", `nt-tag ${s > 0 ? "good" : "bad"}`, i.a && i.wc && Math.sign(i.a) !== i.wc ? `AI ${say(i.a)} · 낱말 ${say(i.wc)}` : say(s)));
      if (i.m != null) d.append(el("small", null, `다음 거래일 ${i.m > 0 ? "+" : ""}${i.m}%`));
      if (i.y) d.append(el("div", "nt-why", `🤖 ${i.y}`));
      for (const [t, u] of i.h || []) { const a = el("a", null, t); if (/^https?:\/\//.test(u || "")) { a.href = u; a.target = "_blank"; a.rel = "noopener noreferrer"; } d.append(a); }
      out.push(d);
    }
    out.push(el("small", "av-muted", "값이 이미 오르내렸다는 기사(\"○○ 급등\")는 빼고 세요. 낱말로 세는 방법은 원자재·환율·채권에는 쓰지 않아요(좋은 소식이 꼭 값이 오르는 소식은 아니라서). 매매 신호가 아니에요."));
    host.replaceChildren(...out);
  }
  function box() {
    const d = el("details", "av-trust nt-box"), body = el("div"); d.id = "newsTest"; d.open = open;
    d.append(el("summary", null, "🧪 뉴스도 넣으면 더 잘 맞을까? (시험 중 — 예측에는 아직 안 써요)"), body);
    const fill = async () => { if (body.childElementCount) return; body.append(el("p", "av-muted", "불러오는 중…")); try { draw(body, await load()); } catch (e) { console.warn("news-test", e); body.replaceChildren(el("p", "av-muted", "지금은 불러오지 못했어요. 잠시 뒤 다시 펼쳐 주세요.")); } };
    d.addEventListener("toggle", () => { open = d.open; if (d.open) fill(); });
    if (open) fill();
    return d;
  }
  globalThis.NEWSTEST = { box };
  const css = document.createElement("style");
  css.textContent = `
.nt-box > div { min-width: 0; } .nt-prog { font-weight: 700; }
.nt-row { display: flex; flex-wrap: wrap; gap: 2px 8px; align-items: center; padding: 7px 0; border-bottom: 1px solid var(--line, #2a3340); } .nt-row small { color: var(--muted); }
.nt-row a, .nt-why { flex-basis: 100%; min-width: 0; font-size: 12.5px; } .nt-row a { color: var(--muted); text-decoration: none; overflow-wrap: anywhere; } .nt-row a:hover { text-decoration: underline; }
.nt-tag { font-size: 11.5px; font-weight: 700; padding: 1px 8px; border-radius: 999px; border: 1px solid currentColor; color: var(--muted); }`;
  document.head.append(css);
})();
