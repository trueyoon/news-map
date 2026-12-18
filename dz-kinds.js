// 재난 종류 나누기 (2026-11-22 사용자 요청 "한파·산불·홍수 탭, 재난을 누르면 종류가 자세히") — 뉴스 제목으로 재난 종류를 고름. 화면(disaster-layer.js 가 불러옴)·Node 시험 둘 다.
// 종류: quake 지진 · typhoon 태풍 · flood 홍수 · fire 산불 · cold 한파·폭설 · volcano 화산 · drought 가뭄 · heat 폭염
// 2026-12-18 사용자 "산불이 난 게 아니라 산불과 관련만 있어도 산불로 표시된다" → 산불·홍수·한파는 "지금 일어났다"는 말이 제목에 있어야 그 종류(kindOf).
//   re = 그 재난 낱말 / sure = 이 말이 있으면 확실히 일어난 일(not 보다 앞섬) / now = 일어났다는 말 / not = 대책·지원·재건·연구·지난 해·비유
//   never = 무엇이 있어도 아님
//   맞는 조건: re 이고 never 가 아니고 (sure 이거나, now 가 있고 not 이 없음). 애매하면 표시하지 않음(놓치는 쪽을 고름).
// topicOf = 예전처럼 "그 재난 이야기인가"만(지도 경보 카드의 "이 재난을 다룬 소식"용).
// ⚠️ 정규식에 (?<= (?<! 쓰지 말 것(옛 아이폰에서 파일 전체 멈춤). 시험: news-site/supabase/functions/disaster-layer/test.mjs
(function (g) {
  // 세 종류가 같이 쓰는 "일어난 일이 아님" — 지난 해, 돈·법·연구·행사·대비
  const OLD = "\\b(?:19\\d\\d|200\\d|201\\d|202[0-5])\\b|'\\d\\d\\b|anniversary|\\byears? (?:ago|since|after|later)|\\bdecades?\\b|by 20[3-9]\\d|top \\d+|of the year\\b|year in review|\\bstor(?:y|ies) of\\b";
  const TALK = "stud(?:y|ies)|research|scientists?|report card|annual|emissions?|\\bcarbon\\b|climate|el ni[nñ]o|season|insur|liabilit|utilit(?:y|ies)|settlement|lawsuit|class action|\\bcourt\\b|judge|prison|jail|penalt|sentenc|convict|arson|charged|arrest|investigat|audit|editorial|opinion|op-ed|letter|podcast|documentary|\\bdoc\\b|\\bbook|film|poll\\b|senator|lawmaker|congress|\\bbills?\\b|legislat|polic(?:y|ies)|minister|\\bPM\\b|governor|trump|cabinet|council|commission|propos|petition|zoning|building codes?|floodplain|risk management"
    + "|recover|rebuil|reconstruct|restor|rehabilit|repairs?\\b|survivors?|compensat|\\bfund|\\bgrants?\\b|\\baid\\b|\\bFEMA\\b|donat|charity|relief (?:fund|efforts?)|assistance|\\$ ?\\d|£ ?\\d|€ ?\\d|\\bRs\\.? ?\\d|award|honou?r|recogni[sz]ed|praises?|hails"
    + "|\\bprevent(?:ion|ing|ive)?\\b|prepar|readiness|braces?\\b|gears? up|\\bplans?\\b|planning|strategy|resilien|mitigat|\\bprotect|defen[cs]e|barriers?|upgrades?|improvements?|drainage|projects?|contracts?|training|drills?|demonstration|technology|\\bAI\\b|how to|tips\\b|what to (?:buy|know)|ways to|\\bguide\\b|explained|harden|\\bsafer\\b|lessons?|hope\\b|workshop|\\bpermits?\\b";
  const KTALK = "예방|방지|대비|대책|대응|대처|태세|캠페인|훈련|교육|조심|유의|주의 당부|당부|점검|회의|포럼|세미나|협약|업무협|간담|논의|공모|경연|대회|수상|표창|선정|우수|백서|결산|법령|개정|처벌|벌칙|과태료|징역|조직개편|기술|시스템|드론|\\bAI\\b|인공지능|감시|센터|설치|완공|준공|구축|정비|사업|국비|예산|특교세|억 ?원|지원|성금|기탁|기부|나눔|돌봄|취약|쉼터|온정|봉사|꾸러미|피해자|이재민|피해 ?(?:지역|지|주민|마을|복구|가구|산촌)|복구|재건|재생|보상|감면|보험|의료|회복|이웃|모집|채용|홍보|기념|기원제|르포|사전|선제|차단|막는|막고|미리|아이디어|예측|연구|교훈|작년|지난해|늘었|줄어|단축|0건|없는|없고|겨울철|가을철|봄철|동절기|추석|설 연휴|필요|강조|중요";
  const rx = (...s) => new RegExp(s.join("|"), "i");
  const K = {
    quake: { re: /지진|여진|earthquake|aftershock|tremor|地震|余震/i },
    typhoon: { re: /태풍|열대저압부|typhoon|hurricane|cyclone|tropical storm|台風|台风|颱風|飓风/i },
    volcano: { re: /화산|분화|volcan|eruption|噴火|火山/i },
    // 산불: 건물·차·공장 불은 빼고 산·들·숲 불만 ("야산서 불", "임야 화재")
    fire: {
      re: /산불|야산[서에]|야산으로 번|야산 화재|임야 ?화재|산림 ?화재|들불|wildfires?|forest fires?|bush ?fires?|brush ?fires?|grass ?fires?|grass and bushfire|山火事|林野火災|山火|森林火灾|森林火災/i,
      sure: rx("진화율", "주불", "산불.{0,20}(?:만에|시간째|이틀째|사흘째)", "산불.{0,25}(?:대피령|대피 ?명령|주민 (?:긴급 )?대피)", "산불.{0,15}잇따라", "불길 (?:잡|번)", "산불 (?:진화 )?(?:중|완료|진화 ?(?:중|완료|총력|작업|나서))", "산불(?:이|로)? (?:발생 관련|확산 중|번져|주민 대피)", "대응 ?[123]단계", "야산(?:서|에서?)? (?:큰 )?(?:불|화재)", "야산으로 번", "(?:임야|산림) ?화재 (?:발생|진화)",
        "forest fire (?:notification|alert)", "(?:watch and act|emergency) (?:warning )?issued", "\\b\\d[\\d,.]*[- ]acres? (?:\\w+ )?(?:wild|grass|brush|bush|forest)", "(?:half|quarter)-acre (?:wild|grass|brush)", "延焼|鎮火|消火活動|燃え広が|明火|扑灭|撲滅|突发"),
      now: rx("산불 ?(?:발생|확산)|불(?:이|길)? ?(?:나|났|번)|야산", "\\bburn(?:s|ing)\\b|burns through|burned through|blaze|inferno|flames|\\bcontain(?:ed|s|ment)?\\b|under control|out of control|\\bcontrolled\\b|evacuat|\\bbattl(?:e|es|ing)\\b|tackl|firefighters?|fire crews?|\\bcrews (?:battle|fight|respond|work)|respond to|water bombers?|air support|air tankers?",
        "broke out|breaks? out|erupt|\\brag(?:es|ing)\\b|fast-moving|spreads?\\b|spreading|tore through|tears? through|rips? through|\\bsparks?\\b|ignit|destroys?\\b|destroyed|threatens?\\b|threatening|forces?\\b|clos(?:es|ed|ure)|approach|(?:warns?|warning) (?:of|for|issued)|smoke (?:kills?|chokes?|blankets?|prompts?)|\\bkills?\\b|\\bdead\\b|detect", "発生|避難|起火|着火|蔓延|疏散"),
      not: rx(OLD, TALK, KTALK, "숨진 채|실종|교통 ?사고|선관위|like wildfire|food for thought|photo|photos|animals?|koalas?|orang|potoroo|salamander|birds?\\b|extinct|\\bsmoke's\\b|double whammy|clouds|monsoon|-scarred|holiday|christmas|safeguard|disposable|retailer|could (?:shrink|super)|costs?\\b|losses|penalty|accus|who (?:started|broke|pays)|started a|ordered to pay|cause of|grapples|restitution|protest|planes|supercharge|threaten (?:two|greece)|worsening|intensif|fewer|lowest|more fires|future|risks?\\b|backlash|satellite|\\bdogs?\\b|like \\w+ wildfire|plan in progress|wild(?:fire)? seo|ai powered|helicopter purchase") },
    flood: {
      re: /홍수|침수|범람|물난리|floods?\b|flooded|flooding|floodwaters?|洪水|浸水|氾濫|泛滥|洪涝|内涝/i,
      sure: rx("홍수(?:주의보|경보|특보)", "침수(?:돼|되|됐|된|로 (?:통제|대피|고립))", "물에 잠[겨긴기]", "물난리", "green flood alert|(?:orange|red) flood alert", "floods? (?:kill|leave|displace)|(?:kill|killed|dead)\\b.{0,30}\\bfloods?\\b", "flash floods? (?:hit|kill|sweep|swept)", "evacuated as .{0,30}floods?", "浸水被害|冠水|被淹|氾濫(?:し|危険)"),
      now: rx("침수|범람|잠겨|고립|대피|통제|사망|실종", "flood (?:warnings?|watch(?:es)?|alerts?|advisor(?:y|ies)|notice)|advisor(?:y|ies) issued|warning status|\\bevacuat|evacuees|\\brescue[ds]?\\b|stranded|displac|submerg|inundat|underwater|swamp|floodwaters?|flood waters|flood(?:s|ed)? (?:hit|hits|camps?|tents?|homes?|streets?|roads?|out|campground|quetta|gaza|displace|wash|clos|forc|cut|disrupt|batter|across|return)|flooding (?:hits?|forces?|clos|prevents?|disrupts?|returns|shuts|leaves?|across|reported|along)",
        "(?:due to|amid|after|by|as) (?:serious |severe |major |deadly |flash )*(?:flooding|floods|floodwaters?)\\b|(?:serious|severe|major|deadly|widespread) (?:flash )?flood|rain(?:s|storms?)? (?:floods?|brings? flood)|storms? (?:floods?|triggers? flood)|triggers? (?:flash )?flood|triggers? floods|affected by floods|flood (?:victims|evacuees).{0,40}(?:increase|rise|still|in four)|burst (?:its|their) banks|slamming", "避難|被害|警報|受灾|预警|預警|转移"),
      not: rx(OLD, TALK, KTALK, "안내|성장|매출|주문|쇄도|침수차|\"the flood\"|after the flood|flood of|floods? in for|flooded with|flooding the (?:market|zone)|flood the zone|tourists?|voucher|burst (?:water )?main|basement|science labs|toilet|pipes?\\b|\\bcave\\b|horror|\\bends?\\b|\\bends?$|lifts?\\b|lifted|subsides?|reopens?|returned? home|allowed to return|decline|eases?|stay small|flood[- ]prone|flood[- ]control|flood[- ](?:backed|risks?|maps?|works?|stud|response|damages?|hazard|fighting|issues?|relief|certificates?|threats?|potential|exposure)|(?:risk|threat) of (?:flash )?flood|fears?\\b|could\\b|possible|potential|threat\\b|threaten|expected|forecast|likely|ahead of|\\bnext (?:week|summer|year)|higher risk|buyout|approved|certs?\\b|missing flood|surrender|anomal|bollard|encroach|artific|quick release|shops?\\b|toys|meals|supplies|fundrais|raises|benefit|urges caution|photographs|free \\w+ on offer|tourism|christmas|stormwater|long-term|every year|yearly|in \\d+ years|last (?:year|month)|november|september|october|helene|\\bmilton\\b|overhaul|reviewing|mosquito|butterfl|deadline|\\btax\\b|\\bfiles\\b|withdraws|recede|lingering|saving lives|health concerns|leader visits|bankrupt|uptake|뺑뺑이|예보|개선|해소|배수|추진|이상기후|농어민"),
      never: rx("\\btributes?\\b|coroner|inquest|shot dead|one year later|chalet|from \\w+ floods?\\b|어선|선박|여객선|유람선|요트") },
    cold: {
      re: /한파|강추위|동파|한랭질환|폭설|대설|cold wave|cold snap|polar vortex|blizzards?|winter storms?|snow ?storms?|heavy snow(?:fall)?|寒波|大雪|暴雪|寒潮|大寒流/i,
      sure: rx("(?:대설|한파) ?(?:주의보|경보|특보)(?! ?해제)(?!.{0,12}해제)", "폭설.{0,25}(?:고립|구조|정전|통제|발 묶|피해 속출|조난|쌓)", "(?:고립|구조|정전|통제|발 묶|조난).{0,20}폭설", "\\d ?(?:㎝|cm|m).{0,14}(?:폭설|대설)", "(?:winter storm|blizzard|snow(?:fall)?) warnings? (?:in effect|issued)", "大雪警報|暴雪(?:红色|橙色|蓝色|黄色)?预警|寒潮预警|立ち往生"),
      now: rx("폭설|대설|한파(?:에|가|로)? ?(?:꽁꽁|덮|기승|몰아|맹위|절정|속)|꽁꽁|영하|동파 ?(?:속출|신고|피해|잇)|쌓여|쌓였|적설", "\\bhits?\\b|\\bgrips?\\b|gripped|blankets?|bur(?:y|ies|ied)|slams?|batters?|paraly|stranded|\\brescued?\\b|block(?:ed|s)|\\bclos(?:ed|es|ure)\\b|\\bshut\\b|outages?|lost power|restore power|disrupts?|disruption|crash(?:es)?|shivers?|dips?\\b|records? -|coldest|\\bkills?\\b|\\bdead\\b|warnings? (?:in effect|issued|for)|warning in effect|advisor(?:y|ies)|dangerous driving|snow totals|\\d ?(?:inches|cm|feet)|covers?\\b|dumps?|continues?|cuts? off|trapped|delays?", "警報|预警|大雪|暴雪|寒波|交通"),
      not: rx(OLD, "stud(?:y|ies)|research|heart attack|insur|court|senator|\\bfund|\\bgrants?\\b|\\$ ?\\d|award|honou?rs?|prepar|readiness|gears? up|\\bplans?\\b|how to|tips\\b|what to|\\bguide\\b|ways to|training|regulators|demand|gas price|natural gas|heat pump|economic|politic|archives|memories|\\bname\\b|named? \\d|chief|howard|ozz|activision|diablo|xbox|microsoft|game|serum|grocery|savior|bags\\b|escort|mixed trends|pink warning|response\\b|school honors|loses", "could\\b|may\\b|might\\b|likely|expected|expects?|set (?:to|for)|predicts?|forecasts?|next (?:week|winter)|ahead\\b|approach|incoming|brewing|targets?\\b|takes aim|arrives?\\b|this weekend|later this|will (?:bring|hit)|to (?:bring|hit|start|deliver|build|hit)|abate|shift|brings? christmas|just before christmas|hours before|weather tomorrow|january|maps? shows?|snow maps",
        KTALK, "해제|고용|소비|내수|경기 ?한파|투자 ?한파|분양|부동산|주택|취업|채용|수출|증시|시장|얼어붙|걱정하던|농사|농업|무더위|훈풍|포근한|반포|관계|한류|한한령|예찰|현장 찾은|\\[영상\\]|국적|홍보|영향예보|문자|협조|장비|제설제|낭만|인파"),
      never: rx("\\?\\s*$|대비|점검|훈련|\\[날씨\\]|내일날씨|예비특보|성지|화장실|쓰레기|시국선언|탄핵|죄송|楼市|成交|金融|措置|found out|\\bEV\\b|\\bto dump\\b|possible\\b") },
    drought: { re: /가뭄|drought|干ばつ|干旱|旱灾/i, not: /가뭄에 콩/ },
    heat: { re: /폭염|열대야|heatwave|heat wave|酷暑|猛暑|高温热浪/i, not: /폭염 속 온정|기부|캠페인/ },
  };
  const ORDER = ["quake", "typhoon", "volcano", "fire", "flood", "cold", "drought", "heat"];
  const real = (r, t) => r.re.test(t) && !(r.never && r.never.test(t)) && (r.now ? (r.sure.test(t) || (r.now.test(t) && !r.not.test(t))) : !(r.not && r.not.test(t)));
  // 지금 일어난 그 재난인가(지도 아이콘·범례 건수)
  function kindOf(title) { const t = String(title || ""); for (const k of ORDER) if (real(K[k], t)) return k; return null; }
  // 그 재난 이야기인가(관련 소식용 — 대책·지원 기사도 포함)
  function topicOf(title) { const t = String(title || ""); for (const k of ORDER) if (K[k].re.test(t)) return k; return null; }
  const LABEL = {
    ko: { quake: "지진", typhoon: "태풍", volcano: "화산", fire: "산불", flood: "홍수", cold: "한파·폭설", drought: "가뭄", heat: "폭염" },
    en: { quake: "Quakes", typhoon: "Storms", volcano: "Volcanoes", fire: "Wildfires", flood: "Floods", cold: "Cold & snow", drought: "Drought", heat: "Heat" },
    ja: { quake: "地震", typhoon: "台風", volcano: "火山", fire: "山火事", flood: "洪水", cold: "寒波・大雪", drought: "干ばつ", heat: "猛暑" },
  };
  g.DZKIND = { kindOf, topicOf, ORDER, LABEL, RULES: K };
})(typeof globalThis !== "undefined" ? globalThis : this);
