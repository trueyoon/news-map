// 💼 내 자산 탭 (2026-12-04 사용자 "개인이 비교할 수 있도록 개인의 투자상품·부동산 기록칸" → 1단계 주식·ETF, 저장 "내 DB 표(본인만 읽기)")
// - list-sort.js 가 불러옴(index.html 수정 없음). 옆 칸 탭 줄 [비교] 뒤에 [내 자산]을 붙이고 showTab 을 감쌈(compare.js 와 같은 방식, 기억 myTab·myHide·myAcct)
// - 표: my_holdings(로그인한 본인만 읽고 쓰고 지움) · my_prices(보유 종목 1년 종가) · my_quotes(당일 시세, 한국투자증권) · my_value_days(평일 16:10 평가액 기록)
//   종목 찾기·종가 받기는 서버 함수 my-assets(종목 코드만 보냄 — 수량·단가는 어디에도 안 보냄)
// - 보여 주는 것: 합계(평가액·매입·손익·오늘 변동) · 종목 카드(현재가·평가액·손익·비중·1년 그래프) · 담기·고치기·지우기 · 지금 보유 기준 1년 흐름 + 기록
// - 사라·팔라는 말 없음. 금액 숨기기(👁) — 화면을 남에게 보여 줄 때
(() => {
  if (typeof db === "undefined" || typeof el !== "function" || typeof showTab !== "function" || typeof $ !== "function") return;
  const DAY = 864e5, H = 36e5;
  const store = {
    get(k, d) { try { const v = JSON.parse(localStorage.getItem(k) || "null"); return v == null ? d : v; } catch { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* 기억 없음 */ } },
  };
  const LBL = { ko: "내 자산", en: "My assets", ja: "資産" };
  for (const k of Object.keys(LBL)) if (typeof T !== "undefined" && T[k]) T[k].tabMine = LBL[k];
  const lang = () => (typeof LANG === "string" ? LANG : "ko");

  // ── 탭·칸 ──
  const tabBtn = el("button", null, LBL[lang()] || LBL.ko);
  tabBtn.id = "tabMine"; tabBtn.type = "button"; tabBtn.dataset.i18n = "tabMine";
  tabBtn.setAttribute("role", "tab"); tabBtn.setAttribute("aria-controls", "mine"); tabBtn.setAttribute("aria-selected", "false");
  ($("tabCompare") || $("tabReflect") || $("tabMarket")).after(tabBtn);
  const panel = el("section");
  panel.id = "mine"; panel.setAttribute("role", "tabpanel"); panel.setAttribute("aria-labelledby", "tabMine");
  $("side").append(panel);
  const onTab = () => $("side").dataset.tab === "mine";
  const baseShow = showTab;
  // eslint-disable-next-line no-global-assign
  showTab = function (tab, symbol) {
    baseShow.call(this, tab, symbol);
    const on = tab === "mine";
    tabBtn.setAttribute("aria-selected", String(on));
    if (on) for (const id of ["tabNews", "tabMarket", "tabReflect", "tabCompare"]) $(id)?.setAttribute("aria-selected", "false");
    store.set("myTab", on);
    if (on) { if ($("filterPanel") && !$("filterPanel").hidden && typeof toggleFilter === "function") toggleFilter(false); load(); }
    requestAnimationFrame(() => { try { map?.resize(); } catch { /* 지도 준비 전 */ } });
  };
  tabBtn.addEventListener("click", () => showTab("mine"));

  // ── 숫자 ──
  const hidden = () => store.get("myHide", false);
  const won = v => (v == null || !isFinite(v) ? "–" : hidden() ? "•••••• 원" : `${Math.round(v).toLocaleString()}원`);
  const short = v => {          // 큰 금액 줄임: 1억 2,345만
    if (v == null || !isFinite(v)) return "–";
    if (hidden()) return "•••";
    const a = Math.abs(v), s = v < 0 ? "−" : "";
    if (a >= 1e8) { const e = Math.floor(a / 1e8), m = Math.round((a - e * 1e8) / 1e4); return `${s}${e}억${m ? ` ${m.toLocaleString()}만` : ""}`; }
    if (a >= 1e4) return `${s}${Math.round(a / 1e4).toLocaleString()}만`;
    return `${s}${Math.round(a).toLocaleString()}`;
  };
  const price = v => (v == null ? "–" : `${Number(v).toLocaleString(undefined, { maximumFractionDigits: 2 })}원`);
  const pct = v => (v == null || !isFinite(v) ? "–" : `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v).toFixed(2)}%`);
  const dirCls = v => (v > 0 ? "up" : v < 0 ? "down" : "flat");
  const arrow = v => (v > 0 ? "▲" : v < 0 ? "▼" : "");
  const md = d => { const [y, m, dd] = String(d).split("-"); return `${+y !== new Date().getFullYear() ? `${String(y).slice(2)}년 ` : ""}${+m}/${+dd}`; };
  const kst = t => new Date(t + 9 * H).toISOString();
  // 받은 시각 → 거래일(평일 09:00~15:30 장중, 그 밖은 마지막 평일) — live-quotes.js·서버 lib.js 와 같은 규칙(공휴일은 모름)
  function tradeInfo(ts) {
    const k = new Date(Date.parse(ts) + 9 * H), wd = k.getUTCDay(), mins = k.getUTCHours() * 60 + k.getUTCMinutes();
    let d = new Date(Date.UTC(k.getUTCFullYear(), k.getUTCMonth(), k.getUTCDate()));
    const open = wd >= 1 && wd <= 5 && mins >= 540 && mins < 930;
    if (!open && (wd === 0 || wd === 6 || mins < 540)) { do d = new Date(d.getTime() - DAY); while ([0, 6].includes(d.getUTCDay())); }
    return { day: d.toISOString().slice(0, 10), live: open, hm: kst(Date.parse(ts)).slice(11, 16) };
  }

  // ── 자료 ──
  let S = { holdings: null, prices: new Map(), quotes: new Map(), snaps: [], error: null, at: 0, loading: false };
  const noTable = e => /PGRST205|42P01|does not exist|Could not find the table/i.test(`${e?.code || ""} ${e?.message || ""}`);
  async function load(force = false) {
    if (S.loading) return;
    globalThis.MYHOMES?.load(force);       // 🏠 부동산(my-homes.js) — 따로 불러 다 되면 다시 그림
    if (!force && S.holdings && Date.now() - S.at < 5 * 60e3) return render();
    S.loading = true; if (!S.holdings) render();
    try {
      const h = await db.from("my_holdings").select("id,kind,code,name,qty,avg_price,bought_on,account,memo,created_at").order("created_at").limit(200);
      if (h.error) throw h.error;
      S.holdings = h.data || []; S.error = null;
      const codes = [...new Set(S.holdings.map(x => x.code))];
      S.prices = new Map(); S.quotes = new Map();
      if (codes.length) {
        const since = new Date(Date.now() - 370 * DAY).toISOString().slice(0, 10), rows = [];
        for (let off = 0; off < 20000; off += 1000) {
          const r = await db.from("my_prices").select("code,d,close").in("code", codes).gte("d", since).order("d").range(off, off + 999);
          if (r.error) throw r.error;
          rows.push(...r.data); if (r.data.length < 1000) break;
        }
        for (const r of rows) { if (!S.prices.has(r.code)) S.prices.set(r.code, []); S.prices.get(r.code).push({ d: r.d, close: Number(r.close) }); }
        const q = await db.from("my_quotes").select("code,ts,price,chg,pct").in("code", codes);
        if (!q.error) for (const r of q.data || []) S.quotes.set(r.code, r);
      }
      const v = await db.from("my_value_days").select("day,value,cost,n,missing").order("day").limit(2000);
      S.snaps = v.error ? [] : v.data || [];
      S.at = Date.now();
    } catch (e) { S.error = e; }
    S.loading = false;
    render();
  }
  // 종목 하나의 지금 값: 당일 시세가 마지막 종가보다 새 거래일이면 그 값
  function nowOf(code) {
    const ser = S.prices.get(code) || [], last = ser.at(-1), prev = ser.at(-2), q = S.quotes.get(code);
    if (q?.price > 0) {
      const t = tradeInfo(q.ts);
      if (!last || t.day > last.d) return { price: Number(q.price), day: t.day, live: t.live, hm: t.hm, chg: q.chg != null ? Number(q.chg) : null, pct: q.pct, src: "kis" };
    }
    if (last) return { price: last.close, day: last.d, live: false, chg: prev ? last.close - prev.close : null, pct: prev ? (last.close / prev.close - 1) * 100 : null, src: "close" };
    return null;
  }
  async function callFn(mode, params = {}) {
    const token = (await db.auth.getSession()).data.session?.access_token;
    if (!token) throw new Error("로그인이 필요해요");
    const r = await fetch(`${SUPABASE_URL}/functions/v1/my-assets?mode=${mode}&${new URLSearchParams(params)}`, { method: "POST",
      headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: "{}" });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || j.error) throw new Error(j.error || `서버 ${r.status}`);
    return j;
  }

  // ── 그리기 ──
  let editing = null;     // null | "new" | id
  let picked = null;      // 찾기에서 고른 종목
  let acct = store.get("myAcct", "");
  let view = store.get("myView", "list");   // list 종목 | mix 구성 | risk 위험 | news 소식 (2단계, my-insight.js)
  let focus = null;                          // 소식에서 펼칠 종목 코드
  const VIEWS = [["list", "📋 종목"], ["mix", "🧩 구성"], ["risk", "⚠️ 위험"], ["news", "📰 소식"], ["ai", "🤖 AI 해석"]];
  const ins = () => globalThis.MYINSIGHT;
  function render() {
    if (!onTab()) return;
    const keepY = panel.scrollTop;
    panel.replaceChildren();
    const head = el("div", "my-head");
    head.append(el("h3", "my-h", "💼 내 자산 · 주식·ETF·부동산"));
    const eye = el("button", "my-eye", hidden() ? "👁 금액 보이기" : "🙈 금액 숨기기");
    eye.type = "button"; eye.title = "화면을 남에게 보여 줄 때 금액을 가려요";
    eye.onclick = () => { store.set("myHide", !hidden()); render(); };
    head.append(eye);
    panel.append(head);
    panel.append(el("div", "my-priv", "🔒 이 기록은 이 사이트 DB 에 저장되고, 로그인한 나만 볼 수 있어요. 시세를 받을 때 종목 코드만 쓰고 수량·단가는 어디에도 보내지 않아요. 계좌번호·비밀번호는 넣지 마세요."));
    if (S.error) {
      panel.append(el("div", "my-err", noTable(S.error)
        ? "아직 저장할 표가 없어요 — SQL(my-assets/sql/my_setup.sql)을 Supabase SQL Editor 에서 실행하면 바로 쓸 수 있어요."
        : `불러오지 못했어요: ${S.error.message || S.error}`));
      const again = el("button", "my-btn", "다시 불러오기"); again.type = "button"; again.onclick = () => load(true);
      panel.append(again);
      return;
    }
    if (!S.holdings) { panel.append(el("div", "my-muted", "불러오는 중…")); return; }

    const accounts = [...new Set(S.holdings.map(h => h.account || "").filter(Boolean))].sort();
    if (acct && !accounts.includes(acct)) acct = "";
    const hs = S.holdings.filter(h => !acct || (h.account || "") === acct);
    const rows = hs.map(h => {
      const n = nowOf(h.code), qty = Number(h.qty), avg = Number(h.avg_price);
      const value = n ? qty * n.price : null, cost = qty * avg;
      return { h, n, qty, avg, value, cost, pl: value != null ? value - cost : null, plPct: value != null && cost > 0 ? (value / cost - 1) * 100 : null,
        day: n?.chg != null ? qty * n.chg : null };
    });
    const tot = rows.reduce((a, r) => ({ value: a.value + (r.value ?? r.cost), cost: a.cost + r.cost, day: a.day + (r.day ?? 0), dayN: a.dayN + (r.day != null ? 1 : 0), miss: a.miss + (r.value == null ? 1 : 0) }),
      { value: 0, cost: 0, day: 0, dayN: 0, miss: 0 });

    if (accounts.length > 1) {
      const seg = el("div", "my-seg");
      for (const a of ["", ...accounts]) {
        const b = el("button", a === acct ? "on" : null, a || "전체"); b.type = "button";
        b.onclick = () => { acct = a; store.set("myAcct", a); render(); };
        seg.append(b);
      }
      panel.append(seg);
    }

    // 전체 자산(주식·ETF + 부동산) — 집을 적었을 때만
    const all = globalThis.MYHOMES?.overall(rows.length ? tot.value : 0);
    if (all) panel.append(all);

    // 합계
    if (rows.length) {
      const sum = el("div", "my-sum");
      const pl = tot.value - tot.cost, plPct = tot.cost > 0 ? (tot.value / tot.cost - 1) * 100 : null;
      const big = el("div", "my-big");
      big.append(el("div", "my-lbl", `평가액${acct ? ` · ${acct}` : ""}`), el("div", "my-val", won(tot.value)), el("div", "my-short", hidden() ? "" : `약 ${short(tot.value)} 원`));
      const side = el("div", "my-kv");
      const kv = (k, v, cls) => { const r = el("div", "my-kvr"); r.append(el("span", null, k), el("b", cls || null, v)); side.append(r); };
      kv("매입 금액", won(tot.cost));
      kv("평가 손익", hidden() ? `••• (${pct(plPct)})` : `${arrow(pl)} ${short(Math.abs(pl))}원 (${pct(plPct)})`, dirCls(pl));
      if (tot.dayN) kv("오늘 변동", hidden() ? "•••" : `${arrow(tot.day)} ${short(Math.abs(tot.day))}원 (${pct(tot.value - tot.day > 0 ? tot.day / (tot.value - tot.day) * 100 : null)})`, dirCls(tot.day));
      kv("종목 수", `${rows.length}개`);
      sum.append(big, side);
      const asof = rows.map(r => r.n).filter(Boolean);
      const live = asof.find(n => n.src === "kis");
      const lastDay = asof.map(n => n.day).sort().at(-1);
      sum.append(el("div", "my-asof", `${lastDay ? `값 기준 ${md(lastDay)} ${live?.live ? `장중 ${live.hm} 📡 한국투자증권` : live ? "종가 📡 한국투자증권" : "종가 (공공데이터)"}` : ""}${tot.miss ? ` · 값을 아직 못 받은 ${tot.miss}종목은 매입 단가로 셈` : ""}`));
      panel.append(sum);
    }

    // 보기 고르기 (2단계)
    if (rows.length && ins()) {
      const vs = el("div", "my-seg my-views");
      for (const [k, l] of VIEWS) {
        const b = el("button", k === view ? "on" : null, l); b.type = "button";
        b.onclick = () => { view = k; focus = null; store.set("myView", k); render(); panel.scrollTop = 0; };
        vs.append(b);
      }
      panel.append(vs);
    }
    if (rows.length && ins() && view !== "list") {
      const ctx = { rows, S, hidden, short, pct, md, focus: c => { focus = c; render(); } };
      try { panel.append(view === "mix" ? ins().composition(ctx) : view === "risk" ? ins().risk(ctx) : view === "ai" && ins().ai ? ins().ai(ctx) : ins().news(ctx, focus)); }
      catch (e) { console.warn("my-insight", e); panel.append(el("div", "my-err", `계산하지 못했어요: ${e.message}`)); }
      panel.append(el("div", "my-note", "⚠ 지난 값과 지금 값을 정리한 기록이에요. 사라·팔라는 뜻이 아니고, 세금·수수료는 빠져 있어요."));
      if (!focus) panel.scrollTop = keepY;
      return;
    }

    // 담기 단추·칸
    const addBtn = el("button", "my-add", editing === "new" ? "닫기" : "＋ 종목·ETF 담기");
    addBtn.type = "button";
    addBtn.onclick = () => { editing = editing === "new" ? null : "new"; picked = null; render(); };
    panel.append(addBtn);
    if (editing === "new") panel.append(form(null));

    // 종목 카드
    if (!rows.length) panel.append(el("div", "my-muted", S.holdings.length ? "이 계좌에 담은 종목이 없어요." : "아직 담은 종목이 없어요. [＋ 종목·ETF 담기]로 가진 주식·ETF 를 적어 보세요."));
    rows.sort((a, b) => (b.value ?? b.cost) - (a.value ?? a.cost));
    for (const r of rows) panel.append(editing === r.h.id ? form(r.h) : card(r, tot.value));

    // 🏠 부동산
    if (globalThis.MYHOMES) panel.append(MYHOMES.section());

    // 흐름
    if (rows.length) panel.append(history(hs));
    panel.append(el("div", "my-note", "⚠ 지난 값과 지금 값을 정리한 기록이에요. 사라·팔라는 뜻이 아니고, 세금·수수료는 빠져 있어요. 종가는 금융위원회 공공데이터(다음 영업일 오후), 장중 값은 한국투자증권 Open API."));
    panel.scrollTop = keepY;
  }

  function card(r, total) {
    const { h, n } = r, c = el("div", "my-card");
    const top = el("div", "my-ctop");
    const nm = el("div", "my-name");
    nm.append(el("b", null, h.name), el("small", null, ` ${h.code} · ${h.kind === "etf" ? "ETF" : "주식"}${h.account ? ` · ${h.account}` : ""}`));
    top.append(nm, el("div", `my-pl ${dirCls(r.pl)}`, r.plPct == null ? "값 받는 중" : `${arrow(r.pl)} ${pct(r.plPct)}`));
    c.append(top);
    const g = el("div", "my-grid");
    const cell = (k, v, cls) => { const x = el("div", "my-cell"); x.append(el("span", null, k), el("b", cls || null, v)); g.append(x); };
    cell("지금 값", n ? `${price(n.price)}${n.src === "kis" ? (n.live ? " 📡" : " 📡종가") : ""}` : "–");
    cell("오늘", n?.pct != null ? `${arrow(n.chg)} ${pct(n.pct)}` : "–", dirCls(n?.chg));
    cell("평균 단가", price(r.avg));
    cell("수량", `${r.qty.toLocaleString()}주`);
    cell("평가액", hidden() ? "•••" : `${short(r.value ?? r.cost)}원`);
    cell("손익", r.pl == null ? "–" : hidden() ? "•••" : `${arrow(r.pl)} ${short(Math.abs(r.pl))}원`, dirCls(r.pl));
    c.append(g);
    const w = total > 0 ? (r.value ?? r.cost) / total * 100 : 0;
    const bar = el("div", "my-bar"); const fill = el("i"); fill.style.width = `${Math.min(100, w).toFixed(1)}%`; bar.append(fill);
    const wl = el("div", "my-w"); wl.append(el("span", null, `비중 ${w.toFixed(1)}%`), bar);
    c.append(wl);
    const ser = S.prices.get(h.code) || [];
    if (ser.length >= 5) c.append(spark(ser, r.avg, h.bought_on));
    const meta = [];
    if (h.bought_on) meta.push(`산 날 ${h.bought_on}`);
    if (ser.length >= 2) {
      const ys = ser.filter(x => x.d >= new Date(Date.now() - 365 * DAY).toISOString().slice(0, 10));
      const lo = Math.min(...ys.map(x => x.close)), hi = Math.max(...ys.map(x => x.close));
      if (n && hi > lo) meta.push(`1년 중 위치 ${Math.round((n.price - lo) / (hi - lo) * 100)}% (최저 ${lo.toLocaleString()} ~ 최고 ${hi.toLocaleString()})`);
    }
    if (h.memo) meta.push(`📝 ${h.memo}`);
    if (meta.length) c.append(el("div", "my-meta", meta.join(" · ")));
    const nc = ins()?.countOf(S.holdings || [], h.code) || 0;
    if (ins()) {
      const nb = el("button", "my-nb", nc ? `📰 최근 3일 소식 ${nc}건 보기` : "📰 최근 3일 소식 없음"); nb.type = "button"; nb.disabled = !nc;
      nb.onclick = () => { view = "news"; focus = h.code; store.set("myView", "news"); render(); };
      c.append(nb);
    }
    const act = el("div", "my-act");
    const ed = el("button", null, "고치기"); ed.type = "button"; ed.onclick = () => { editing = h.id; render(); };
    const del = el("button", "my-del", "지우기"); del.type = "button";
    del.onclick = async () => {
      if (!confirm(`'${h.name}' 기록을 지울까요? 지우면 되돌릴 수 없어요.`)) return;
      const r2 = await db.from("my_holdings").delete().eq("id", h.id);
      if (r2.error) return alert(`지우지 못했어요: ${r2.error.message}`);
      load(true);
    };
    const nv = el("a", null, "네이버 증권 ↗"); nv.href = `https://finance.naver.com/item/main.naver?code=${h.code}`; nv.target = "_blank"; nv.rel = "noopener";
    act.append(ed, del, nv);
    c.append(act);
    return c;
  }

  // 1년 종가 작은 그래프 + 평균 단가 점선
  function spark(ser, avg, bought) {
    const W = 320, Hh = 54, pad = 2, xs = ser.map(x => x.close), lo = Math.min(...xs, avg || Infinity), hi = Math.max(...xs, avg || -Infinity);
    const X = i => pad + i / (ser.length - 1) * (W - 2 * pad), Y = v => pad + (1 - (v - lo) / ((hi - lo) || 1)) * (Hh - 2 * pad);
    const ns = "http://www.w3.org/2000/svg", svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", `0 0 ${W} ${Hh}`); svg.setAttribute("class", "my-spark"); svg.setAttribute("preserveAspectRatio", "none");
    const up = xs.at(-1) >= (avg || xs[0]);
    const p = document.createElementNS(ns, "path");
    p.setAttribute("d", ser.map((x, i) => `${i ? "L" : "M"}${X(i).toFixed(1)},${Y(x.close).toFixed(1)}`).join(""));
    p.setAttribute("fill", "none"); p.setAttribute("stroke", up ? "var(--up)" : "var(--down)"); p.setAttribute("stroke-width", "1.6"); p.setAttribute("vector-effect", "non-scaling-stroke");
    if (avg > 0) {
      const l = document.createElementNS(ns, "line");
      l.setAttribute("x1", 0); l.setAttribute("x2", W); l.setAttribute("y1", Y(avg)); l.setAttribute("y2", Y(avg));
      l.setAttribute("stroke", "var(--muted)"); l.setAttribute("stroke-dasharray", "3 3"); l.setAttribute("vector-effect", "non-scaling-stroke");
      svg.append(l);
    }
    if (bought) {
      const i = ser.findIndex(x => x.d >= bought);
      if (i > 0) { const m = document.createElementNS(ns, "line"); m.setAttribute("x1", X(i)); m.setAttribute("x2", X(i)); m.setAttribute("y1", 0); m.setAttribute("y2", Hh); m.setAttribute("stroke", "var(--accent, #6366f1)"); m.setAttribute("stroke-width", "1"); m.setAttribute("vector-effect", "non-scaling-stroke"); svg.append(m); }
    }
    svg.append(p);
    const t = document.createElementNS(ns, "title");
    t.textContent = `${ser[0].d} ~ ${ser.at(-1).d} 종가 · 점선 = 평균 단가${bought ? " · 세로줄 = 산 날" : ""}`;
    svg.append(t);
    const box = el("div", "my-sp"); box.append(svg, el("small", null, `1년 종가 (${md(ser[0].d)}~${md(ser.at(-1).d)}) · 점선 = 내 평균 단가${bought ? " · 세로줄 = 산 날" : ""}`));
    return box;
  }

  // 지금 보유 수량 기준 1년 흐름(산 날 전은 뺌) + 평일 16:10 기록
  function history(hs) {
    const box = el("div", "my-hist");
    box.append(el("div", "my-sub", "📈 내 자산 흐름"));
    const days = [...new Set(hs.flatMap(h => (S.prices.get(h.code) || []).map(x => x.d)))].sort();
    const lastClose = new Map();
    const idx = new Map(hs.map(h => [h.code, 0]));
    const pts = [];
    for (const d of days) {
      let v = 0, c = 0, any = false;
      for (const h of hs) {
        if (h.bought_on && d < h.bought_on) continue;
        const ser = S.prices.get(h.code) || [];
        let i = idx.get(h.code);
        while (i < ser.length && ser[i].d <= d) { lastClose.set(h.code, ser[i].close); i++; }
        idx.set(h.code, i);
        const p = lastClose.get(h.code);
        if (p == null) continue;
        v += Number(h.qty) * p; c += Number(h.qty) * Number(h.avg_price); any = true;
      }
      if (any) pts.push({ d, v, c });
    }
    if (pts.length < 5) { box.append(el("div", "my-muted", "종가를 받는 중이에요 — 종목을 담고 잠시 뒤 다시 열면 1년 흐름이 보여요.")); }
    else {
      const W = 600, Hh = 150, pad = 4, all = pts.flatMap(p => [p.v, p.c]), lo = Math.min(...all), hi = Math.max(...all);
      const X = i => pad + i / (pts.length - 1) * (W - 2 * pad), Y = v => pad + (1 - (v - lo) / ((hi - lo) || 1)) * (Hh - 2 * pad);
      const ns = "http://www.w3.org/2000/svg", svg = document.createElementNS(ns, "svg");
      svg.setAttribute("viewBox", `0 0 ${W} ${Hh}`); svg.setAttribute("class", "my-chart"); svg.setAttribute("preserveAspectRatio", "none");
      const path = (key, color, dash) => {
        const p = document.createElementNS(ns, "path");
        p.setAttribute("d", pts.map((x, i) => `${i ? "L" : "M"}${X(i).toFixed(1)},${Y(x[key]).toFixed(1)}`).join(""));
        p.setAttribute("fill", "none"); p.setAttribute("stroke", color); p.setAttribute("stroke-width", key === "v" ? "2" : "1.3");
        if (dash) p.setAttribute("stroke-dasharray", "4 4");
        p.setAttribute("vector-effect", "non-scaling-stroke"); svg.append(p);
      };
      path("c", "var(--muted)", true); path("v", "var(--accent, #6366f1)");
      // 기록(평일 16:10) 점
      const pos = new Map(pts.map((p, i) => [p.d, i]));
      for (const s of S.snaps) {
        if (acct) break;                     // 기록은 전체 합계라 계좌를 고르면 안 그림
        const i = pos.get(s.day); if (i == null) continue;
        const c = document.createElementNS(ns, "circle"); c.setAttribute("cx", X(i)); c.setAttribute("cy", Y(Number(s.value))); c.setAttribute("r", "3"); c.setAttribute("fill", "var(--text)"); svg.append(c);
      }
      const tip = el("div", "my-tip", "그래프 위에 올리면 그날 값");
      svg.addEventListener("pointermove", e => {
        const b = svg.getBoundingClientRect(), i = Math.max(0, Math.min(pts.length - 1, Math.round((e.clientX - b.left) / b.width * (pts.length - 1)))), p = pts[i];
        tip.textContent = `${p.d} · 평가액 ${hidden() ? "•••" : `${short(p.v)}원`} · 매입 ${hidden() ? "•••" : `${short(p.c)}원`} (${pct((p.v / p.c - 1) * 100)})`;
      });
      box.append(svg, tip);
      const f = pts[0], l = pts.at(-1);
      box.append(el("div", "my-muted", `실선 = 평가액, 점선 = 매입 금액. ${md(f.d)} → ${md(l.d)}: ${hidden() ? "" : `${short(f.v)}원 → ${short(l.v)}원 `}(지금 가진 수량으로 다시 계산 — 사고판 기록은 없어서, 산 날을 적은 종목은 그날부터 셈)`));
    }
    box.append(el("div", "my-muted", S.snaps.length
      ? `🗓 실제 기록 ${S.snaps.length}일 (평일 16:10 마다 그날 평가액을 한 줄씩 남겨요 — 그래프의 점)`
      : "🗓 평일 16:10 마다 그날 평가액을 한 줄씩 기록해요 — 아직 기록 쌓는 중."));
    return box;
  }

  // 담기·고치기 칸
  function form(h) {
    const f = el("div", "my-form");
    const isNew = !h;
    let cur = isNew ? picked : { kind: h.kind, code: h.code, name: h.name };
    if (isNew) {
      f.append(el("div", "my-sub", "＋ 종목·ETF 담기"));
      const q = el("input", "my-in"); q.type = "search"; q.placeholder = "이름이나 6자리 코드 (예: 삼성전자, TIGER 미국S&P500, 069500)";
      const res = el("div", "my-res");
      let t = null, seq = 0;
      q.oninput = () => {
        clearTimeout(t);
        const v = q.value.trim();
        if (v.length < 2 && !/^\d+$/.test(v)) { res.replaceChildren(); return; }
        t = setTimeout(async () => {
          const my = ++seq;
          res.replaceChildren(el("small", "my-muted", "찾는 중…"));
          try {
            const j = await callFn("search", { q: v });
            if (my !== seq) return;
            res.replaceChildren();
            if (!j.items?.length) res.append(el("small", "my-muted", "못 찾았어요 — 이름 일부만 넣어 보세요."));
            for (const it of j.items || []) {
              const b = el("button", cur?.code === it.code ? "on" : null); b.type = "button";
              b.append(el("b", null, it.name), el("small", null, ` ${it.code} · ${it.market || (it.kind === "etf" ? "ETF" : "")} · ${Number(it.close).toLocaleString()}원 (${md(it.d)})`));
              b.onclick = () => { picked = { ...it }; render(); };
              res.append(b);
            }
          } catch (e) { if (my === seq) res.replaceChildren(el("small", "my-err", `찾지 못했어요: ${e.message}`)); }
        }, 400);
      };
      if (!cur) { f.append(q, res); setTimeout(() => q.focus(), 0); return f; }
      const chosen = el("div", "my-chosen");
      chosen.append(el("b", null, cur.name), el("small", null, ` ${cur.code} · ${cur.kind === "etf" ? "ETF" : "주식"}`));
      const again = el("button", "my-link", "다른 종목"); again.type = "button"; again.onclick = () => { picked = null; render(); };
      chosen.append(again);
      f.append(chosen);
    } else f.append(el("div", "my-sub", `고치기 · ${h.name} (${h.code})`));

    const accounts = [...new Set((S.holdings || []).map(x => x.account || "").filter(Boolean))];
    const field = (label, input, hint) => { const w = el("label", "my-fld"); w.append(el("span", null, label), input); if (hint) w.append(el("small", null, hint)); f.append(w); return input; };
    const qty = field("수량 (주)", Object.assign(el("input", "my-in"), { type: "number", min: "0", step: "any", inputMode: "decimal", value: h ? h.qty : "" }));
    const avg = field("평균 단가 (원)", Object.assign(el("input", "my-in"), { type: "number", min: "0", step: "any", inputMode: "decimal", value: h ? h.avg_price : (cur?.close ?? "") }),
      isNew ? "증권사 앱의 '평균 단가(매입가)'를 적어요. 처음엔 최근 종가로 채워 둠." : null);
    const on = field("처음 산 날 (모르면 비움)", Object.assign(el("input", "my-in"), { type: "date", value: h?.bought_on || "", max: new Date(Date.now() + 9 * H).toISOString().slice(0, 10) }));
    const ac = field("계좌 이름 (선택)", Object.assign(el("input", "my-in"), { type: "text", maxLength: 20, placeholder: "예: 연금, ISA, 일반", value: h?.account || acct || "" }), "계좌번호는 넣지 마세요 — 이름만.");
    if (accounts.length) { const dl = el("datalist"); dl.id = "myAcctList"; for (const a of accounts) { const o = el("option"); o.value = a; dl.append(o); } f.append(dl); ac.setAttribute("list", "myAcctList"); }
    const memo = field("메모 (선택)", Object.assign(el("input", "my-in"), { type: "text", maxLength: 100, value: h?.memo || "" }));
    const msg = el("div", "my-msg");
    const save = el("button", "my-save", isNew ? "저장" : "고친 내용 저장"); save.type = "button";
    const cancel = el("button", "my-btn", "취소"); cancel.type = "button"; cancel.onclick = () => { editing = null; picked = null; render(); };
    save.onclick = async () => {
      const qv = Number(qty.value), av = Number(avg.value), a = ac.value.trim();
      if (!(qv > 0)) return (msg.textContent = "수량을 0보다 크게 적어 주세요.");
      if (!(av >= 0) || avg.value === "") return (msg.textContent = "평균 단가를 적어 주세요.");
      if (/\d{6,}|\d+-\d+-\d+/.test(a)) return (msg.textContent = "계좌번호처럼 보여요 — 계좌 '이름'만 적어 주세요.");
      const row = { qty: qv, avg_price: av, bought_on: on.value || null, account: a || null, memo: memo.value.trim() || null };
      save.disabled = true; msg.textContent = "저장하는 중…";
      const r = isNew
        ? await db.from("my_holdings").insert({ ...row, kind: cur.kind, code: cur.code, name: cur.name })
        : await db.from("my_holdings").update(row).eq("id", h.id);
      if (r.error) { save.disabled = false; msg.textContent = `저장하지 못했어요: ${r.error.message}`; return; }
      if (isNew && !S.prices.has(cur.code)) {
        msg.textContent = "저장했어요 — 1년 종가를 받는 중…(몇 초)";
        try { await callFn("refresh", { codes: cur.code }); } catch (e) { console.warn("my-assets refresh", e); }
      }
      editing = null; picked = null;
      load(true);
    };
    const btns = el("div", "my-act"); btns.append(save, cancel);
    f.append(btns, msg);
    return f;
  }

  globalThis.MYASSETS = { load, state: () => S, render };
  { const sc = document.createElement("script"); sc.src = "my-insight.js"; sc.onload = () => render(); document.head.append(sc); }
  { const sc = document.createElement("script"); sc.src = "my-homes.js"; sc.onload = () => { if (onTab()) MYHOMES.load(); }; document.head.append(sc); }
  if (store.get("myTab", false)) setTimeout(() => showTab("mine"), 0);
  // 로그인 직후 표가 비어 있으면 다시
  setInterval(() => { if (onTab() && !document.hidden && Date.now() - S.at > 5 * 60e3) load(true); }, 60e3);

  const css = document.createElement("style");
  css.textContent = `
#side:not([data-tab="mine"]) #mine { display: none; }
#side[data-tab="mine"] > :not(.side-top):not(#mine) { display: none !important; }
#side[data-tab="mine"] #filterBtn { display: none; }
#mine { padding: 10px 12px 16px; overflow-y: auto; display: grid; gap: 10px; align-content: start; }
#mine, #mine * { word-break: keep-all; overflow-wrap: anywhere; }
.my-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.my-h { margin: 0; font-size: 17px; }
.my-eye, .my-btn, .my-add, .my-act button, .my-link { font: inherit; font-size: 12.5px; padding: 4px 12px; border-radius: 999px; border: 1px solid var(--line); background: transparent; color: var(--text); cursor: pointer; }
.my-add { border: 1px dashed var(--accent, #6366f1); justify-self: start; padding: 6px 14px; font-weight: 700; }
.my-priv { font-size: 12px; color: var(--muted); line-height: 1.5; border-left: 3px solid var(--accent, #6366f1); padding: 2px 0 2px 8px; }
.my-err { color: #f59e0b; font-size: 13px; line-height: 1.5; }
.my-muted { color: var(--muted); font-size: 12.5px; line-height: 1.5; }
.my-note { color: var(--muted); font-size: 11.5px; line-height: 1.5; }
.my-seg { display: flex; flex-wrap: wrap; gap: 4px; }
.my-seg button { font: inherit; font-size: 12.5px; padding: 3px 12px; border-radius: 999px; border: 1px solid var(--line); background: transparent; color: var(--muted); cursor: pointer; }
.my-seg button.on { color: var(--text); font-weight: 800; border-color: var(--accent, #6366f1); background: color-mix(in srgb, var(--accent, #6366f1) 18%, transparent); }
.my-sum { border: 1px solid var(--line); border-radius: 14px; padding: 12px 14px; display: grid; grid-template-columns: minmax(0, 1.1fr) minmax(0, 1fr); gap: 10px 16px; background: color-mix(in srgb, var(--accent, #6366f1) 6%, transparent); }
.my-lbl { font-size: 12px; color: var(--muted); font-weight: 700; }
.my-val { font-size: 24px; font-weight: 800; letter-spacing: -0.3px; line-height: 1.2; }
.my-short { font-size: 12px; color: var(--muted); }
.my-kv { display: grid; gap: 3px; align-content: center; }
.my-kvr { display: flex; justify-content: space-between; gap: 8px; font-size: 13px; } .my-kvr span { color: var(--muted); }
.my-asof { grid-column: 1 / -1; font-size: 11.5px; color: var(--muted); }
.my-card { border: 1px solid var(--line); border-radius: 12px; padding: 10px 12px; display: grid; gap: 7px; }
.my-ctop { display: flex; justify-content: space-between; align-items: baseline; gap: 8px; }
.my-name b { font-size: 15px; } .my-name small { color: var(--muted); font-size: 11.5px; }
.my-pl { font-size: 16px; font-weight: 800; white-space: nowrap; }
.my-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 4px 10px; }
.my-cell { display: grid; } .my-cell span { font-size: 11px; color: var(--muted); } .my-cell b { font-size: 13.5px; }
.my-w { display: flex; align-items: center; gap: 8px; font-size: 11.5px; color: var(--muted); } .my-w span { white-space: nowrap; }
.my-bar { flex: 1; height: 6px; border-radius: 3px; background: color-mix(in srgb, var(--muted) 20%, transparent); overflow: hidden; }
.my-bar i { display: block; height: 100%; background: var(--accent, #6366f1); }
.my-sp { display: grid; gap: 2px; } .my-sp small { font-size: 10.5px; color: var(--muted); }
.my-spark { width: 100%; height: 54px; display: block; }
.my-meta { font-size: 11.5px; color: var(--muted); line-height: 1.5; }
.my-act { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; } .my-act a { font-size: 12px; color: var(--muted); }
.my-del { color: #f87171 !important; border-color: color-mix(in srgb, #f87171 50%, var(--line)) !important; }
.my-hist { border: 1px solid var(--line); border-radius: 12px; padding: 10px 12px; display: grid; gap: 6px; }
.my-sub { font-size: 14px; font-weight: 800; }
.my-chart { width: 100%; height: 150px; display: block; touch-action: pan-y; }
.my-tip { font-size: 12px; color: var(--text); min-height: 1.4em; }
.my-form { border: 1px solid var(--accent, #6366f1); border-radius: 12px; padding: 10px 12px; display: grid; gap: 8px; background: color-mix(in srgb, var(--accent, #6366f1) 5%, transparent); }
.my-in { width: 100%; box-sizing: border-box; padding: 7px 10px; border-radius: 8px; border: 1px solid var(--line); background: var(--bg); color: var(--text); font: inherit; font-size: 14px; }
.my-fld { display: grid; gap: 3px; } .my-fld > span { font-size: 12px; font-weight: 700; color: var(--muted); } .my-fld small { font-size: 11px; color: var(--muted); }
.my-res { display: grid; gap: 4px; max-height: 320px; overflow-y: auto; }
.my-res button { font: inherit; text-align: left; padding: 6px 10px; border-radius: 8px; border: 1px solid var(--line); background: transparent; color: var(--text); cursor: pointer; }
.my-res button:hover, .my-res button.on { border-color: var(--accent, #6366f1); }
.my-res small, .my-chosen small { color: var(--muted); font-size: 11.5px; }
.my-chosen { display: flex; flex-wrap: wrap; align-items: baseline; gap: 6px; font-size: 15px; }
.my-link { padding: 2px 10px; font-size: 11.5px; }
.my-views { position: sticky; top: -10px; z-index: 2; background: var(--panel, var(--bg)); padding: 6px 0; }
.my-views button { font-size: 13px; padding: 5px 13px; }
.my-nb { justify-self: start; font: inherit; font-size: 12px; padding: 3px 11px; border-radius: 999px; border: 1px solid var(--line); background: transparent; color: var(--text); cursor: pointer; }
.my-nb:disabled { color: var(--muted); cursor: default; opacity: .7; }
.my-save { font-weight: 800; border-color: var(--accent, #6366f1) !important; background: color-mix(in srgb, var(--accent, #6366f1) 22%, transparent) !important; }
.my-msg { font-size: 12.5px; color: var(--muted); min-height: 1.2em; }
@media (max-width: 600px) { .my-sum { grid-template-columns: 1fr; } .my-val { font-size: 22px; } .my-views { gap: 3px; } .my-views button { font-size: 12px; padding: 4px 8px; } }
`;
  document.head.append(css);
})();
