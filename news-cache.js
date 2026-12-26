// 받은 뉴스를 브라우저에 보관 (2026-12-23, 사용자 "시작해 줘"). 무료 전송량(한 달 5GB)을 다 써서 사이트가 멈춘 뒤 만듦.
// 왜: 뉴스 지도를 열 때마다 3일치 약 4만 4천 건(압축해도 약 5MB)을 통째로 받았음.
// 이제: 사흘에 한 번만 통째로 받아 이 브라우저(IndexedDB)에 두고, 다시 열 때는 그 뒤에 들어온 것만 받음.
//   - 지진·재난 기관(USGS·EMSC·BMKG·JMA)은 규모가 바뀌거나 지워지므로 매번 새로 받아 바꿔 끼움(몇백 건).
//   - 통째로 받는 것은 사흘에 한 번(KEEP, 2026-12-27 — 예전엔 하루 한 번). 서버에서 지워진 글(Bluesky 에서 내린 글 등)은 하루 한 번 번호 목록만 받아 견줘서 뺌(alive).
//   - 사람마다 보이는 뉴스가 달라서(회원에겐 숨기는 출처) 로그인한 사람이 다르면 안 씀. 로그아웃하면 지움.
//   - 보관이 안 되는 브라우저(사생활 보호 모드 등)이거나 무엇이든 어긋나면 예전처럼 통째로 받음.
// index.html 의 load() 가 NEWSCACHE.load(통째로 받는 함수, 언제부터) 를 부름. 그 전에 불러와야 해서 index.html 에 한 줄로 넣음.
(function (g) {
  const VER = 1, H = 3600e3, DAY = 24 * H, KEEP = 3 * DAY, LAP = 10 * 60e3, SAVE = 5 * 60e3;
  const LIVE = ["USGS", "EMSC", "BMKG", "JMA"];      // 나중에 고쳐지거나 지워지는 줄
  const t = s => Date.parse(s), iso = ms => new Date(ms).toISOString();

  // ── 순수 계산 (Node 에서 시험) ──
  // 보관한 것이 이번에 쓸 만한지
  const usable = (base, { uid, since, now }) => !!base && base.ver === VER && base.uid === uid && !!uid
    && now - base.at < KEEP && now >= base.at && t(base.since) <= t(since) && base.rows.length > 0;
  // 보관한 것 + 새로 받은 것 → 주소마다 한 줄(뒤에 온 것이 이김). 고쳐지는 기관은 방금 받은 것만
  function merge(base, add, fresh, live) {
    const m = new Map();
    for (const list of [base, add, fresh]) for (const r of list) if (!LIVE.includes(r.source_name)) m.set(r.url, r);
    for (const r of live) m.set(r.url, r);
    return [...m.values()];
  }
  // 서버에서 지워진 글(Bluesky 에서 내린 글 등) 빼기: 지금 서버에 있는 번호 목록과 견줌. 목록이 이상하게 짧으면(받다 끊김) 그대로 둠
  const alive = (rows, ids, from) => { const s = new Set(ids), k = rows.filter(r => t(r.published_at) < from || s.has(r.id)); return k.length >= rows.length * 0.8 ? k : null; };
  // 예전 load() 가 나눠 받던 세 묶음과 같은 모양: [뉴스(최신 cap 건), 공식 발표, 한국·북한 뉴스]
  function parts(rows, since, cap) {
    const from = t(since), s = rows.map(r => [t(r.published_at), r]).filter(x => x[0] >= from)
      .sort((a, b) => b[0] - a[0] || b[1].id - a[1].id).map(x => x[1]);
    const media = s.filter(r => r.source_type !== "official");
    return [media.slice(0, cap), s.filter(r => r.source_type === "official").slice(0, 5000),
      media.filter(r => r.country === "South Korea" || r.country === "North Korea").slice(0, 5000)];
  }
  const newest = rows => rows.reduce((m, r) => Math.max(m, t(r.collected_at) || 0), 0);

  // ── 브라우저 보관함 ──
  let idb = null;
  const open = () => idb ||= new Promise((ok, no) => {
    const r = indexedDB.open("newsmap", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("kv");
    r.onsuccess = () => ok(r.result);
    r.onerror = r.onblocked = () => no(r.error || new Error("보관함을 못 엶"));
    setTimeout(() => no(new Error("보관함이 느림")), 3000);
  }).catch(e => { idb = null; throw e; });
  const tx = async (mode, fn) => { const d = await open(); return new Promise((ok, no) => {
    const x = d.transaction("kv", mode), q = fn(x.objectStore("kv"));
    x.oncomplete = () => ok(q?.result); x.onerror = x.onabort = () => no(x.error);
  }); };
  const get = k => tx("readonly", s => s.get(k));

  // ── 화면에서 씀 ──
  let cur = null;                       // { at, win(보관 기간), upto, add: Map(주소 → 줄), saved } — 지금 보관 중인 묶음
  const clean = r => Object.fromEntries(COLS.split(",").map(c => [c, r[c]]));
  const uidOf = async () => (await db.auth.getSession()).data?.session?.user?.id || null;
  let gen = 0;                          // 로그아웃하면 늘어남 → 그 전에 받던 것은 보관하지 않음
  const clear = () => { cur = null; gen++; return tx("readwrite", s => s.clear()).catch(() => {}); };

  async function load(full, since) {
    watch();
    const uid = await uidOf().catch(() => null), now = Date.now();
    let base = null, add = null;
    try { base = await get("base"); if (usable(base, { uid, since, now })) add = await get("add"); else base = null; } catch { base = null; }
    if (base) {
      if (add?.at !== base.at) add = { rows: [], upto: newest(base.rows) };
      // 보관한 기간 전체에 대해 새것을 받음(지금 24시간만 보고 있어도, 나중에 3일로 바꾸면 빠진 것이 없게)
      const win = base.win ?? base.at - t(base.since), span = iso(now - win), q = () => db.from("news").select(COLS).gte("published_at", span);
      const [fresh, live] = await Promise.all([
        fetchRows(() => q().gt("collected_at", iso(add.upto - LAP)).order("collected_at", { ascending: false }).order("id", { ascending: false }), 30000),
        fetchRows(() => q().in("source_name", LIVE).order("published_at", { ascending: false }).order("id", { ascending: false }), 5000),
      ]);
      const had = new Set(base.rows.map(r => r.url));
      cur = { at: base.at, win, upto: Math.max(add.upto, newest(fresh)), add: new Map(add.rows.map(r => [r.url, r])), had, saved: 0 };
      for (const r of fresh) if (!had.has(r.url)) cur.add.set(r.url, clean(r));
      let all = merge(base.rows, add.rows, fresh, live);
      if (now - (base.checked ?? base.at) > DAY) {      // 하루 한 번: 서버에서 지워진 글 빼고, 기간이 지난 글도 정리해 다시 보관
        const from = t(span), ids = await fetchRows(() => db.from("news").select("id").gte("published_at", span).order("id"), 60000).catch(() => null);
        const k = ids && alive(all.filter(r => t(r.published_at) >= from), ids.map(r => r.id), from);
        if (k) {
          all = k;
          const b = { ver: VER, uid, at: base.at, win, since: span, checked: now, rows: k }, c = cur, g0 = gen;
          c.had = new Set(k.map(r => r.url)); c.add = new Map();
          tx("readwrite", s => { if (g0 !== gen) return; s.put({ at: b.at, upto: c.upto, rows: [] }, "add"); return s.put(b, "base"); }).catch(() => {});
        }
      }
      setTimeout(save, 3000);
      return parts(all, since, NEWS_CAP);
    }
    const g0 = gen, got = await full();
    if (uid) setTimeout(() => {
      if (g0 !== gen) return;
      const m = new Map(got.flat().map(r => [r.url, clean(r)])), rows = [...m.values()];
      if (!rows.length) return;
      const b = { ver: VER, uid, at: now, since, rows };
      tx("readwrite", s => { s.delete("add"); return s.put(b, "base"); })
        .then(() => { cur = { at: now, win: now - t(since), upto: newest(rows), add: new Map(), had: new Set(m.keys()), saved: Date.now() }; }).catch(() => {});
    }, 2000);
    return got;
  }

  // 새로고침으로 들어온 새 소식도 보관(5분마다·화면을 떠날 때) — 다음에 열 때 더 적게 받게
  function save() {
    if (!cur) return;
    const c = cur;
    let n = 0, top = c.upto;
    for (const it of items) {
      if (it._c <= c.upto - LAP || c.had.has(it.url)) continue;
      if (!c.add.has(it.url)) { c.add.set(it.url, clean(it)); n++; }
      if (it._c > top) top = it._c;
    }
    // 지금 보는 기간이 보관한 기간보다 짧으면 옛날 날짜의 새 소식이 빠졌을 수 있어 "여기까지 받음"을 안 올림
    if (t(sinceIso()) <= Date.now() - c.win + 60e3) c.upto = top;
    if (!n && c.saved) return;
    c.saved = Date.now();
    tx("readwrite", s => s.put({ at: c.at, upto: c.upto, rows: [...c.add.values()] }, "add")).catch(() => {});
  }
  let watching = false;
  function watch() {
    if (watching) return;
    watching = true;
    setInterval(save, SAVE);
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") save(); });
    db.auth.onAuthStateChange(ev => { if (ev === "SIGNED_OUT") clear(); });
  }

  const api = { load, clear, usable, merge, alive, parts, newest, VER };
  g.NEWSCACHE = api;
  if (typeof module !== "undefined") module.exports = api;
})(globalThis);
