// 중요 공시 골라내기 (2026-11-18 사용자 요청). DART 공시 중 주가에 크게 닿는 종류만(수주·유상증자·자사주·최대주주 변경·합병·거래정지·실적 …).
// - 대상: 유가증권시장·코스닥 상장사만("(유가)…", "(코스닥)…" — 비상장 "(기타)"·코넥스 빼고). [첨부정정](첨부 서류만 고침)은 뺌, [기재정정]은 "정정" 표시.
// - 종류 규칙은 TYPES 한 곳(보고서 이름 정규식, 위에서부터 먼저 맞는 것). 2026-11-18 실제 3일치 2,727건의 보고서 이름으로 고름 — 분기보고서·일괄신고서·IR 같은 일상 공시는 뺌.
// - 화면: ① 시세 탭 "뉴스에 많이 나온 종목" 아래 "중요 공시" 묶음(종류 버튼으로 거르기, 누르면 뉴스 탭 + 그 공시 팝업 — 상위 200 종목이면 주가 그래프)
//         ② 뉴스 목록 카드에 "📌 수주·계약" 같은 표시. 좋다·나쁘다 판단은 안 붙임(매매 신호로 읽히지 않게).
// - 같은 회사·같은 종류가 기간 안에 여러 번이면 가장 최근 것 하나만(정정 공시가 여러 번 올라오는 것).
// - 2026-11-18 "공시 뒤 주가 통계": 묶음 위에 고른 종류(또는 전체)의 과거 공시 뒤 주가 표 — 다음날·5·20거래일, 시장(코스피·코스닥) 대비 중간값·오른 비율·건수
//   (DB 보기 ev_stats, 서버 함수 evstats 가 하루 두 번 계산. 정정 공시 제외, 30건 미만은 "표본 적음"으로 흐리게). 줄마다 그 공시의 실제 움직임(ev_returns, 시장 대비).
// - 2026-12-22 보기 쉽게(사용자 요청): 종류를 다섯 묶음(GROUPS)으로 색을 나누고, 줄마다 쉬운 말 설명(plain — 공시 이름만 보고 붙임, 지어내지 않음) + 원래 이름,
//   날짜별로 묶음, 처음 15건 → [더 보기]. 과거 주가 표는 한 종류를 고르면 큰 숫자, 전체·묶음이면 접어 둠(종류마다 한 줄).
// stock-link.js 가 불러옴(index.html 수정 없음). renderMarket()·card() 를 감쌈. 시세 탭 필터의 "중요 공시"로 끌 수 있음.
(function (g) {
  // [이름 열쇠, 보고서 이름 정규식]
  const TYPES = [
    ["contract", /단일판매[ㆍ·]?공급계약체결/],
    ["contractEnd", /단일판매[ㆍ·]?공급계약해지/],
    ["rights", /유상증자결정/],
    ["bonus", /무상증자결정/],
    ["bond", /(전환사채권|신주인수권부사채권|교환사채권)발행결정/],
    ["buyback", /자기주식취득(신탁계약체결)?결정|주식소각결정|자기주식소각결정/],
    ["selfSell", /자기주식처분결정|자기전환사채매도결정/],
    ["owner", /최대주주\s*변경/],
    ["mna", /회사합병결정|회사분할(합병)?결정|주식교환[ㆍ·]?이전결정|영업(양수|양도)결정|타법인주식및출자증권(취득|처분)결정|유형자산(취득|처분|양수|양도)결정|공개매수/],
    ["halt", /주권매매거래정지|상장폐지|관리종목|상장적격성|불성실공시법인|투자주의환기|기업심사위원회|매출액미달/],
    ["earnings", /영업\(?잠정\)?실적|영업실적등에대한전망|매출액또는손익구조/],
    ["dividend", /현금[ㆍ·]?현물배당결정/],
    ["reduce", /감자결정/],
    ["risk", /회생절차|부도발생|해산사유발생|영업정지|생산중단|파산|자본잠식|파생상품거래손실|횡령[ㆍ·]?배임|소송등의제기|중대재해/],
    ["key", /투자판단관련주요경영사항|기업가치제고계획|대표이사변경|풍문또는보도에대한해명|조회공시/],
  ];
  const NAMES = {
    ko: { contract: "수주·공급계약", contractEnd: "계약 해지", rights: "유상증자", bonus: "무상증자", bond: "CB·BW 발행", buyback: "자사주 취득·소각", selfSell: "자사주 처분",
      owner: "최대주주 변경", mna: "합병·인수·자산 거래", halt: "거래정지·상장 관련", earnings: "실적", dividend: "배당", reduce: "감자", risk: "위험 사건", key: "주요 경영사항" },
    en: { contract: "Supply contract", contractEnd: "Contract ended", rights: "Rights offering", bonus: "Bonus issue", bond: "CB/BW issue", buyback: "Buyback/cancel", selfSell: "Treasury sale",
      owner: "New largest holder", mna: "M&A / assets", halt: "Trading halt / listing", earnings: "Earnings", dividend: "Dividend", reduce: "Capital cut", risk: "Risk event", key: "Key mgmt. matter" },
    ja: { contract: "受注・供給契約", contractEnd: "契約解除", rights: "有償増資", bonus: "無償増資", bond: "CB・BW発行", buyback: "自社株取得・消却", selfSell: "自社株処分",
      owner: "筆頭株主変更", mna: "合併・買収・資産取引", halt: "売買停止・上場関連", earnings: "業績", dividend: "配当", reduce: "減資", risk: "リスク事象", key: "主要経営事項" },
  };
  const HEAD = /^\((유가|코스닥|코넥스|기타)\)\s*(.+?)\s+-\s+(.+)$/;
  // DART 공시 하나 → {type, market, company, report, fix} 또는 null
  function classify(it) {
    if (!it || it.source_name !== "DART 공시") return null;
    const m = HEAD.exec(String(it.title || ""));
    if (!m || (m[1] !== "유가" && m[1] !== "코스닥")) return null;
    const report = m[3];
    if (/\[첨부정정\]|\[첨부추가\]/.test(report)) return null;
    const hit = TYPES.find(([, re]) => re.test(report));
    if (!hit) return null;
    return { type: hit[0], market: m[1] === "유가" ? "KOSPI" : "KOSDAQ", company: m[2].trim(), report: report.replace(/\[[^\]]*\]/g, "").trim(), fix: /\[기재정정\]/.test(report) };
  }
  // 종류 묶음 — 색은 "무슨 일인지"를 나눌 뿐, 좋고 나쁨이 아님
  const GROUPS = [["biz", "🏭", ["contract", "contractEnd", "earnings", "key"]], ["fund", "💰", ["rights", "bonus", "bond", "reduce"]], ["share", "🔁", ["buyback", "selfSell", "dividend"]],
    ["own", "🤝", ["owner", "mna"]], ["warn", "⚠️", ["halt", "risk"]]];
  const groupOf = type => GROUPS.find(([, , ts]) => ts.includes(type))?.[0] || "biz";
  // 공시 이름 → 쉬운 말(한국어). 위에서부터 먼저 맞는 것. 이름에 있는 사실만 풀어 씀.
  const EASY = [
    [/단일판매.*해지/, "맺었던 공급 계약이 중간에 끝남"], [/단일판매.*체결/, "물건이나 서비스를 공급하는 계약을 맺음"],
    [/유상증자/, "새 주식을 찍어 돈을 모으기로 함"], [/무상증자/, "주주에게 새 주식을 돈을 받지 않고 나눠 주기로 함"], [/감자결정/, "자본금을 줄이기로 함(감자)"],
    [/자기전환사채매도/, "회사가 갖고 있던 전환사채를 팔기로 함"], [/전환사채권발행/, "주식으로 바꿀 수 있는 빚(전환사채)을 내기로 함"],
    [/신주인수권부사채권발행/, "새 주식을 살 권리가 붙은 빚(신주인수권부사채)을 내기로 함"], [/교환사채권발행/, "회사가 가진 주식으로 바꿔 주는 빚(교환사채)을 내기로 함"],
    [/소각결정/, "자기 회사 주식을 없애기로 함(소각)"], [/자기주식취득신탁/, "금융회사에 맡겨 자기 회사 주식을 사기로 함"], [/자기주식취득/, "자기 회사 주식을 사들이기로 함"], [/자기주식처분/, "갖고 있던 자기 회사 주식을 내놓기로 함(처분)"],
    [/최대주주변경.*담보.*(해제|취소|해지)/, "최대주주의 주식 담보 계약이 끝남"], [/최대주주변경.*담보/, "최대주주가 주식을 담보로 맡김 — 담보가 처분되면 최대주주가 바뀔 수 있음"],
    [/최대주주변경.*양수도.*(해제|취소|해지)/, "최대주주가 바뀌는 주식 매매 계약이 취소됨"], [/최대주주변경.*양수도/, "최대주주가 바뀌는 주식 매매 계약을 맺음"], [/최대주주변경/, "가장 많은 주식을 가진 주주(최대주주)가 바뀜"],
    [/분할합병/, "회사를 나눠 다른 회사와 합치기로 함"], [/회사합병/, "다른 회사와 합치기로 함(합병)"], [/회사분할/, "회사를 둘 이상으로 나누기로 함(분할)"], [/주식교환|주식이전/, "주식을 맞바꿔 모회사·자회사 관계를 만들기로 함"],
    [/영업양수/, "다른 회사의 사업을 사들이기로 함"], [/영업양도/, "하던 사업을 다른 곳에 넘기기로 함"], [/타법인주식.*취득/, "다른 회사의 주식을 사기로 함"], [/타법인주식.*처분/, "갖고 있던 다른 회사 주식을 팔기로 함"],
    [/유형자산(취득|양수)/, "땅·건물·설비 같은 자산을 사기로 함"], [/유형자산(처분|양도)/, "땅·건물·설비 같은 자산을 팔기로 함"], [/공개매수/, "정해진 값에 주식을 공개적으로 사들이는 일(공개매수)에 대한 서류"],
    [/거래정지.*해제|거래재개/, "주식 거래 정지가 풀리는 일에 대한 안내"], [/매매거래정지/, "주식 거래가 멈춤"], [/불성실공시법인지정예고/, "공시 규칙을 어겨 '불성실공시법인'으로 지정될 수 있다는 예고"],
    [/불성실공시법인/, "공시 규칙을 어긴 '불성실공시법인' 지정에 대한 공시"], [/관리종목.*(우려|추가)/, "관리종목(거래소가 따로 주의해서 보는 종목) 지정 우려에 대한 안내"],
    [/관리종목/, "관리종목(거래소가 따로 주의해서 보는 종목)에 대한 안내"], [/상장적격성|기업심사위원회/, "상장을 유지해도 되는지 따지는 심사에 대한 공시"], [/상장폐지/, "상장폐지(시장에서 빠지는 일)와 관련된 안내"],
    [/투자주의환기/, "투자에 주의가 필요한 종목 지정에 대한 안내"], [/매출액미달/, "매출이 기준에 못 미친 일에 대한 공시"],
    [/실적등에대한전망/, "회사가 내다보는 앞으로의 실적을 알림"], [/매출액또는손익구조/, "매출이나 이익이 1년 전과 크게 달라졌다고 알림"], [/실적/, "아직 확정 전인 실적(잠정)을 알림"], [/배당결정/, "주주에게 배당을 주기로 함"],
    [/파산신청기각/, "파산 신청이 받아들여지지 않음(기각)"], [/파산/, "파산과 관련된 공시"], [/회생절차/, "회생절차(빚을 조정해 회사를 살리는 절차)와 관련된 공시"], [/부도발생/, "부도가 남"], [/해산사유/, "회사 문을 닫는 사유가 생김(해산)"],
    [/영업정지/, "영업을 멈추는 일에 대한 공시"], [/생산중단/, "생산을 멈춤"], [/자본잠식/, "쌓인 손실이 자본금을 갉아먹은 상태(자본잠식)에 대한 공시"], [/파생상품거래손실/, "파생상품 거래에서 손실이 남"], [/횡령/, "횡령·배임과 관련된 공시"],
    [/소송.*경영권/, "경영권을 둘러싼 소송에 대한 공시"], [/소송/, "소송에 대한 공시"], [/중대재해/, "큰 산업재해(중대재해)가 일어남"],
    [/임상시험/, "임상시험에 대한 소식"], [/주요경영사항/, "투자 판단에 닿을 만한 회사 소식"], [/기업가치제고/, "기업 가치를 높이겠다는 계획을 알림"], [/대표이사변경/, "대표이사가 바뀜"], [/풍문|보도에대한해명/, "소문이나 보도에 대한 회사의 답"], [/조회공시/, "거래소가 물어본 일에 대한 공시"],
  ];
  // 보고서 이름 → {name 깔끔한 원래 이름, extra 괄호 속 덧붙임, sub 자회사 일인지, easy 쉬운 말 또는 null}
  function plain(report) {
    const sub = /(자회사의|종속회사의)\s*주요경영사항/.test(report);
    let r = String(report || "").replace(/\((자회사의|종속회사의)\s*주요경영사항\)/g, "").replace(/\((자율|공정)공시\)/g, "").replace(/주요사항보고서\(([^()]+)\)/, "$1").trim();
    const i = r.indexOf("(");
    const name = (i > 0 ? r.slice(0, i) : r).trim();
    let extra = i > 0 ? r.slice(i).trim().replace(/^\(/, "").replace(/\)$/, "").replace(/\)\s*\(/g, " · ").trim() : "";
    while ((extra.match(/\)/g) || []).length > (extra.match(/\(/g) || []).length && extra.endsWith(")")) extra = extra.slice(0, -1);
    const flat = r.replace(/[\sㆍ·]/g, "");
    return { name, extra, sub, easy: EASY.find(([re]) => re.test(flat))?.[1] || null };
  }
  g.DARTKEY = { TYPES, classify, GROUPS, groupOf, plain };
  if (typeof document === "undefined" || typeof card !== "function" || typeof el !== "function") return;   // Node 시험이면 여기까지

  const TX = {
    ko: { stHead: "이런 공시 뒤, 주가는 어땠나 (지난 기록 · 시장 대비)", stAll: "모든 종류", stOpen: "종류별로 보기", grp: { biz: "계약·실적·경영", fund: "돈 모으기", share: "자사주·배당", own: "주인·합병", warn: "거래정지·위험" }, kindAll: "묶음 전체", today: "오늘", yest: "어제", cnt: n => `${n}건`, subco: "자회사 일", upS: "오른 비율", tap: "누르면 회사 정보와 공시 원문이 열려요.", hz: { 1: "다음날", 5: "5거래일 뒤", 20: "20거래일 뒤" }, med: "중간값", up: "오른 비율", nn: "건수", few: "표본 적음",
      stNote: "장부(2026-10-20부터)의 공시로 계산해 매일 늘어나요. 시장 대비 = 종목 수익률 − 같은 기간 코스피·코스닥 수익률. 정정 공시·주식 병합 같은 기계적 변화가 낀 기간은 빼요. 지난 평균일 뿐 앞으로도 그렇다는 뜻이 아니에요.",
      vsMkt: "시장 대비", head: "중요 공시", sub: n => `코스피·코스닥 회사가 낸 공시 중 주가에 닿을 만한 것 ${n}건.`, all: "전체", fix: "정정", empty: "이 기간에 중요 공시가 없어요.", more: n => `${n}건 더 보기`, filt: "중요 공시",
      note: "DART 공시 중 수주·증자·자사주·최대주주 변경·합병·거래정지·실적 같은 종류만 골랐어요(같은 회사·같은 종류는 가장 최근 것 하나). 좋고 나쁨은 판단하지 않아요. 출처: 금융감독원 DART." },
    en: { stHead: "What prices did after such filings (past, vs market)", stAll: "All kinds", stOpen: "By kind", grp: { biz: "Business", fund: "Raising money", share: "Buyback / dividend", own: "Ownership / M&A", warn: "Halts / risks" }, kindAll: "Whole group", today: "Today", yest: "Yesterday", cnt: n => `${n}`, subco: "subsidiary", upS: "beat mkt", tap: "Click a row for company info and the original filing.", hz: { 1: "Next day", 5: "5 days", 20: "20 days" }, med: "Median", up: "Beat market", nn: "Count", few: "few cases",
      stNote: "Built from the ledger (since 2026-10-20) and grows daily. vs market = stock return − KOSPI/KOSDAQ return over the same days. Amended filings and periods with mechanical jumps (splits, reverse splits) are excluded. Past averages only — not a forecast.",
      vsMkt: "vs mkt", head: "Key filings", sub: n => `KOSPI/KOSDAQ companies, ${n} in the loaded period.`, all: "All", fix: "amended", empty: "No key filings in this period.", more: n => `Show ${n} more`, filt: "Key filings",
      note: "Only DART filings of high-impact kinds (contracts, share issues, buybacks, control changes, M&A, halts, earnings). Latest one per company and kind. No good/bad judgment. Source: FSS DART." },
    ja: { stHead: "このような開示の後、株価は（過去の記録・市場比）", stAll: "全種類", stOpen: "種類別に見る", grp: { biz: "契約・業績・経営", fund: "資金調達", share: "自社株・配当", own: "株主・合併", warn: "売買停止・リスク" }, kindAll: "グループ全体", today: "今日", yest: "昨日", cnt: n => `${n}件`, subco: "子会社", upS: "上回った割合", tap: "押すと会社情報と開示原文が開きます。", hz: { 1: "翌日", 5: "5営業日後", 20: "20営業日後" }, med: "中央値", up: "上回った割合", nn: "件数", few: "件数少",
      stNote: "台帳（2026-10-20〜）の開示で計算し、毎日増えます。市場比 = 銘柄の騰落率 − 同期間のKOSPI・KOSDAQ。訂正開示と株式併合など機械的な変化を含む期間は除外。過去の平均で、今後を示すものではありません。",
      vsMkt: "市場比", head: "重要開示", sub: n => `KOSPI・KOSDAQ上場企業、読み込んだ期間で${n}件。`, all: "すべて", fix: "訂正", empty: "この期間に重要開示はありません。", more: n => `さらに${n}件`, filt: "重要開示",
      note: "DART開示のうち受注・増資・自社株・筆頭株主変更・合併・売買停止・業績などの種類だけ（同じ会社・種類は最新の1件）。良し悪しは判断しません。出典：金融監督院 DART。" },
  };
  const tx = (k, ...a) => { const v = (TX[LANG] || TX.ko)[k]; return typeof v === "function" ? v(...a) : v; };
  const sgn = v => `${v > 0 ? "▲" : v < 0 ? "▼" : ""}${Math.abs(v).toFixed(1)}%`;
  const cls = v => (v > 0 ? "up" : v < 0 ? "down" : "flat");
  // 종류별 통계(ev_stats, 한 시간마다) / 공시별 실제 움직임(ev_returns, 보이는 줄만)
  let stats = null, statsAt = 0, statsLoading = null;
  function loadStats() {
    if (stats && Date.now() - statsAt < 3600e3) return Promise.resolve(stats);
    return statsLoading || (statsLoading = (async () => {
      try {
        const { data, error } = await db.from("ev_stats").select("type,h,n,med_ab,up_pct");
        if (!error && data) { stats = new Map(data.map(r => [`${r.type}|${r.h}`, r])); statsAt = Date.now(); }
      } catch { /* 다음에 다시 */ } finally { statsLoading = null; }
      return stats;
    })());
  }
  const rets = new Map();
  async function loadRets(urls) {
    const want = urls.filter(u => !rets.has(u));
    if (!want.length) return false;
    for (const u of want) rets.set(u, null);
    try {
      const { data, error } = await db.from("ev_returns").select("url,r1,m1,r5,m5,r20,m20").in("url", want);
      if (error) { for (const u of want) rets.delete(u); return false; }
      for (const r of data || []) rets.set(r.url, r);
    } catch { for (const u of want) rets.delete(u); return false; }
    return true;
  }
  // 종류 하나 = 큰 숫자 세 칸 / 여러 종류 = 접어 두고 종류마다 한 줄
  let statOpen = false;
  const statCell = (key, h) => {
    const r = stats?.get(`${key}|${h}`), c = el("div", "dk-sc");
    c.append(el("small", null, tx("hz")[h]));
    if (!r) { c.append(el("b", "flat", "—")); return c; }
    c.append(el("b", cls(r.med_ab), sgn(+r.med_ab)), el("span", null, `${tx("upS")} ${r.up_pct}%`), el("span", "dim", `${tx("cnt", r.n.toLocaleString())}${r.n < 30 ? ` · ${tx("few")}` : ""}`));
    if (r.n < 30) c.classList.add("dk-few");
    return c;
  };
  function statCard(keys, one) {
    if (one) {
      const box = el("div", `dk-stat dk-g-${groupOf(keys[0])}`);
      box.append(el("div", "dk-stat-h", `📊 ${tx("stHead")}`));
      const row = box.appendChild(el("div", "dk-scs"));
      row.append(...[1, 5, 20].map(h => statCell(keys[0], h)));
      box.append(el("p", "dk-stat-note", tx("stNote")));
      return box;
    }
    const box = el("details", "dk-stat");
    box.open = statOpen;
    box.addEventListener("toggle", () => { statOpen = box.open; });
    const sum = box.appendChild(el("summary", "dk-stat-h", `📊 ${tx("stHead")}`));
    sum.append(el("small", null, tx("stOpen")));
    const tbl = box.appendChild(el("div", "dk-stat-t"));
    tbl.append(el("span"), ...[1, 5, 20].map(h => el("b", null, tx("hz")[h])));
    for (const k of keys) {
      tbl.append(el("span", `lbl dk-g-${k === "all" ? "none" : groupOf(k)}`, k === "all" ? tx("stAll") : nameOf(k)));
      for (const h of [1, 5, 20]) {
        const r = stats?.get(`${k}|${h}`), c = tbl.appendChild(el("span", "v"));
        if (!r) { c.append(el("i", "flat", "—")); continue; }
        c.append(el("i", cls(r.med_ab), sgn(+r.med_ab)), el("small", null, `${r.up_pct}%`), el("small", null, tx("cnt", r.n.toLocaleString())));
        if (r.n < 30) { c.classList.add("dk-few"); c.title = tx("few"); }
      }
    }
    box.append(el("p", "dk-stat-note", `${tx("med")} · ${tx("upS")} · ${tx("nn")}. ${tx("stNote")}`));
    return box;
  }
  const nameOf = k => (NAMES[LANG] || NAMES.ko)[k];

  const cache = new WeakMap();
  const info = it => { if (!cache.has(it)) cache.set(it, classify(it)); return cache.get(it); };

  // ── 뉴스 카드 표시 ──
  const baseCard = card;
  card = function (it, inPopup, priority) {
    const box = baseCard(it, inPopup, priority);
    try {
      const d = info(it);
      if (d) box.querySelector(".meta")?.append(el("span", "chip dartkey", `📌 ${nameOf(d.type)}${d.fix ? ` · ${tx("fix")}` : ""}`));
    } catch (e) { console.warn("dart-key", e); }
    return box;
  };

  // ── 시세 탭 묶음 ──
  for (const k of Object.keys(TX)) if (T[k]?.mFilt) T[k].mFilt.dart = TX[k].filt;
  if (typeof MKT_FILTER !== "undefined" && !MKT_FILTER.includes("dart")) MKT_FILTER.splice(MKT_FILTER.includes("stocks") ? 1 : 0, 0, "dart");
  let pick = local.get("dartPick", "all");
  const SHOW = 15, STEP = 30;
  let limit = SHOW;
  const inPick = d => pick === "all" || (pick.startsWith("g:") ? groupOf(d.type) === pick.slice(2) : d.type === pick);
  const dayKey = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 10);          // 한국 날짜
  const LOC = { ko: "ko-KR", en: "en-US", ja: "ja-JP" };
  const dayName = ms => {
    const k = dayKey(ms), rel = k === dayKey(Date.now()) ? tx("today") : k === dayKey(Date.now() - 86400e3) ? tx("yest") : "";
    return `${rel ? `${rel} · ` : ""}${new Intl.DateTimeFormat(LOC[LANG] || LOC.ko, { timeZone: "Asia/Seoul", month: "long", day: "numeric", weekday: "short" }).format(ms)}`;
  };
  const clock = ms => new Date(ms + 9 * 3600e3).toISOString().slice(11, 16);
  function pickList() {
    const seen = new Map();
    for (const it of items) {                                   // items 는 최신순 → 같은 회사·종류는 처음 것(가장 최근)만
      const d = info(it);
      if (!d) continue;
      const k = `${d.company}|${d.type}`;
      if (!seen.has(k)) seen.set(k, { it, d });
    }
    return [...seen.values()];
  }
  function draw(sec) {
    const all = pickList();
    const counts = new Map();
    for (const x of all) counts.set(x.d.type, (counts.get(x.d.type) || 0) + 1);
    const gCount = ts => ts.reduce((n, k) => n + (counts.get(k) || 0), 0);
    const curG = pick === "all" ? null : pick.startsWith("g:") ? pick.slice(2) : groupOf(pick);
    if (pick !== "all" && !all.some(x => inPick(x.d))) { pick = "all"; return draw(sec); }
    const go = key => { pick = key; limit = SHOW; local.set("dartPick", key); draw(sec); };
    const mk = (box, key, label, n, on, cn) => {
      const b = box.appendChild(el("button", `${cn || ""}${on ? " on" : ""}`.trim() || null));
      b.type = "button"; b.setAttribute("aria-pressed", String(on));
      b.append(el("span", null, label), el("small", null, n.toLocaleString()));
      b.addEventListener("click", () => go(key));
    };
    // 첫 줄: 다섯 묶음 / 둘째 줄: 고른 묶음 안의 종류(두 가지 이상일 때)
    const tabs = el("div", "dk-tabs");
    mk(tabs, "all", tx("all"), all.length, pick === "all");
    for (const [k, ic, ts] of GROUPS) if (gCount(ts)) mk(tabs, `g:${k}`, `${ic} ${tx("grp")[k]}`, gCount(ts), curG === k, `dk-g-${k}`);
    const kinds = curG ? GROUPS.find(([k]) => k === curG)[2].filter(k => counts.has(k)) : [];
    const chips = kinds.length > 1 ? el("div", `dk-chips dk-g-${curG}`) : null;
    if (chips) {
      mk(chips, `g:${curG}`, tx("kindAll"), gCount(kinds), pick.startsWith("g:"));
      for (const k of kinds) mk(chips, k, nameOf(k), counts.get(k), pick === k);
    }
    const shown = all.filter(x => inPick(x.d)), view = shown.slice(0, limit);
    const perDay = new Map();
    for (const { it } of shown) perDay.set(dayKey(it._t), (perDay.get(dayKey(it._t)) || 0) + 1);
    const lists = [];
    let ul = null, day = "";
    for (const { it, d } of view) {
      if (dayKey(it._t) !== day) {
        day = dayKey(it._t);
        const h = el("h4", "dk-day", dayName(it._t)); h.append(el("small", null, tx("cnt", perDay.get(day).toLocaleString())));
        lists.push(h, ul = el("ul", "dk-list"));
      }
      const p = plain(d.report);
      const li = ul.appendChild(el("li", `dk-g-${groupOf(d.type)}`));
      const b = li.appendChild(el("button", "dk-row"));
      b.type = "button";
      const top = b.appendChild(el("div", "dk-top"));
      top.append(el("b", null, d.company), el("small", null, (LANG === "ko" ? { KOSPI: "코스피", KOSDAQ: "코스닥" } : {})[d.market] || d.market), el("span", `dk-type dk-${d.type}`, nameOf(d.type)));
      if (d.fix) top.append(el("span", "dk-tag", tx("fix")));
      if (p.sub) top.append(el("span", "dk-tag", tx("subco")));
      const tm = top.appendChild(el("span", "dk-time")); tm.append(el("b", null, clock(it._t)), el("small", null, ago(it._t)));
      const easy = LANG === "ko" ? p.easy : null;
      if (easy) b.append(el("div", "dk-easy", easy));
      const ft = b.appendChild(el("div", "dk-foot"));
      if (p.extra) ft.append(el("div", "dk-extra", p.extra));
      ft.append(el("div", easy ? "dk-rep" : "dk-rep main", p.name));
      const rr = rets.get(it.url);
      if (rr) {
        const bits = [1, 5, 20].filter(h => rr[`r${h}`] != null && rr[`m${h}`] != null).map(h => [h, rr[`r${h}`] - rr[`m${h}`]]);
        if (bits.length) {
          const line = b.appendChild(el("div", "dk-ret"));
          line.append(el("small", null, tx("vsMkt")));
          for (const [h, v] of bits) { const c = line.appendChild(el("span", "dk-rb", `${tx("hz")[h]} `)); c.append(el("b", cls(v), sgn(v))); }
        }
      }
      b.title = it.title;
      b.addEventListener("click", () => { showTab("news"); openItem(it, true); });
    }
    const parts = [el("h3", null, tx("head")), el("p", "dk-sub", `${tx("sub", all.length)} ${tx("tap")}`), tabs];
    if (chips) parts.push(chips);
    const one = !!curG && (!pick.startsWith("g:") || kinds.length === 1);
    const keys = one ? [pick.startsWith("g:") ? kinds[0] : pick] : curG ? kinds : ["all", ...GROUPS.flatMap(([, , ts]) => ts).filter(k => counts.has(k))];
    if (stats) parts.push(statCard(keys, one));
    else loadStats().then(s => { if (s && sec.isConnected) draw(sec); });
    parts.push(...(view.length ? lists : [el("p", "empty", tx("empty"))]));
    if (shown.length > view.length) {
      const m = el("button", "dk-more", tx("more", Math.min(STEP, shown.length - view.length)));
      m.type = "button"; m.append(el("small", null, `${view.length} / ${shown.length}`));
      m.addEventListener("click", () => { limit += STEP; draw(sec); });
      parts.push(m);
    }
    parts.push(el("p", "mnote", tx("note")));
    sec.replaceChildren(...parts);
    loadRets(view.map(x => x.it.url)).then(changed => { if (changed && sec.isConnected) draw(sec); });
  }
  let token = 0;
  async function fill(my) {
    const sec = el("section", "dk-mkt");
    const stk = $("market").querySelector(".stk-mkt");
    stk ? stk.after(sec) : $("market").prepend(sec);
    for (let i = 0; !items.length && i < 30; i++) {             // 뉴스가 아직 안 왔으면 잠깐 기다림(최대 1분)
      await new Promise(r => setTimeout(r, 2000));
      if (my !== token) return sec.remove();
    }
    if (my !== token || !sec.isConnected) return;
    draw(sec);
  }
  if (typeof renderMarket === "function") {
    const baseRender = renderMarket;
    renderMarket = function () {
      baseRender();
      try { const my = ++token; if (market && market.latest.size && !hiddenMkt.has("dart")) fill(my); } catch (e) { console.warn("dart-key", e); }
    };
    if (market) renderMarket();
  }

  const css = document.createElement("style");
  css.textContent = `
.card .chip.dartkey { border: 1px solid #f59e0b; color: #f59e0b; background: transparent; font-weight: 700; }
.dk-mkt { --dk-biz: #38bdf8; --dk-fund: #a78bfa; --dk-share: #2dd4bf; --dk-own: #fbbf24; --dk-warn: #f87171; container-type: inline-size; }
html[data-theme="light"] .dk-mkt { --dk-biz: #0369a1; --dk-fund: #6d28d9; --dk-share: #0f766e; --dk-own: #b45309; --dk-warn: #b91c1c; }
.dk-g-biz { --dk: var(--dk-biz); } .dk-g-fund { --dk: var(--dk-fund); } .dk-g-share { --dk: var(--dk-share); } .dk-g-own { --dk: var(--dk-own); } .dk-g-warn { --dk: var(--dk-warn); }
.dk-sub { margin: -4px 2px 12px; font-size: 13.5px; line-height: 1.5; color: var(--muted); }
.dk-tabs { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 6px; margin: 0 0 10px; }
.dk-tabs button { --k: var(--dk, var(--accent)); display: flex; align-items: center; justify-content: space-between; gap: 6px; min-height: 42px; padding: 6px 12px; font: inherit; font-size: 14px; font-weight: 700; text-align: left;
  color: var(--text); background: var(--panel-2); border: 1px solid var(--line); border-left: 4px solid var(--k); border-radius: 10px; cursor: pointer; }
.dk-tabs button small { font-size: 13px; font-weight: 700; color: var(--muted); font-variant-numeric: tabular-nums; }
.dk-tabs button:hover { border-color: var(--k); }
.dk-tabs button.on { border-color: var(--k); background: color-mix(in srgb, var(--k) 20%, var(--panel-2)); } .dk-tabs button.on small { color: var(--text); }
.dk-chips { display: flex; flex-wrap: wrap; gap: 6px; margin: 0 0 10px; }
.dk-chips button { font: inherit; font-size: 13px; background: none; border: 1px solid var(--line); border-radius: 999px; padding: 5px 12px; color: var(--text); cursor: pointer; }
.dk-chips button.on { border-color: var(--dk); color: var(--dk); font-weight: 700; }
.dk-chips small { color: var(--muted); font-size: 12px; margin-left: 5px; }
.dk-day { display: flex; align-items: baseline; gap: 8px; margin: 16px 2px 8px; font-size: 15.5px; font-weight: 800; color: var(--text); } .dk-day small { font-size: 13px; font-weight: 600; color: var(--muted); }
.dk-list { list-style: none; margin: 0; padding: 0; display: grid; gap: 7px; }
.dk-list li { display: flex; align-items: stretch; border: 1px solid var(--line); border-left: 5px solid var(--dk); border-radius: 11px; background: var(--panel-2); overflow: hidden; }
.dk-list li:hover, .dk-list li:focus-within { border-color: var(--dk); }
.dk-list .dk-row { flex: 1; min-width: 0; display: block; text-align: left; font: inherit; background: none; border: 0; padding: 10px 6px 10px 12px; color: var(--text); cursor: pointer; }
.dk-top { display: flex; align-items: center; gap: 4px 7px; flex-wrap: wrap; }
.dk-top > b { font-size: 16.5px; font-weight: 800; letter-spacing: -.01em; }
.dk-top > small { color: var(--muted); font-size: 12px; }
.dk-type { font-size: 12px; font-weight: 800; border-radius: 999px; padding: 2px 9px; color: var(--dk); background: color-mix(in srgb, var(--dk) 15%, transparent); white-space: nowrap; }
.dk-tag { font-size: 11.5px; font-weight: 700; border-radius: 6px; padding: 1px 6px; color: var(--muted); border: 1px solid var(--line); }
.dk-time { margin-left: auto; display: inline-flex; align-items: baseline; gap: 6px; white-space: nowrap; font-variant-numeric: tabular-nums; } .dk-time b { font-size: 14px; font-weight: 700; } .dk-time small { font-size: 12px; color: var(--muted); }
.dk-easy, .dk-rep.main { margin-top: 4px; font-size: 14.5px; line-height: 1.5; color: var(--text); word-break: keep-all; overflow-wrap: anywhere; }
.dk-foot { display: flex; flex-wrap: wrap; align-items: baseline; gap: 1px 9px; margin-top: 3px; }
.dk-extra { font-size: 13px; line-height: 1.5; font-weight: 600; color: var(--dk); overflow-wrap: anywhere; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
.dk-rep { font-size: 12px; color: var(--muted); overflow-wrap: anywhere; }
.dk-ret { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin-top: 7px; font-size: 13px; font-variant-numeric: tabular-nums; } .dk-ret small { font-size: 12px; color: var(--muted); }
.dk-rb { padding: 2px 8px; border-radius: 7px; background: var(--bg); border: 1px solid var(--line); }
.dk-mkt .dk-list li > .qk-ask { align-self: center; margin: 0 10px 0 4px; padding: 6px 10px; font-size: 12px; flex: none; }
.dk-more { display: flex; justify-content: center; align-items: center; gap: 8px; width: 100%; margin: 10px 0 0; min-height: 44px; font: inherit; font-size: 14.5px; font-weight: 700; color: var(--text); background: var(--panel-2); border: 1px solid var(--line); border-radius: 11px; cursor: pointer; }
.dk-more:hover { border-color: var(--accent); } .dk-more small { font-size: 12.5px; font-weight: 600; color: var(--muted); }
.dk-stat { border: 1px solid var(--line); border-radius: 11px; padding: 11px 13px; margin: 0 0 10px; background: var(--panel-2); }
.dk-stat-h { font-size: 14px; font-weight: 800; line-height: 1.45; } summary.dk-stat-h { cursor: pointer; } summary.dk-stat-h small { margin-left: 8px; font-size: 12.5px; font-weight: 600; color: var(--muted); }
.dk-scs { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 7px; margin-top: 9px; }
.dk-sc { display: grid; gap: 1px; padding: 9px 11px; border-radius: 9px; background: var(--bg); border: 1px solid var(--line); font-size: 12.5px; font-variant-numeric: tabular-nums; } .dk-sc small, .dk-sc .dim { color: var(--muted); font-size: 12px; } .dk-sc b { font-size: 20px; }
.dk-stat-t { display: grid; grid-template-columns: minmax(90px, auto) repeat(3, minmax(0, 1fr)); gap: 0 10px; margin-top: 8px; font-size: 13.5px; font-variant-numeric: tabular-nums; }
.dk-stat-t > * { padding: 6px 0; border-top: 1px solid var(--line); } .dk-stat-t > :nth-child(-n+4) { border-top: 0; }
.dk-stat-t > b { font-size: 12.5px; color: var(--muted); font-weight: 700; } .dk-stat-t .lbl { font-weight: 700; color: var(--dk, var(--text)); } .dk-stat-t .v { display: flex; flex-wrap: wrap; gap: 0 7px; align-items: baseline; } .dk-stat-t i { font-style: normal; font-weight: 800; } .dk-stat-t small { font-size: 12px; color: var(--muted); white-space: nowrap; }
.dk-mkt i.up, .dk-mkt b.up { color: var(--up); } .dk-mkt i.down, .dk-mkt b.down { color: var(--down); } .dk-mkt .flat { color: var(--muted); }
.dk-few { opacity: .6; }
.dk-stat-note { margin: 9px 0 0; font-size: 12px; color: var(--muted); line-height: 1.55; }
@container (max-width: 480px) {
  .dk-tabs { grid-template-columns: repeat(2, minmax(0, 1fr)); } .dk-tabs button { font-size: 13.5px; padding: 6px 9px; }
  .dk-list li { position: relative; } .dk-list .dk-row { padding-right: 10px; } .dk-row > :last-child { padding-right: 72px; min-height: 28px; }
  .dk-mkt .dk-list li > .qk-ask { position: absolute; right: 8px; bottom: 8px; margin: 0; } .dk-time small { display: none; }
}`;
  document.head.append(css);
})(typeof globalThis !== "undefined" ? globalThis : this);
