// 📍 내 지역 호재 규칙 (2026-12-21 사용자 "내가 지정한 지역의 호재를 알 수 있게 구 단위로") — 화면(re-good-area.js)과 Node 시험(news-site/supabase/functions/re-good/test.mjs)이 같이 씀. 외부 부품 없음.
// 왜 따로: 전체 호재(re-good-core.js)는 부동산 주제 제목만 세서 구 하나로 보면 한 달에 0~3건뿐 → 고른 구는 뉴스 표를 직접 더 넓게 읽음
//   ① 구 이름·동 이름·○○역이 제목에 나온 소식(level "gu") ② 구가 있는 시는 시 전체 소식(level "city", 다른 구 이야기면 뺌)
//   주제 = 교통·개발·재건축·공급(re-signal-core.js) + 이 파일의 넓은 낱말(도로·IC·기업 유치·데이터센터…) + 생활 편의(병원·공원·도서관·쇼핑몰이 "생기는" 소식만)
//   good = 좋은 쪽 움직임 낱말이 있고 나쁜 낱말이 없음 / care = 같은 주제인데 지연·반대·무산 같은 말(조심할 소식)
// ⚠️ 정규식에 뒤보기(lookbehind) 쓰지 말 것(옛 아이폰).
(function (g) {
  const THEME = { transit: "교통", develop: "개발·산업", redevelop: "재건축·재개발", supply: "공급·분양", life: "생활 편의" };
  const ICON = { transit: "🚇", develop: "🏗️", redevelop: "🏢", supply: "🏘️", life: "🌳" };
  const ORDER = ["transit", "develop", "redevelop", "supply", "life"];
  // 뉴스 표를 읽을 때 미리 거르는 낱말(받는 양 줄이기) — 최종 판정은 themeOf
  const TERMS = ["재건축", "재개발", "정비", "리모델링", "모아", "GTX", "급행", "신분당선", "철도", "전철", "트램", "역세권", "호선", "노선", "연장", "개통", "도로", "나들목", "터널", "환승",
    "산업단지", "산단", "클러스터", "밸리", "도시개발", "신도시", "택지", "지구", "용적률", "그린벨트", "개발제한", "복합", "기업", "데이터센터", "연구", "분양", "청약", "입주", "주택",
    "착공", "준공", "조성", "건립", "개관", "개원", "개장", "개교", "신설", "유치", "병원", "공원", "도서관", "쇼핑몰", "백화점", "체육"];
  const MORE = {
    transit: /(?:도로|고속도로|나들목|IC|JC|터널|지하차도|대교|고가|환승센터|복합환승|광역버스|M버스|BRT|지하철|전철|철도|급행버스|출입구)/,
    develop: /(?:기업 ?(?:유치|허브|혁신)|투자 ?유치|데이터센터|연구소|연구단지|R&D|첨단산업|산단|밸리|도시재생|도시개발|지구 (?:지정|개발|조성)|공업지역|부지 (?:개발|활용)|복합(?:단지|타운|개발)|앵커|이전 확정|본사 이전|특구)/,
    supply: /(?:행복주택|신혼희망|청년주택|매입임대|장기전세|미리내집|공공주택|주택 ?\d[\d,]*(?:호|가구|세대))/,
    life: /(?:종합병원|대학병원|의료원|병원|도서관|공원|수목원|정원|쇼핑몰|아울렛|백화점|스타필드|코스트코|이마트|트레이더스|체육관|체육센터|스포츠센터|수영장|복합문화|문화센터|복합센터|복합커뮤니티|미술관|박물관|공연장|아트센터|초등학교|중학교|고등학교|과학고|국제학교|캠퍼스|산책로|수변|천변|하천 복원)/,
  };
  // 생활 편의·넓은 낱말은 "생긴다·만든다"가 있어야(행사·기부·점검 소식이 섞이지 않게)
  const BUILD = /착공|준공|기공|개통|개관|개원|개장|개교|재개관|문 ?연다|문 ?열|완공|신설|건립|조성|유치|확정|승인|인가|지정|선정|통과|협약|첫 ?삽|본격|연장|확장|증설|추진|속도|탄력|청신호|들어선|들어서|짓는다|반영|확충|공사 재개|돌입/;
  const NOTLIFE = /기탁|기부|성금|후원|봉사|수료|졸업|축제|공연|전시|강좌|강연|특강|교육생|모집|체험|행사|캠페인|점검|단속|표창|시상|수상|우수(?:기관|시설|상|사례)|최우수|평가|간담회|상견례|안전|소방|대피|훈련|제설|방역|예방|헌혈|급식|돌봄|어르신|장학|동아리|대회|경기 일정|휴관|휴장|휴원|임시 ?휴|이용 ?안내|운영 ?시간|채용|입찰|용역|열람|공고|의회|예산안|조례|농업|농가|축산|방문객|관람|기획전|북콘서트|독서|서평|업무협약|실증|무료|할인|이벤트|퀴즈|명소|걷기|나들이|맨발|눈썰매|스케이트|버스킹|야시장|살인|검찰|경찰|징역|구속|주취|의료진|진료|환자|수술|응급|간호|건강검진|지원사업|지원금|보조금|컨설팅|교류|방문|견학|시찰|해외|파견|유엔|국립공원|탐방|산불|고독사|선물|김장|업무계획|시정연설|케이티브이|KTV|교통 대책|인구|결산/;
  // 바라는 것이지 정해진 일이 아님(반영·확정이 함께 있으면 남김)
  const HOPE = /촉구|건의|사활|해야|공방/, WISH = /요구|요청|총력|염원|서명|노력/;
  const FIRM = /확정|통과|승인|착공|준공|개통|최종 반영|동시 반영|사업 반영|선정/;
  const SKIP = /묘원|묘역|응원|홍보|문화유산|시민추진단|이설|구상|추돌|충돌|심정지|사고|정체|통제|화재|도주|음주|별세|참석|퇴임|취임|치매|연휴|유공|옥외영업|명칭|방문|사칭|주의보|정정|전세사기/;
  // 생활 시설 이름이 있으면 "터널 위 체육시설"처럼 교통 낱말이 섞여도 생활 편의
  const LIFE_FIRST = /체육|도서관|박물관|미술관|골프장|어린이공원|근린공원|유스센터/;
  const EASED = /완화|해소|덜고|덜어|상담|자문단/;
  const CARE = /미착공|지연|무산|취소|반대|중단|좌초|보류|철회|갈등|반발|부실|미분양|소송|논란|우려|난항|표류|연기|실패|백지화|제동|차질|급랭|침체|부담|불투명|삭감|유찰|하자/;
  const HANGUL = /[가-힣A-Za-z0-9]/;
  const JOSA = /[의에서은는이가을를과와도로만·역권내일]/;
  /** 제목에 이름이 "따로" 나왔는지(앞이 글자면 다른 낱말의 일부, 뒤가 한글이면 조사·역·권일 때만) */
  function named(t, name) {
    for (let i = t.indexOf(name); i >= 0; i = t.indexOf(name, i + 1)) {
      const a = i ? t[i - 1] : "", b = t[i + name.length] || "";
      if (!HANGUL.test(a) && (!/[가-힣]/.test(b) || JOSA.test(b))) return true;
    }
    return false;
  }
  // 동 이름의 앞부분(상대원2구역·죽전체육공원·동탄트램)으로도 찾기 — 경기 시 안에서만, 보통 낱말과 같은 이름은 뺌
  const STEM_NO = new Set("영화 고등 지지 조원 식사 효자 설문 지영 중앙 이의 주교 고기 보정 유방 은행 여수 시흥 성남 구운 건건 사사 원시 대장 계수 정자 장지 신촌 단대 금광 심곡 신길 성사 대자 용두 오금 관산 서천 인계 내유 도내 상적 대화 가좌 구산 일산 백석 화정 신장 원천 성곡 목내 부곡 파장 평안 비산 안양 수원 고양 용인 화성 부천 안산 기산 반송 능동 송산 남양 사동 이동 본오 팔곡 양감 장안 서신 비봉 정남 신동 오산 영천 산척 목동 석우 청계 중동 방교 금곡 송동 장안구".split(" "));
  const ALIAS = { "41590": { 동탄: "41597", 봉담: "41593", 향남: "41591", 병점: "41595" }, "41110": { 광교: "41117" }, "41130": { 분당: "41135", 판교: "41135" }, "41170": { 평촌: "41173" }, "41460": { 수지: "41465", 기흥: "41463", 처인: "41461" } };
  const cityKey = c => (/^41\d\d[1-9]$/.test(c) ? `${c.slice(0, 4)}0` : c);
  /** SGG(코드 → {sido,name}) · dongs([{sgg_cd, umd_nm}]) → 찾기 표. 한 도시 안에서 두 구에 있는 동 이름(서울 신사동 등)은 뺌 */
  function buildIndex(SGG, dongs) {
    const by = new Map();                                    // 도시 열쇠(서울 11000 / 경기 시 열쇠) → Map(이름 → 구 코드)
    for (const d of dongs || []) {
      const s = SGG[d.sgg_cd]; if (!s) continue;
      const k = s.sido === "서울" ? "11000" : cityKey(d.sgg_cd);
      const nm = String(d.umd_nm || "").trim().split(/\s+/)[0].replace(/\d+가$/, "");
      if (nm.length < 2) continue;
      const m = by.get(k) || by.set(k, new Map()).get(k);
      const put = n => { if (n.length < 2) return; const v = m.get(n); if (v === undefined) m.set(n, d.sgg_cd); else if (v !== d.sgg_cd) m.set(n, null); };
      put(nm);
      if (/동$/.test(nm) && nm.length >= 3) { const st = nm.slice(0, -1); put(`${st}역`); put(`${st}지구`); put(`${st}뉴타운`); }
    }
    return by;
  }
  const stemsOf = new Map();
  function stems(ck, m) {                                    // 도시마다 한 번만 만듦: [동 이름 앞부분, 구 코드]
    if (stemsOf.has(m)) return stemsOf.get(m);
    const out = new Map(Object.entries(ALIAS[ck] || {}));
    for (const [nm, code] of m) { const st = nm.replace(/(?:동|읍|면)$/, ""); if (code && /[동읍면]$/.test(nm) && st.length >= 2 && !STEM_NO.has(st) && !out.has(st)) out.set(st, code); }
    const r = [...out]; stemsOf.set(m, r); return r;
  }
  /** 기사 → { gus: 구 코드들, city: 시 열쇠(시 전체 이야기로 볼 수 있을 때), } */
  function placeOf(it, idx, R) {
    if (it.region) {
      const ks = R.regionsInTitle(String(it.title || "")), hit = ks.includes(it.region) || ks.some(k => cityKey(k) === it.region) || (!/^41\d\d0$/.test(it.region) && !ks.length);
      if (!hit) return { gus: new Set(), city: null };                                       // "[수원=뉴시스] 경기도…"처럼 기사 보낸 곳만 수원인 것
      return /^41\d\d0$/.test(it.region) ? { gus: new Set(ks.filter(k => cityKey(k) !== k)), city: it.region } : { gus: new Set([it.region]), city: null };
    }   // re_news_days 에서 온 줄(지역이 이미 정해짐)
    const t = String(it.title || ""), loc = String(it.location_name || "").trim();
    const gus = new Set(), keys = R.regionsInTitle(t);
    let locKey = null;
    const lr = R.regionOfPlace(loc);
    if (/^경기 ?광주/.test(loc)) locKey = "41610";
    else if (lr && /^(11|41)/.test(lr)) locKey = lr;
    if (locKey && /^11/.test(locKey) && locKey !== "11000") gus.add(locKey);              // "서울 노원구"
    if (!(it.source_type === "official" && lr === "90000")) for (const k of keys) gus.add(k);   // 지방 시청 글의 "성수동처럼" 같은 비유는 뺌
    // 경기 시 기사인데 제목의 서울 구 이름(안양 "구로" 등)은 그대로 둠 — 두 곳 모두의 소식일 수 있음
    const ck = locKey ? (/^11/.test(locKey) ? "11000" : cityKey(locKey)) : null;
    const m = ck && idx.get(ck);
    if (m) for (const [nm, code] of m) if (code && t.includes(nm) && named(t, nm)) gus.add(code);
    if (m && ck !== "11000") for (const [st, code] of stems(ck, m)) { const i = t.indexOf(st); if (i >= 0 && !/[가-힣]/.test(i ? t[i - 1] : "")) gus.add(code); }
    // 구가 잡혔으면 그 시 열쇠는 뺌
    for (const c of [...gus]) if (cityKey(c) !== c) gus.delete(cityKey(c));
    let city = null;
    for (const c of [...gus]) if (/^41\d\d0$/.test(c)) city = c;
    if (!city && ck && ck !== "11000" && it.source_type === "official" && !/^경기/.test(it.source_name || "") && ![...gus].length) city = ck;   // 그 시청 보도자료(제목에 시 이름이 없어도)
    return { gus, city };
  }
  /** 제목 → { theme, tone: "good"|"care" } 또는 null */
  function judge(title, R, G) {
    const t = String(title || "").replace(/고속도로|고속화도로/g, "큰도로");   // "고속도로"의 "속도"를 호재 낱말로 읽지 않게
    if (/^\[(?:부고|인사|포토|게시판|표)|소식\]|\[오늘|주요 ?일정|업무계획|시정연설|케이티브이|KTV/.test(t)) return null;
    if ((SKIP.test(t) && R.themeOf(t) !== "risk") || HOPE.test(t) || (WISH.test(t) && !FIRM.test(t))) return null;
    let theme = R.themeOf(t), strong = true;
    if (theme === "risk") return /예방|상담|안심|구제|지원|공모|지시|교육|캠페인|무료|문제없|징후 없|감소|해제/.test(t) ? null : { theme: "supply", tone: "care" };
    if (theme === "redevelop" && LIFE_FIRST.test(t) && !/아파트|단지|재건축|재개발/.test(t)) return BUILD.test(t) || /완료/.test(t) ? { theme: "life", tone: "good" } : null;
    if (!THEME[theme]) {
      if (theme) return null;                                                               // 금리·규제·시장 소식은 호재 칸 밖
      strong = false;
      if (!BUILD.test(t) || NOTLIFE.test(t)) return CARE.test(t) && !NOTLIFE.test(t) && MORE.transit.test(t) && /개통|착공|연장|신설|사업/.test(t) ? { theme: "transit", tone: "care" } : null;
      theme = LIFE_FIRST.test(t) && MORE.life.test(t) ? "life" : ["transit", "develop", "supply", "life"].find(k => MORE[k].test(t));
      if (!theme) return null;
    }
    if (G.BAD.test(t) || /미착공/.test(t)) return CARE.test(t) && (!EASED.test(t) || /장기화/.test(t)) ? { theme, tone: "care" } : null;
    return (strong ? G.GOOD.test(t) || BUILD.test(t) : true) ? { theme, tone: "good" } : null;
  }
  /** re_news_days 줄(하루 정리분, 지워지지 않음 — 통신사 기사는 뉴스 표에서 14일 뒤 지워지므로) → 뉴스 줄 모양 */
  const fromDays = nd => nd.flatMap(d => (d.top || []).map(x => ({ title: x.t, url: x.u, source_name: x.s || "", region: d.region, published_at: `${d.day}T03:00:00Z` })));
  const words = t => new Set(String(t).replace(/[^가-힣A-Za-z0-9 ]/g, " ").split(/\s+/).filter(w => w.length > 1).map(w => w.slice(0, 2)));
  const COMMON = new Set("국가 철도 연장 반영 추진 사업 확정 지정 재건 재개 구역 정비 교통 광역 서울 경기 개통 착공 신설 조성 계획 GT 위해 본격".split(" "));   // 이 말만 겹치면 다른 이야기
  const same = (a, b) => { let n = 0, own = 0; for (const w of a) if (b.has(w)) { n++; if (!COMMON.has(w)) own++; } return own >= 2 && n >= 4 && n >= Math.min(a.size, b.size) * 0.5; };
  /** 뉴스 줄들 → 고른 구 하나의 소식 { good:[…], care:[…] } — 같은 이야기(시청 보도자료·통신사)는 하나로, 새것 먼저 */
  function areaNews(rows, code, { idx, R, G, since = "" }) {
    const ck = cityKey(code), single = ck === code, out = { good: [], care: [] }, seen = new Set();
    const list = rows.filter(r => r.title && r.url && /[가-힣]/.test(r.title) && String(r.published_at) >= since && !/^DART/.test(r.source_name || "") && !(r.country && !/Korea/i.test(r.country)))
      .sort((a, b) => (a.published_at < b.published_at ? 1 : -1));
    for (const r of list) {
      if (seen.has(r.url)) continue; seen.add(r.url);
      const j = judge(r.title, R, G); if (!j) continue;
      const p = placeOf(r, idx, R);
      let level = null;
      if (p.gus.has(code)) level = "gu";
      else if (!single && p.city === ck) level = "city";
      else if (single && p.city === code) level = "gu";
      if (!level) continue;
      const box = out[j.tone], w = words(r.title), day = g.REGOOD_CORE.kstDay(Date.parse(r.published_at));
      const dup = box.find(x => x.theme === j.theme && Date.parse(x.day) - Date.parse(day) <= 5 * 864e5 && same(x.w, w));
      if (dup) { dup.more = (dup.more || 0) + 1; if (level === "gu") dup.level = "gu"; continue; }
      box.push({ t: String(r.title).replace(/\s+/g, " ").trim(), u: r.url, s: r.source_name || "", day, theme: j.theme, level, w });
    }
    return out;
  }
  g.REGOOD_AREA = { THEME, ICON, ORDER, TERMS, cityKey, buildIndex, placeOf, judge, fromDays, areaNews };
})(globalThis);
