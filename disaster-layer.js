// 재난 레이어 (2026-10-10 사용자 요청, 2단계). 뉴스 지도 위에 켜고 끌 수 있는 지진·재난 경보·위성 열원 점.
// - 지진: USGS 규모 2.5 이상 (표 dz_quakes, 5분마다 수집). 크기 = 규모, 색 = USGS 피해 예상 등급(PAGER). 뉴스 기간 선택(1시간~3일)을 따름
// - 경보: GDACS (태풍·홍수·화산·지진·산불·가뭄). 2026-11-22 사용자 요청으로 "지금 진행 중인 것만" — 서버가 15분마다 GDACS RSS 로 맞추는 표 dz_alerts 를 읽음.
//   (그 표가 없거나 못 읽으면 예전처럼 news 표의 GDACS 줄 — 처음 나온 뒤 7~60일). 색 = 경보 등급, 동그라미 위에 종류 아이콘(태풍·홍수·화산·산불·가뭄·지진)
//   버튼 아이콘: 지진 = 파형, 경보 = 사이렌, 열원 = 불꽃(Lucide 모양 참고, ISC). 열원은 확대 5부터 불꽃 아이콘으로
// - 태풍 진로(2026-11-23 사용자 "태풍 진로 확인해줘"): dz_alerts.track(GDACS 도형 — 세기 이름(TD·TS·HU…)이 붙은 짧은 선 조각들 + 현재 위치 점 + 시속 60km 바람 범위 면)
//   조각을 끝과 끝으로 이어 한 줄로 만들고 현재 위치에서 나눔: 앞 = 지나온 길(실선), 뒤 = 예상 진로(점선). 색 = 세기.
//   2026-11-23 사용자 "지진·경보 옆에 태풍 버튼, 태풍이 제일 심한 곳을 지도에 표시": 진로·바람 면은 [태풍] 버튼으로 따로 켜고 끔(경보 버튼과 별개).
//   가장 센 곳 = ① 진로 중 세기가 가장 높은 구간(굵게 빛나는 선 + "가장 강했던 구간 / 예상 최강 구간" 표시) ② 가장 센 바람 범위(시속 60·90·120km 면, 셀수록 진하게·빨갛게)
//   + 지금 위치 동그라미(세기 색) "이름 · 지금 세기 시속 N km". 버튼 옆 숫자 = 지금 진행 중인 태풍 수
// - 산불·홍수·한파 버튼(2026-11-22 사용자 요청): 화면이 이미 받은 뉴스 중 제목이 그 재난인 기사(dz-kinds.js 규칙)를 종류 아이콘으로 — 새로 받는 자료 없음
// - 아래 범례에서 [재난]을 고르면 그 아래 줄에 재난 종류별 건수(지진·태풍·홍수·산불·한파·화산·가뭄·폭염·기타 + 열원) — 누르면 그 지도 층 켜고 끄기
// - 열원: NASA FIRMS 위성 열원(높은 신뢰도만, 표 dz_hotspots, 1시간마다). 산불만이 아니라 농업 소각·공장 열도 잡혀서 "열원 감지"로 표시 — 최근 24시간
// - 기존 뉴스 점 "아래"에 그려서 가리지 않음. 규모 4.5 이상 지진·GDACS 경보는 같은 자리에 뉴스 점이 있어서 그 바깥에 보이는 고리로 그림.
//   자기 자료만 따로 새로 고쳐서 뉴스 화면이 느려지지 않음. 처음엔 모두 꺼져 있음(누르면 켜짐, 브라우저에 기억)
// - 누르기(2026-12-18 사용자 "내용도 지역도 알 수 없다 — 아이콘을 누르면 정보가 나오게"): 재난 정보가 뉴스보다 먼저, 지역·내용은 dz-place.js 로 한국어,
//   가까운 도시(지도 글자)·서울에서 거리·쉬운 설명·관련 소식 3개·겹친 뉴스 보기 단추, 여러 개 겹치면 ‹ › 로 넘기기, 마우스를 올리면 한 줄 설명
// - 확인된 산불·폭설(2026-12-18 사용자 "열원이라는 말이 애매 — 진짜 산불이 나고 진짜 폭설이 일어나는 지역을 알고 싶다"): 표 dz_confirmed(30분마다 — 미국·호주 소방 기관, 미국·일본 기상청,
//   활용신청 뒤 산림청·한국 기상청) = 흰 테두리 큰 아이콘 + 넓이(ha)·24시간 온 눈(cm). 공식 자료가 없는 나라는 뉴스 제목으로(작은 아이콘). 열원은 이름을 "위성 감지(미확인)"로, 처음엔 꺼 둠
// index.html 맨 아래 <script src="disaster-layer.js"></script> 한 줄로 불러옴. index.html 의 addNewsLayers()·applyStatic()·load() 를 감쌈.
(() => {
  if (typeof addNewsLayers !== "function") return;     // index.html 이 바뀌어 없으면 아무것도 안 함(뉴스 화면은 그대로)
  const TX = {
    ko: { quake: "지진", alert: "경보", heat: "위성 감지(미확인)", quakeT: "지진 (USGS, 규모 2.5 이상) — 점 크기 = 규모, 색 = 피해 예상 등급",
      alertT: "진행 중인 재난 경보 (GDACS) — 태풍·홍수·화산·가뭄·큰 산불·큰 지진. 색 = 경보 등급", heatT: "위성이 본 뜨거운 곳 (NASA FIRMS, 최근 24시간) — 산불인지 확인되지 않았어요. 농업 소각·공장 열도 섞여 있어요",
      mag: "규모", depth: "깊이", pager: "피해 예상 등급", pagerV: { green: "초록(낮음)", yellow: "노랑", orange: "주황", red: "빨강(높음)" }, noPager: "아직 없음",
      tsunami: "바다의 큰 지진 표시 (실제 쓰나미 경보는 아니에요)", src: "출처", open: "원문 보기 ↗", firmsMap: "NASA FIRMS 지도에서 보기 ↗",
      near: "가까운 곳", nearV: "{p}에서 {d}쪽 약 {n}km", seoul: "서울에서", about: "약 {n}km", strong: "얼마나 센가요?", heard: "이 재난을 다룬 소식", noHeard: "화면에 받아 둔 소식 중엔 관련 기사가 없어요.", hereNews: "📰 이 자리 뉴스 {n}건 보기", hereOne: "📰 이 자리 뉴스 보기", nth: "이 근처 {n}개 중 {i}번째", prev: "이전", next: "다음",
      levelV: { Green: "초록 (영향 작음)", Orange: "주황 (피해 가능성 있음)", Red: "빨강 (큰 피해 가능성)" }, allC: "나라", quakeName: "규모 {m} 지진", place: "자리", when: "일어난 때", lastK: "마지막 확인", startK: "시작한 때",
      heatTitle: "위성이 본 뜨거운 곳 (미확인)", heatNote: "위성이 감지한 뜨거운 지점이에요. 산불뿐 아니라 농업 소각·공장·가스 불꽃일 수도 있어요.",
      frp: "열 세기", sat: "위성", day: "낮", night: "밤", level: { Green: "초록", Orange: "주황", Red: "빨강" }, alertNote: "자동 경보라 참고용이에요 (각국 공식 경보를 대신하지 않음).",
      types: { EQ: "지진", TC: "태풍", FL: "홍수", VO: "화산", WF: "산불", DR: "가뭄" }, levelK: "경보 등급", first: "처음 나온 때",
      ongoing: "진행 중", since: "시작", lastSeen: "마지막 확인", sevK: "세기", popK: "영향", where: "지역",
      track: "진로", trackNote: "실선 = 지나온 길(색 = 세기), 점선 = 예상 진로, 굵게 빛나는 구간 = 가장 센 구간, 면 = 바람 범위(진하고 빨갈수록 센 바람)", trackAt: "진로 받은 때",
      typhoon: "태풍", typhoonT: "태풍 진로 — 지나온 길·예상 진로·가장 센 구간·센 바람 범위 (GDACS, 하루 한 번 받음)", now: "지금", peakPast: "가장 강했던 구간", peakFc: "예상 최강 구간", peakNow: "지금이 가장 센 구간",
      windMax: "바람 시속 {n}km 넘는 범위", sameAll: "진로 내내 같은 세기", tcHint: "🌀 [태풍] 버튼을 켜면 진로와 가장 센 곳이 지도에 보여요", noTc: "지금 진행 중인 태풍이 없어요",
      windK: "바람 범위", windLv: ["시속 60km+", "90km+", "120km+"],
      cat: { TD: "열대저압부", TS: "열대폭풍", TY: "태풍", ST: "강한 태풍(3등급 이상)" },
      fire: "산불", flood: "홍수", cold: "폭설·한파", fireT: "진짜 난 산불 — 큰 아이콘 = 소방·산림 기관이 확인한 곳(미국·호주 등), 작은 아이콘 = 뉴스 제목 기준(고른 기간)", floodT: "실제로 난 홍수·침수와 홍수 경보 소식 (뉴스 제목 기준, 고른 기간) — 대책·복구 지원 기사는 빼요",
      coldT: "진짜 눈이 많이 온 곳 — 큰 아이콘 = 기상 기관이 잰 24시간 눈 5cm 이상(미국·일본 등), 작은 아이콘 = 폭설·한파 뉴스(고른 기간)", detail: "재난 종류", other: "기타", heatN: "위성 감지(미확인)", lowConf: "신뢰도 보통 (한국·일본 주변만 함께 보여 줘요)", newsBased: "뉴스 제목으로 고른 소식이에요.",
      key: "큰 아이콘 = 공식 확인 · 작은 아이콘 = 뉴스", cFire: "확인된 산불", cSnow: "실제로 온 눈", cWarn: "대설경보가 내려진 곳", cAdv: "대설주의보가 내려진 곳", stK: "상태", sizeK: "탄 넓이", soccer: "축구장 약 {n}개", contK: "진화율", newK: "24시간 온 눈", depthK: "쌓인 깊이", causeK: "원인",
      st: { active: "🔴 아직 타는 중", controlled: "🟠 불길은 잡힘 (지켜보는 중)", out: "⚪ 불이 꺼짐", measured: "실제로 잰 값", warning: "대설경보", advisory: "대설주의보" },
      snowSay: { 1: "우리나라 대설주의보 기준(5cm)을 넘는 눈이에요.", 2: "하루 10cm 넘게 온 많은 눈이에요. 길이 막히거나 미끄러울 수 있어요.", 3: "하루 20cm 넘게 온 폭설이에요. 우리나라 대설경보 기준과 같아요." }, h24: "24시간" },
    en: { quake: "Quakes", alert: "Alerts", heat: "Satellite (unconfirmed)", quakeT: "Earthquakes (USGS, M2.5+) — size = magnitude, color = PAGER impact level",
      alertT: "Ongoing disaster alerts (GDACS) — cyclones, floods, volcanoes, droughts, large fires and quakes. Color = alert level", heatT: "Satellite heat detections (NASA FIRMS, last 24 h) — wildfires, crop burning, industry",
      mag: "Magnitude", depth: "Depth", pager: "PAGER level", pagerV: { green: "Green (low)", yellow: "Yellow", orange: "Orange", red: "Red (high)" }, noPager: "not yet",
      tsunami: "Large ocean quake flag (not an actual tsunami warning)", src: "Source", open: "Open source ↗", firmsMap: "View on NASA FIRMS map ↗",
      near: "Nearest place", nearV: "about {n} km from {p}", seoul: "From Seoul", about: "about {n} km", strong: "How strong?", heard: "Related news", noHeard: "No related articles among the news loaded here.", hereNews: "📰 Show {n} news here", hereOne: "📰 Show the news here", nth: "{i} of {n} nearby", prev: "Previous", next: "Next",
      levelV: { Green: "Green (low impact)", Orange: "Orange (damage possible)", Red: "Red (severe damage possible)" }, allC: "Countries", quakeName: "M{m} earthquake", place: "Where", when: "When", lastK: "Last seen", startK: "Started",
      heatTitle: "Satellite hot spot (unconfirmed)", heatNote: "A hot spot seen by satellite — may be a wildfire, crop burning, a factory or a gas flare.",
      frp: "Radiative power", sat: "Satellite", day: "day", night: "night", level: { Green: "Green", Orange: "Orange", Red: "Red" }, alertNote: "Automatic alert, for reference only (not an official warning).",
      types: { EQ: "Earthquake", TC: "Cyclone", FL: "Flood", VO: "Volcano", WF: "Wildfire", DR: "Drought" }, levelK: "Alert level", first: "first issued",
      ongoing: "Ongoing", since: "since", lastSeen: "last seen", sevK: "Severity", popK: "Impact", where: "Area",
      track: "Track", trackNote: "Solid = past path (color = strength), dashed = forecast, glowing = strongest stretch, shading = wind area (darker/redder = stronger)", trackAt: "track fetched",
      typhoon: "Cyclones", typhoonT: "Cyclone tracks — past path, forecast, strongest stretch and strong-wind areas (GDACS, fetched once a day)", now: "now", peakPast: "Strongest so far", peakFc: "Forecast peak", peakNow: "At its strongest now",
      windMax: "Winds over {n} km/h", sameAll: "Same strength along the track", tcHint: "🌀 Turn on [Cyclones] to see the track and strongest area", noTc: "No active cyclones right now",
      windK: "Wind area", windLv: ["60 km/h+", "90+", "120+"],
      cat: { TD: "Tropical depression", TS: "Tropical storm", TY: "Typhoon/hurricane", ST: "Strong (Cat 3+)" },
      fire: "Wildfire", flood: "Flood", cold: "Snow & cold", fireT: "Real wildfires — large icon = confirmed by fire agencies, small icon = from headlines", floodT: "Flood news (from headlines, selected period)",
      coldT: "Heavy snow — large icon = measured 24 h snowfall of 5 cm or more, small icon = from headlines", detail: "Disaster types", other: "Other", heatN: "Satellite (unconfirmed)", lowConf: "Nominal confidence (shown only around Korea and Japan)", newsBased: "Picked from news headlines.",
      key: "Large = official · small = news", cFire: "Confirmed wildfire", cSnow: "Measured snowfall", cWarn: "Heavy snow warning", cAdv: "Heavy snow advisory", stK: "Status", sizeK: "Burned area", soccer: "about {n} soccer fields", contK: "Contained", newK: "24 h snowfall", depthK: "Snow depth", causeK: "Cause",
      st: { active: "🔴 Burning", controlled: "🟠 Under control", out: "⚪ Out", measured: "Measured", warning: "Warning", advisory: "Advisory" }, snowSay: {}, h24: "24 h" },
    ja: { quake: "地震", alert: "警報", heat: "衛星検知（未確認）", quakeT: "地震（USGS、M2.5以上）— 大きさ＝規模、色＝被害予測レベル",
      alertT: "進行中の災害警報（GDACS）— 台風・洪水・火山・干ばつ・大きな山火事・地震。色＝警報レベル", heatT: "衛星による熱源検知（NASA FIRMS、直近24時間）— 山火事・野焼き・工場など",
      mag: "規模", depth: "深さ", pager: "被害予測レベル", pagerV: { green: "緑（低）", yellow: "黄", orange: "橙", red: "赤（高）" }, noPager: "まだなし",
      tsunami: "海域の大きな地震の目印（実際の津波警報ではありません）", src: "出典", open: "元の記事を見る ↗", firmsMap: "NASA FIRMS 地図で見る ↗",
      near: "近くの場所", nearV: "{p}から約{n}km", seoul: "ソウルから", about: "約{n}km", strong: "どれくらい強い？", heard: "関連ニュース", noHeard: "読み込んだニュースに関連記事はありません。", hereNews: "📰 ここのニュース{n}件を見る", hereOne: "📰 ここのニュースを見る", nth: "近くの{n}件中{i}番目", prev: "前へ", next: "次へ",
      levelV: { Green: "緑（影響小）", Orange: "橙（被害の可能性）", Red: "赤（大きな被害の可能性）" }, allC: "国", quakeName: "規模{m}の地震", place: "場所", when: "発生時刻", lastK: "最終確認", startK: "開始",
      heatTitle: "衛星が捉えた高温地点（未確認）", heatNote: "衛星が捉えた高温地点です。山火事のほか、野焼き・工場・ガスの炎の場合もあります。",
      frp: "熱の強さ", sat: "衛星", day: "昼", night: "夜", level: { Green: "緑", Orange: "橙", Red: "赤" }, alertNote: "自動警報のため参考用です（各国の公式警報の代わりではありません）。",
      types: { EQ: "地震", TC: "台風", FL: "洪水", VO: "火山", WF: "山火事", DR: "干ばつ" }, levelK: "警報レベル", first: "初回発表",
      ongoing: "進行中", since: "開始", lastSeen: "最終確認", sevK: "強さ", popK: "影響", where: "地域",
      track: "進路", trackNote: "実線＝これまでの経路（色＝強さ）、点線＝予想進路、太く光る区間＝最も強い区間、面＝風の範囲（濃く赤いほど強い）", trackAt: "進路取得",
      typhoon: "台風", typhoonT: "台風の進路 — これまでの経路・予想進路・最も強い区間・強風範囲（GDACS、1日1回取得）", now: "現在", peakPast: "最も強かった区間", peakFc: "予想される最強区間", peakNow: "今が最も強い区間",
      windMax: "風速{n}km/h以上の範囲", sameAll: "進路全体で同じ強さ", tcHint: "🌀［台風］ボタンで進路と最も強い場所を表示", noTc: "現在進行中の台風はありません",
      windK: "風の範囲", windLv: ["60km/h以上", "90以上", "120以上"],
      cat: { TD: "熱帯低気圧", TS: "熱帯暴風", TY: "台風", ST: "強い台風（3以上）" },
      fire: "山火事", flood: "洪水", cold: "大雪・寒波", fireT: "実際の山火事 — 大きい印＝消防機関が確認、小さい印＝ニュース見出し", floodT: "洪水・浸水のニュース（見出し基準、選んだ期間）",
      coldT: "大雪 — 大きい印＝観測された24時間降雪5cm以上、小さい印＝ニュース見出し", detail: "災害の種類", other: "その他", heatN: "衛星検知（未確認）", lowConf: "信頼度：中（韓国・日本周辺のみ表示）", newsBased: "ニュースの見出しから選んでいます。",
      key: "大＝公式確認・小＝ニュース", cFire: "確認された山火事", cSnow: "観測された雪", cWarn: "大雪警報", cAdv: "大雪注意報", stK: "状態", sizeK: "焼失面積", soccer: "サッカー場 約{n}面", contK: "鎮火率", newK: "24時間降雪", depthK: "積雪", causeK: "原因",
      st: { active: "🔴 延焼中", controlled: "🟠 鎮圧", out: "⚪ 鎮火", measured: "観測値", warning: "警報", advisory: "注意報" }, snowSay: {}, h24: "24時間" },
  };
  const tx = k => (TX[LANG] || TX.ko)[k];
  // 색: 피해 예상·경보 등급은 신호등 색(늘 글자와 함께), 열원은 주황, 등급 없는 지진은 밝은 회색
  const LEVEL = { green: "#22c55e", yellow: "#facc15", orange: "#f97316", red: "#dc2626" };
  const HEAT = "#fb7185";
  // 아이콘(24칸 선 그림, Lucide 참고 — ISC): 버튼·지도 공통
  const IC = {
    siren: "M7 18v-6a5 5 0 1 1 10 0v6M5 21a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-1a2 2 0 0 0-2-2H7a2 2 0 0 0-2 2zM21 12h1M18.5 4.5 18 5M2 12h1M12 2v1M4.929 4.929l.707.707M12 12v6",
    flame: "M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z",
    quake: "M22 12h-4l-3 9L9 3l-3 9H2",
    TC: "M21 4H3M18 8H6M19 12H9M16 16h-6M11 20H9",
    FL: "M2 6c.6.5 1.2 1 2.5 1C7 7 7 5 9.5 5c2.6 0 2.4 2 5 2 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1M2 12c.6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 2.6 0 2.4 2 5 2 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1M2 18c.6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 2.6 0 2.4 2 5 2 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1",
    VO: "m8 3 4 8 5-5 5 15H2L8 3z",
    WF: "M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z",
    DR: "M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0zM12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41",
    EQ: "M22 12h-4l-3 9L9 3l-3 9H2",
    cold: "M2 12h20M12 2v20M20 16l-4-4 4-4M4 8l4 4-4 4M16 4l-4 4-4-4M8 20l4-4 4 4",
  };
  IC.fire = IC.WF; IC.flood = IC.FL;
  IC.spiral = "M12 10a2 2 0 1 1 0 4 2 2 0 0 1 0-4zM12 4a8 8 0 0 1 8 8M12 20a8 8 0 0 1-8-8M4.6 8.6A8 8 0 0 1 9 4.4M19.4 15.4A8 8 0 0 1 15 19.6";
  const NCOLOR = { fire: "#ef4444", flood: "#2563eb", cold: "#0ea5e9" };          // 뉴스로 고른 재난 아이콘 바탕색
  const NEWSK = ["fire", "flood", "cold"];
  const svgIc = (d, cls) => {
    const NS = "http://www.w3.org/2000/svg", svg = document.createElementNS(NS, "svg"), path = document.createElementNS(NS, "path");
    svg.setAttribute("viewBox", "0 0 24 24"); svg.setAttribute("aria-hidden", "true"); if (cls) svg.setAttribute("class", cls);
    path.setAttribute("d", d); svg.append(path); return svg;
  };
  // 지도 그림: 경보 = 등급 색 동그라미 + 흰 종류 아이콘, 열원 = 불꽃(주황→빨강)
  function badgeImage(type, color) {
    const size = 40, c = document.createElement("canvas"); c.width = c.height = size;
    const g = c.getContext("2d");
    g.beginPath(); g.arc(20, 20, 18, 0, Math.PI * 2); g.fillStyle = color; g.fill(); g.lineWidth = 2.5; g.strokeStyle = "#0b0f17"; g.stroke();
    g.translate(9, 9); g.scale(22 / 24, 22 / 24);
    g.strokeStyle = "#ffffff"; g.lineWidth = 2.4; g.lineCap = g.lineJoin = "round"; g.stroke(new Path2D(IC[type] || IC.siren));
    return g.getImageData(0, 0, size, size);
  }
  // 공식 확인 아이콘: 흰 테두리 큰 동그라미 + 흰 종류 그림. 색 = 크기(산불은 주황→빨강→진한 빨강, 눈은 하늘→파랑→남색), 불길이 잡힌 산불은 회갈색
  const CCOLOR = { fire: { 1: "#f97316", 2: "#ef4444", 3: "#b91c1c", 0: "#8b7a6b" }, snow: { 1: "#38bdf8", 2: "#2563eb", 3: "#4338ca" } };
  function officialImage(kind, color) {
    const size = 52, c = document.createElement("canvas"); c.width = c.height = size;
    const g = c.getContext("2d");
    g.beginPath(); g.arc(26, 26, 24, 0, Math.PI * 2); g.fillStyle = "#0b0f17"; g.fill();
    g.beginPath(); g.arc(26, 26, 22.5, 0, Math.PI * 2); g.fillStyle = "#ffffff"; g.fill();
    g.beginPath(); g.arc(26, 26, 18.5, 0, Math.PI * 2); g.fillStyle = color; g.fill();
    g.translate(13, 13); g.scale(26 / 24, 26 / 24);
    const path = new Path2D(kind === "fire" ? IC.flame : IC.cold);
    if (kind === "fire") { g.fillStyle = "#ffffff"; g.fill(path); } else { g.strokeStyle = "#ffffff"; g.lineWidth = 2.6; g.lineCap = g.lineJoin = "round"; g.stroke(path); }
    return g.getImageData(0, 0, size, size);
  }
  function flameImage() {
    const size = 32, c = document.createElement("canvas"); c.width = c.height = size;
    const g = c.getContext("2d"), path = new Path2D(IC.flame);
    g.translate(3, 2); g.scale(26 / 24, 27 / 24);
    const grad = g.createLinearGradient(0, 2, 0, 22); grad.addColorStop(0, "#fde047"); grad.addColorStop(0.45, "#f97316"); grad.addColorStop(1, "#dc2626");
    g.fillStyle = grad; g.fill(path); g.lineWidth = 1.6; g.strokeStyle = "#3b0a0a"; g.lineJoin = "round"; g.stroke(path);
    return g.getImageData(0, 0, size, size);
  }
  const KINDS = ["quake", "alert", "typhoon", "fire", "cold", "flood", "heat"];
  const on = new Set(local.get("dzLayers", []).filter(k => KINDS.includes(k)));
  if (!local.get("dzHeatOff", false)) { local.set("dzHeatOff", true); if (on.delete("heat")) local.set("dzLayers", [...on]); }   // 미확인이라 처음 한 번은 꺼 둠(다시 켜면 그대로 기억)
  const data = { quake: null, alert: null, typhoon: null, heat: null, fire: null, flood: null, cold: null };   // 마지막으로 받은 GeoJSON
  let ctrlBox = null, timer = null, ready = false;
  const empty = () => ({ type: "FeatureCollection", features: [] });
  const pt = (lng, lat, props) => ({ type: "Feature", geometry: { type: "Point", coordinates: [lng, lat] }, properties: props });

  // ── 자료 받기 ──
  async function fetchQuakes() {
    const since = new Date(Math.max(Date.now() - 30 * 86400e3, Date.parse(sinceIso()))).toISOString();
    const rows = await fetchRows(() => db.from("dz_quakes").select("id,mag,place,time,lat,lng,depth,alert,tsunami,url").gte("time", since).order("time", { ascending: false }).order("id"), 5000);
    await placeReady;
    return { type: "FeatureCollection", features: rows.map(r => pt(r.lng, r.lat, { ...r, alert: r.alert || "", label: r.mag >= 4.5 ? `${(+r.mag).toFixed(1)} ${quakeWhere(r.place).region}` : "" })) };
  }
  // 지역·내용을 쉬운 말로(dz-place.js, 나라 이름표 country-data.js). 못 불러오면 영어 그대로 보여 줌
  const loadJs = src => new Promise(ok => { const s = document.createElement("script"); s.src = src; s.onload = s.onerror = ok; document.head.append(s); });
  const placeReady = Promise.race([Promise.all([globalThis.DZPLACE ? 0 : loadJs("dz-place.js"), globalThis.COUNTRY_DATA ? 0 : loadJs("country-data.js")]), new Promise(ok => setTimeout(ok, 6000))]);
  const quakeWhere = place => globalThis.DZPLACE ? DZPLACE.quakePlace(place, LANG) : { region: place || "", detail: "", iso: null };
  const alertWhere = r => !globalThis.DZPLACE ? r.country || "" : r.country ? DZPLACE.short(DZPLACE.countries(r.country, LANG), LANG) : r.type === "TC" ? DZPLACE.sea(r.lat, r.lng, LANG) : "";
  const typeName = ty => TX[LANG]?.types[ty] || TX.ko.types[ty] || ty;
  const alertLabel = r => [typeName(r.type), r.type === "TC" && r.name ? String(r.name).replace(/-\d+$/, "") : "", alertWhere(r)].filter(Boolean).join(" · ");
  // GDACS 경보를 보여 줄 기간(처음 나온 뒤 며칠): 오래가는 재난은 길게
  const ALERT_DAYS = { TC: 7, EQ: 7, WF: 7, FL: 21, VO: 21, DR: 60 };
  // ── 태풍 진로: 조각 잇기 → 현재 위치에서 지나온 길/예상 진로로 나눔 ──
  const CAT_COLOR = { TD: "#60a5fa", TS: "#facc15", TY: "#f97316", ST: "#dc2626" };
  const catOf = label => { const t = String(label || "").toUpperCase(); const m = t.match(/CAT[^0-9]*([1-5])/);
    return m ? (Number(m[1]) >= 3 ? "ST" : "TY") : /HU|TY|STY|CAT/.test(t) ? "TY" : /TD|DEP/.test(t) ? "TD" : "TS"; };
  const RANK = { TD: 1, TS: 2, TY: 3, ST: 4 };
  // 지금 세기: GDACS severity "Tropical Depression (maximum wind speed of 56 km/h)" → 세기·바람
  function sevCat(sev) {
    const t = String(sev || ""), kmh = Number(t.match(/(\d+)\s*km\/h/i)?.[1]) || null, c = t.match(/categor\w*\s*(\d)/i);
    const cat = c ? (Number(c[1]) >= 3 ? "ST" : "TY") : /depression/i.test(t) ? "TD" : /storm/i.test(t) ? "TS" : /typhoon|hurricane|cyclone/i.test(t) ? "TY" : null;
    return { cat, kmh };
  }
  const midOf = coords => coords[Math.floor((coords.length - 1) / 2)];
  const ringMid = g => { const r = g.type === "Polygon" ? g.coordinates[0] : g.coordinates[0][0]; let x = 0, y = 0; for (const c of r) { x += c[0]; y += c[1]; } return [x / r.length, y / r.length]; };
  let trackFC = empty(), windFC = empty();
  const tcInfo = new Map();                              // 태풍 id → { peak, wind } (팝업 설명용)
  function buildTracks(rows) {
    const lines = [], winds = [], marks = [];
    tcInfo.clear();
    for (const r of rows || []) {
      if (r.type !== "TC") continue;
      const fs = r.track?.features || [];
      const segs = fs.filter(f => f.geometry?.type === "LineString" && f.geometry.coordinates?.length >= 2);
      const cen = fs.find(f => f.geometry?.type === "Point")?.geometry.coordinates || [r.lng, r.lat];
      const K = c => `${(+c[0]).toFixed(2)},${(+c[1]).toFixed(2)}`;
      const byStart = new Map(segs.map(g => [K(g.geometry.coordinates[0]), g])), ends = new Set(segs.map(g => K(g.geometry.coordinates.at(-1))));
      let cur = segs.find(g => !ends.has(K(g.geometry.coordinates[0]))) || segs[0];
      const ordered = [], seen = new Set();
      while (cur && !seen.has(cur)) { seen.add(cur); ordered.push(cur); cur = byStart.get(K(cur.geometry.coordinates.at(-1))); }
      const chain = segs.length > 0 && ordered.length === segs.length;   // 다 이어졌을 때만 지나온 길/예상 진로를 나눔
      let ci = chain ? ordered.findIndex(g => K(g.geometry.coordinates[0]) === K(cen)) : -1;
      if (chain && ci < 0) {                                              // 현재 위치가 조각 시작과 딱 안 맞으면 가장 가까운 시작점
        let best = Infinity;
        ordered.forEach((g, i) => { const [x, y] = g.geometry.coordinates[0], d = (x - cen[0]) ** 2 + (y - cen[1]) ** 2; if (d < best) { best = d; ci = i; } });
      }
      const list = (chain ? ordered : segs).map((g, i) => ({ g, cat: catOf(g.properties?.polygonlabel), fc: chain && i >= ci ? 1 : 0 }));
      // 가장 센 구간: 세기가 가장 높은 조각들(진로 내내 같은 세기면 표시 안 함) → 가장 긴 연속 구간 가운데에 이름표
      const top = Math.max(0, ...list.map(x => RANK[x.cat])), low = Math.min(9, ...list.map(x => RANK[x.cat]));
      const hasPeak = list.length > 0 && top > low;
      let run = [], bestRun = [];
      for (const x of list) { if (hasPeak && RANK[x.cat] === top) { run.push(x); if (run.length > bestRun.length) bestRun = run.slice(); } else run = []; }
      for (const x of list) lines.push({ type: "Feature", geometry: x.g.geometry, properties: { id: r.id, name: r.name, cat: x.cat, fc: x.fc, peak: hasPeak && RANK[x.cat] === top ? 1 : 0 } });
      const info = { cat: top ? Object.keys(RANK).find(k => RANK[k] === top) : null, same: list.length > 0 && !hasPeak, peak: null, wind: null };
      if (bestRun.length) {
        const fcs = new Set(bestRun.map(x => x.fc)), mid = bestRun[Math.floor((bestRun.length - 1) / 2)];
        info.peak = fcs.size > 1 ? "peakNow" : fcs.has(1) ? "peakFc" : "peakPast";
        marks.push(pt(...midOf(mid.g.geometry.coordinates), { sid: r.id, kind: "peak", cat: info.cat, text: `${tx(info.peak)} · ${tx("cat")[info.cat]}` }));
      }
      // 바람 범위: 시속 60·90·120km 면(서버가 kmh 를 붙임, 예전 줄은 이름표에서 읽음) → 가장 센 면 가운데에 이름표
      let strongest = null;
      for (const f of fs) {
        if (!/Polygon/.test(f.geometry?.type || "")) continue;
        const kmh = Number(f.properties?.kmh) || Number(String(f.properties?.polygonlabel || "").match(/(\d+)\s*km\/h/i)?.[1]) || 60;
        winds.push({ type: "Feature", geometry: f.geometry, properties: { id: r.id, kmh } });
        if (!strongest || kmh > strongest.kmh) strongest = { kmh, g: f.geometry };
      }
      if (strongest) { info.wind = strongest.kmh; if (strongest.kmh > 60) marks.push(pt(...ringMid(strongest.g), { sid: r.id, kind: "wind", cat: "ST", text: tx("windMax").replace("{n}", strongest.kmh) })); }
      // 지금 위치: 세기 색 동그라미 + "이름 · 지금 세기 시속 N km"
      const sv = sevCat(r.severity), nowCat = sv.cat || (chain && list[ci] ? list[ci].cat : "TS");
      const nm = String(r.name || "").replace(/-\d+$/, "");
      marks.push(pt(cen[0], cen[1], { sid: r.id, kind: "now", cat: nowCat, text: `${nm ? `${nm} · ` : ""}${tx("now")} ${tx("cat")[nowCat]}${sv.kmh ? ` ${sv.kmh}km/h` : ""}` }));
      tcInfo.set(r.id, info);
    }
    trackFC = { type: "FeatureCollection", features: lines };
    windFC = { type: "FeatureCollection", features: winds };
    return { type: "FeatureCollection", features: marks };
  }
  const tcRows = new Map();                              // 태풍 id → 경보 줄(팝업용)
  async function fetchTyphoon() {
    const { data: rows, error } = await db.from("dz_alerts").select("id,type,level,name,country,title,severity,population,lat,lng,from_date,to_date,updated,url,track,track_at").eq("type", "TC").limit(50);
    if (error) { trackFC = empty(); windFC = empty(); tcRows.clear(); return empty(); }
    tcRows.clear();
    for (const { track, ...r } of rows || []) tcRows.set(r.id, { ...r, has_track: track?.features?.length ? 1 : 0, live: 1, time: r.from_date || r.updated, label: TX[LANG]?.types[r.type] || r.type });
    return buildTracks(rows);
  }
  let liveAlerts = true;                               // dz_alerts 표가 없으면(SQL 실행 전) false → 예전 방식
  async function fetchAlerts() {
    await placeReady;
    if (liveAlerts) {
      const { data: rows, error } = await db.from("dz_alerts").select("id,type,level,name,country,title,severity,population,lat,lng,from_date,to_date,updated,url,track_at").limit(500);
      if (!error) return { type: "FeatureCollection", features: (rows || []).map(r => pt(r.lng, r.lat,
        { ...r, has_track: r.track_at ? 1 : 0, live: 1, time: r.from_date || r.updated, label: alertLabel(r), icon: `dz-t-${r.type}-${r.level}` })) };
      liveAlerts = false;
    }
    return fetchAlertsOld();
  }
  async function fetchAlertsOld() {                    // GDACS: 같은 사건(eventid)은 가장 높은 등급 하나만
    const since = new Date(Date.now() - Math.max(...Object.values(ALERT_DAYS)) * 86400e3).toISOString();
    const rows = await fetchRows(() => db.from("news").select("title,url,latitude,longitude,published_at").eq("source_name", "GDACS").gte("published_at", since).order("published_at", { ascending: false }), 3000);
    const rank = { Green: 1, Orange: 2, Red: 3 }, best = new Map();
    for (const r of rows) {
      if (typeof r.latitude !== "number" || typeof r.longitude !== "number") continue;
      const u = r.url || "", type = (u.match(/eventtype=(\w+)/i) || [])[1]?.toUpperCase() || "", id = (u.match(/eventid=(\d+)/i) || [])[1] || u;
      const level = (u.match(/alertlevel=(\w+)/i) || [])[1] || "Green";
      if (Date.parse(r.published_at) < Date.now() - (ALERT_DAYS[type] ?? 7) * 86400e3) continue;
      const k = `${type}|${id}`, prev = best.get(k);
      if (!prev || (rank[level] ?? 0) > (rank[prev.level] ?? 0)) best.set(k, { ...r, type, level });
    }
    return { type: "FeatureCollection", features: [...best.values()].map(r => pt(r.longitude, r.latitude,
      { title: r.title, url: r.url, time: r.published_at, type: r.type, level: r.level, label: TX[LANG]?.types[r.type] || r.type, icon: `dz-t-${r.type}-${r.level}` })) };
  }
  async function fetchHeat() {
    const since = new Date(Date.now() - 24 * 3600e3).toISOString();
    const rows = await fetchRows(() => db.from("dz_hotspots").select("sat,acq,lat,lng,frp,daynight").gte("acq", since).order("acq", { ascending: false }).order("key"), 30000);
    return { type: "FeatureCollection", features: rows.map(r => pt(r.lng, r.lat, r)) };
  }
  // 산불·홍수·한파: 화면이 이미 받은 뉴스(items) 중 고른 기간·좌표 있는 것, 제목이 그 종류(DZKIND)인 것
  const newsRef = new Map();                            // 지도 점 번호 → 뉴스 한 건(팝업용)
  function newsKind(k) {
    if (!globalThis.DZKIND || typeof items === "undefined") return empty();
    const from = Date.now() - Number($("range").value) * 3600e3, feats = [];
    for (const it of items) {
      if (it._t < from || typeof it.latitude !== "number" || typeof it.longitude !== "number") continue;
      if (DZKIND.kindOf(it.title) !== k) continue;
      const id = it.id ?? it.url;
      newsRef.set(String(id), it);
      feats.push(pt(it.longitude, it.latitude, { nid: String(id), kind: k, icon: `dz-n-${k}`, t: it._t }));
    }
    return { type: "FeatureCollection", features: feats };
  }
  // 확인된 산불·눈(표 dz_confirmed). 뉴스가 바뀔 때마다 불리므로 10분 기억. 표가 없으면(SQL 실행 전) 뉴스만. 12시간 넘게 새로 못 받은 출처는 안 보임
  const confRef = new Map();
  let confP = null, confAt = 0;
  const confRows = () => {
    if (confP && Date.now() - confAt < 9.5 * 60e3) return confP;
    confAt = Date.now();
    const p = confP = (async () => {
      const rows = await fetchRows(() => db.from("dz_confirmed").select("id,src,kind,name,iso2,place,lat,lng,size_ha,contained,snow_cm,depth_cm,status,level,started_at,updated_at,cause,url").gte("fetched_at", new Date(Date.now() - 12 * 3600e3).toISOString()).order("id"), 5000);
      await placeReady;
      return rows;
    })().catch(e => { console.warn("disaster-layer confirmed", e); if (confP === p) confAt = Date.now() - 8.5 * 60e3; return []; });      // 실패하면 1분 뒤 다시
    return p;
  };
  async function withNews(k) {
    const rows = (await confRows()).filter(r => r.kind === (k === "fire" ? "fire" : "snow") && r.status !== "out"), news = newsKind(k);
    const feats = rows.map(r => {
      confRef.set(r.id, r);
      const dim = r.status === "controlled", label = r.kind === "fire" ? (r.size_ha >= 10 ? `${Math.round(r.size_ha).toLocaleString()}ha` : "") : r.snow_cm != null ? `${Math.round(r.snow_cm)}cm` : "";
      return pt(r.lng, r.lat, { cid: r.id, kind: k, off: 1, level: r.level, dim: dim ? 1 : 0, icon: `dz-c-${r.kind}-${dim ? 0 : r.level}`, label, t: -(r.level * 10 + (dim ? 0 : 5)) });     // t 는 그리는 순서: 뉴스보다 위, 클수록 위
    });
    return { type: "FeatureCollection", features: [...news.features, ...feats] };
  }
  const FETCH = { quake: fetchQuakes, alert: fetchAlerts, typhoon: fetchTyphoon, heat: fetchHeat, fire: () => withNews("fire"), flood: async () => newsKind("flood"), cold: () => withNews("cold") };

  const seq = {};
  let lastAt = 0;
  async function refresh(kinds = [...on]) {
    if (!map || !ready) return;
    lastAt = Date.now();
    await Promise.all(kinds.filter(k => on.has(k)).map(async k => {
      const n = (seq[k] = (seq[k] || 0) + 1);
      try {
        const fc = await FETCH[k]();
        if (n !== seq[k]) return;                         // 그 사이 더 새 요청(기간 바꿈 등)이 있었으면 버림
        data[k] = fc;
        map.getSource(`dz-${k}`)?.setData(fc);
        if (k === "fire" || k === "cold") offCount(k);
        if (k === "typhoon") { map.getSource("dz-track")?.setData(trackFC); map.getSource("dz-wind")?.setData(windFC); tcCount(); }
      } catch (e) { console.warn("disaster-layer", k, e); }     // 못 받아도 뉴스 지도는 그대로(버튼만 켜진 채 점 없음)
    }));
  }
  function show(k, vis) {
    for (const id of LAYERS[k]) if (map.getLayer(id)) map.setLayoutProperty(id, "visibility", vis ? "visible" : "none");
  }

  // ── 지도 레이어 (뉴스 묶음 "clusters" 아래에 끼워서 뉴스 점을 가리지 않게) ──
  const LAYERS = { heat: ["dz-heat", "dz-heat-icon"], alert: ["dz-alert", "dz-alert-icon", "dz-alert-label"],
    typhoon: ["dz-wind", "dz-wind-line", "dz-track-peak", "dz-track", "dz-track-fc", "dz-tc-mark", "dz-tc-now", "dz-tc-label"], quake: ["dz-quake", "dz-quake-label"], fire: ["dz-fire"], flood: ["dz-flood"], cold: ["dz-cold"] };
  const QCOLOR = ["match", ["get", "alert"], "green", LEVEL.green, "yellow", LEVEL.yellow, "orange", LEVEL.orange, "red", LEVEL.red, "#e2e8f0"];
  const QSIZE = ["interpolate", ["linear"], ["get", "mag"], 2.5, 3, 4, 5, 5, 8, 6, 12, 7, 17, 8, 23];
  const OFF = ["==", ["coalesce", ["get", "off"], 0], 1];                // 공식 확인 자료
  const BIG = [">=", ["get", "mag"], 4.5];
  const FRP = ["interpolate", ["linear"], ["coalesce", ["get", "frp"], 0], 0, 0.85, 50, 1, 300, 1.35];   // 열이 셀수록 불꽃 크게
  function addLayers() {
    if (map.getSource("dz-quake")) return;
    const before = map.getLayer("clusters") ? "clusters" : undefined;
    map.addSource("dz-heat", { type: "geojson", data: data.heat || empty(), attribution: "NASA FIRMS" });
    map.addSource("dz-alert", { type: "geojson", data: data.alert || empty() });          // GDACS·USGS 출처 표기는 이미 지도 ⓘ에 있음
    map.addSource("dz-track", { type: "geojson", data: trackFC });
    map.addSource("dz-wind", { type: "geojson", data: windFC });
    map.addSource("dz-typhoon", { type: "geojson", data: data.typhoon || empty() });
    map.addSource("dz-quake", { type: "geojson", data: data.quake || empty() });
    for (const k of NEWSK) map.addSource(`dz-${k}`, { type: "geojson", data: data[k] || empty() });
    for (const ty of ["TC", "FL", "VO", "WF", "DR", "EQ"]) for (const [lv, col] of [["Green", LEVEL.green], ["Orange", LEVEL.orange], ["Red", LEVEL.red]])
      if (!map.hasImage(`dz-t-${ty}-${lv}`)) map.addImage(`dz-t-${ty}-${lv}`, badgeImage(ty, col), { pixelRatio: 2 });
    if (!map.hasImage("dz-flame")) map.addImage("dz-flame", flameImage(), { pixelRatio: 2 });
    for (const k of NEWSK) if (!map.hasImage(`dz-n-${k}`)) map.addImage(`dz-n-${k}`, badgeImage(k, NCOLOR[k]), { pixelRatio: 2 });
    for (const [kd, cs] of Object.entries(CCOLOR)) for (const [lv, col] of Object.entries(cs)) if (!map.hasImage(`dz-c-${kd}-${lv}`)) map.addImage(`dz-c-${kd}-${lv}`, officialImage(kd, col), { pixelRatio: 2 });
    map.addLayer({ id: "dz-heat", type: "circle", source: "dz-heat", maxzoom: 5, layout: { visibility: "none" }, paint: {
      "circle-color": HEAT, "circle-opacity": ["case", ["in", "~n", ["get", "sat"]], 0.5, 0.85],
      "circle-radius": ["interpolate", ["linear"], ["zoom"], 1, 1.6, 4, 2.4, 8, 4.5, 12, 7] } }, before);
    map.addLayer({ id: "dz-heat-icon", type: "symbol", source: "dz-heat", minzoom: 5, layout: { visibility: "none",       // 확대하면 불꽃 모양(열이 셀수록 크게)
      "icon-image": "dz-flame", "icon-allow-overlap": true, "icon-ignore-placement": true, "icon-anchor": "bottom",
      "icon-size": ["interpolate", ["linear"], ["zoom"], 5, ["*", 0.8, FRP], 8, ["*", 1.05, FRP], 12, ["*", 1.4, FRP]] } }, before);   // 확대 공식은 맨 바깥에만 둘 수 있음
    // 태풍 진로(경보 동그라미 아래): 바람 범위 면 → 지나온 길 실선 → 예상 진로 점선, 색 = 세기
    const TC_COLOR = ["match", ["get", "cat"], "TD", CAT_COLOR.TD, "TS", CAT_COLOR.TS, "TY", CAT_COLOR.TY, "ST", CAT_COLOR.ST, CAT_COLOR.TS];
    // 바람 면: 시속 60km 옅은 주황 → 90km 진한 주황 → 120km 빨강(겹쳐서 가운데가 가장 진함)
    const WCOL = ["step", ["coalesce", ["get", "kmh"], 60], "#f97316", 120, "#dc2626"];
    map.addLayer({ id: "dz-wind", type: "fill", source: "dz-wind", layout: { visibility: "none" }, paint: { "fill-color": WCOL, "fill-opacity": ["step", ["coalesce", ["get", "kmh"], 60], 0.08, 90, 0.16, 120, 0.3] } }, before);
    map.addLayer({ id: "dz-wind-line", type: "line", source: "dz-wind", layout: { visibility: "none" }, paint: { "line-color": WCOL, "line-opacity": 0.5, "line-width": ["step", ["coalesce", ["get", "kmh"], 60], 1, 120, 1.6], "line-dasharray": [3, 2] } }, before);
    // 가장 센 구간: 진로 아래 굵고 흐린 빛
    map.addLayer({ id: "dz-track-peak", type: "line", source: "dz-track", filter: ["==", ["get", "peak"], 1], layout: { visibility: "none", "line-cap": "round", "line-join": "round" },
      paint: { "line-color": TC_COLOR, "line-opacity": 0.38, "line-blur": 3, "line-width": ["interpolate", ["linear"], ["zoom"], 2, 11, 6, 18] } }, before);
    map.addLayer({ id: "dz-track", type: "line", source: "dz-track", filter: ["==", ["get", "fc"], 0], layout: { visibility: "none", "line-cap": "round", "line-join": "round" },
      paint: { "line-color": TC_COLOR, "line-width": ["interpolate", ["linear"], ["zoom"], 2, 2.5, 6, 4.5] } }, before);
    map.addLayer({ id: "dz-track-fc", type: "line", source: "dz-track", filter: ["==", ["get", "fc"], 1], layout: { visibility: "none", "line-cap": "butt" },
      paint: { "line-color": TC_COLOR, "line-width": ["interpolate", ["linear"], ["zoom"], 2, 2.5, 6, 4.5], "line-dasharray": [1.5, 1.2] } }, before);
    // 태풍 표시: 가장 센 구간·바람 이름표 자리(작은 점) → 지금 위치(세기 색 큰 동그라미) → 글자
    map.addLayer({ id: "dz-tc-mark", type: "circle", source: "dz-typhoon", filter: ["!=", ["get", "kind"], "now"], layout: { visibility: "none" }, paint: {
      "circle-color": TC_COLOR, "circle-radius": 5.5, "circle-stroke-color": "#ffffff", "circle-stroke-width": 1.5 } }, before);
    map.addLayer({ id: "dz-tc-now", type: "circle", source: "dz-typhoon", filter: ["==", ["get", "kind"], "now"], layout: { visibility: "none" }, paint: {
      "circle-color": TC_COLOR, "circle-radius": ["interpolate", ["linear"], ["zoom"], 2, 7, 6, 10], "circle-stroke-color": "#ffffff", "circle-stroke-width": 2.5 } }, before);
    map.addLayer({ id: "dz-tc-label", type: "symbol", source: "dz-typhoon", layout: { visibility: "none",
      "text-field": ["get", "text"], "text-font": ["Noto Sans Bold"], "text-size": ["match", ["get", "kind"], "now", 12, 11], "text-anchor": "top",
      "text-offset": ["match", ["get", "kind"], "now", ["literal", [0, 1.1]], ["literal", [0, 0.8]]], "text-max-width": 14,
      "symbol-sort-key": ["match", ["get", "kind"], "now", 0, "peak", 1, 2] },
      paint: { "text-color": ["match", ["get", "kind"], "now", "#ffffff", "wind", "#fecaca", "#fde68a"], "text-halo-color": "#0b0f17", "text-halo-width": 2 } }, before);
    map.addLayer({ id: "dz-alert", type: "circle", source: "dz-alert", layout: { visibility: "none" }, paint: {
      "circle-color": ["match", ["get", "level"], "Red", LEVEL.red, "Orange", LEVEL.orange, LEVEL.green], "circle-opacity": 0.12,
      "circle-stroke-color": ["match", ["get", "level"], "Red", LEVEL.red, "Orange", LEVEL.orange, LEVEL.green], "circle-stroke-width": 3,
      "circle-radius": ["match", ["get", "level"], "Red", 23, "Orange", 20, 17] } }, before);       // 같은 자리 뉴스 점(약 14px) 바깥으로
    map.addLayer({ id: "dz-alert-icon", type: "symbol", source: "dz-alert", layout: { visibility: "none",                  // 동그라미 위쪽에 종류 아이콘(가운데는 뉴스 점 자리)
      "icon-image": ["get", "icon"], "icon-size": 1.2, "icon-allow-overlap": true, "icon-ignore-placement": true, "icon-anchor": "bottom",
      "icon-offset": ["match", ["get", "level"], "Red", ["literal", [0, -14]], "Orange", ["literal", [0, -12]], ["literal", [0, -10]]] } }, before);
    map.addLayer({ id: "dz-alert-label", type: "symbol", source: "dz-alert", minzoom: 2.5, layout: { visibility: "none",
      "text-field": ["get", "label"], "text-font": ["Noto Sans Bold"], "text-size": 11, "text-offset": [0, 2.1], "text-anchor": "top", "text-allow-overlap": false },
      paint: { "text-color": "#ffffff", "text-halo-color": "#0b0f17", "text-halo-width": 2 } }, before);
    map.addLayer({ id: "dz-quake", type: "circle", source: "dz-quake", layout: { visibility: "none" }, paint: {
      // 규모 4.5 이상은 뉴스에도 같은 자리 점이 있어서(뉴스 수집기) 그 바깥에 보이는 고리로: 테두리 = 피해 예상 등급 색
      "circle-color": QCOLOR, "circle-opacity": ["case", BIG, 0.22, 0.85],
      "circle-stroke-color": ["case", BIG, QCOLOR, "#0b0f17"], "circle-stroke-width": ["case", BIG, 3, 1],
      "circle-radius": ["case", BIG, ["max", 17, QSIZE], QSIZE] } }, before);
    map.addLayer({ id: "dz-quake-label", type: "symbol", source: "dz-quake", minzoom: 2.5, filter: ["!=", ["coalesce", ["get", "label"], ""], ""], layout: { visibility: "none",   // 큰 지진은 "5.2 일본"처럼 지도에 바로
      "text-field": ["get", "label"], "text-font": ["Noto Sans Bold"], "text-size": 11, "text-offset": [0, 1.9], "text-anchor": "top", "text-max-width": 12, "symbol-sort-key": ["-", 0, ["get", "mag"]] },
      paint: { "text-color": "#e2e8f0", "text-halo-color": "#0b0f17", "text-halo-width": 2 } }, before);
    for (const k of NEWSK)                                // 뉴스 점(가운데) 위쪽에 종류 아이콘 — 가운데는 뉴스 점이 덮음
      map.addLayer({ id: `dz-${k}`, type: "symbol", source: `dz-${k}`, layout: { visibility: "none",
        "icon-image": ["get", "icon"], "icon-allow-overlap": true, "icon-ignore-placement": true,
        "icon-size": ["interpolate", ["linear"], ["zoom"], 2, ["case", OFF, ["match", ["get", "level"], 3, 0.95, 2, 0.8, 0.62], k === "flood" ? 1.1 : 0.8], 6, ["case", OFF, ["match", ["get", "level"], 3, 1.25, 2, 1.1, 0.95], k === "flood" ? 1.1 : 0.9]],
        "icon-anchor": ["case", OFF, "center", "bottom"], "icon-offset": ["case", OFF, ["literal", [0, 0]], ["literal", [0, -9]]],
        "text-field": ["step", ["zoom"], ["case", [">=", ["coalesce", ["get", "level"], 0], 2], ["coalesce", ["get", "label"], ""], ""], 5.5, ["coalesce", ["get", "label"], ""]], "text-font": ["Noto Sans Bold"], "text-size": 11, "text-anchor": "top", "text-offset": [0, 1.25], "text-optional": true,
        "symbol-sort-key": ["-", 0, ["get", "t"]] },
        paint: { "icon-opacity": ["case", OFF, ["case", ["==", ["get", "dim"], 1], 0.75, 1], k === "flood" ? 1 : 0.85], "text-color": "#ffffff", "text-halo-color": "#0b0f17", "text-halo-width": 2 } });
    for (const k of on) show(k, true);
    if (!handlersOn) bindHandlers();
  }

  // ── 누르기: 재난 표시를 누르면 재난 정보가 먼저(2026-12-18 사용자 — 예전엔 겹친 뉴스가 먼저 열려 재난 정보를 볼 수 없었음). 겹친 뉴스는 카드의 단추로 ──
  let handlersOn = false, pending = null;
  const ids = () => KINDS.filter(k => on.has(k)).flatMap(k => LAYERS[k]).filter(id => !/^dz-(track|wind)/.test(id) && map.getLayer(id));
  const box = (p, r) => [[p.x - r, p.y - r], [p.x + r, p.y + r]];
  const featKey = f => `${f.source === "dz-typhoon" ? "dz-alert" : f.source}|${f.properties.id || f.properties.sid || f.properties.cid || f.properties.nid || f.geometry.coordinates.map(v => v.toFixed(3)).join()}`;
  // 그림이 실제로 보이는 자리(종류 아이콘·이름표는 좌표보다 위·아래에 그려짐)
  const LIFT = { "dz-alert-icon": -26, "dz-fire": -21, "dz-flood": -21, "dz-cold": -21, "dz-alert-label": 28, "dz-quake-label": 26, "dz-tc-label": 18, "dz-heat-icon": -12 };
  function pick(p) {
    const list = ids(); if (!list.length) return null;
    const found = map.queryRenderedFeatures(box(p, isPhone() ? 10 : 6), { layers: list }); if (!found.length) return null;
    const dist = (f, lift = 0) => { const q = map.project(f.geometry.coordinates); return Math.hypot(q.x - p.x, q.y + lift - p.y); };
    const news = map.queryRenderedFeatures(box(p, 10), { layers: ["clusters", "points"].filter(id => map.getLayer(id)) })[0] || null, nd = news ? dist(news) : Infinity;
    // 뉴스와 겹쳤을 때: 뉴스 가운데를 또렷이 더 가까이 눌렀거나, 작은 점(열원·작은 지진)이 뉴스 밑에 가려 있으면 예전처럼 뉴스
    const hit = new Map();
    for (const f of found) {
      const id = f.layer.id, lift = f.properties.off ? 0 : LIFT[id] || 0, d = dist(f, lift), small = id === "dz-heat" || id === "dz-heat-icon" || (id === "dz-quake" && +f.properties.mag < 4.5);
      if (news && (small ? nd < 14 : !NEWSK.includes(id.slice(3)) && d > nd + 8)) continue;
      const k = featKey(f), o = hit.get(k); if (!o || d < o.d) hit.set(k, { f, d, small });
    }
    const all = [...hit.values()].sort((a, b) => a.small - b.small || a.d - b.d).map(x => x.f);
    return all.length ? { all: all.slice(0, 20), news } : null;
  }
  function openDz({ all, news }, i = 0) {
    const f = all[i], c = cardOf(f), foot = el("div", "dz-foot");
    if (all.length > 1) {
      const nav = el("div", "dz-nav"), go = (d, sign, name) => { const b = el("button", null, sign); b.type = "button"; b.setAttribute("aria-label", tx(name)); b.addEventListener("click", () => openDz({ all, news }, (i + d + all.length) % all.length)); return b; };
      nav.append(go(-1, "‹", "prev"), el("span", null, tx("nth").replace("{n}", all.length).replace("{i}", i + 1)), go(1, "›", "next")); c.prepend(nav);
    }
    if (news) {
      const n = news.properties.cluster ? news.properties.point_count : 1, b = el("button", "dz-more", tx(n > 1 ? "hereNews" : "hereOne").replace("{n}", n.toLocaleString())); b.type = "button";
      b.addEventListener("click", () => { popup?.remove(); news.properties.cluster ? openCluster(news) : openItem(drawn[news.properties.i], false); }); foot.append(b);
    }
    if (foot.childNodes.length) c.append(foot);
    popup?.remove();
    popup = new maplibregl.Popup({ maxWidth: "320px", offset: 10, focusAfterOpen: false, className: "dz-pop" }).setLngLat(f.geometry.coordinates).setDOMContent(c).addTo(map);
    if (f.source === "dz-alert" || f.source === "dz-quake" || f.source === "dz-heat" || f.properties.off) nearest(f).then(v => { const s = c.querySelector(".dz-near"); if (!s) return; if (v) s.lastChild.textContent = v; else s.remove(); fit(); });
    fit();
  }
  // 카드가 지도 밖이나 아래 범례에 가리지 않게: 높이를 지도에 맞추고 모자라면 지도를 살짝 밀기
  function fit() {
    const pe = popup?.getElement?.(); if (!pe) return;
    const mr = map.getContainer().getBoundingClientRect(), lg = $("legend")?.getBoundingClientRect(), low = lg && lg.height && lg.top > mr.top + mr.height / 2 && lg.top < mr.bottom ? lg.top : mr.bottom;
    const top = lg && lg.height && lg.top <= mr.top + mr.height / 2 && lg.bottom > mr.top ? lg.bottom : mr.top;      // 휴대폰은 범례가 지도 위쪽
    const cardEl = pe.querySelector(".dz-card, .card"); if (cardEl) cardEl.style.maxHeight = `${Math.max(180, Math.min(460, low - top - 70))}px`;
    const r = (pe.querySelector(".maplibregl-popup-content") || pe).getBoundingClientRect(), dx = r.left < mr.left + 8 ? r.left - mr.left - 8 : r.right > mr.right - 8 ? r.right - mr.right + 8 : 0, dy = r.bottom > low - 8 ? r.bottom - low + 8 : r.top < top + 8 ? r.top - top - 8 : 0;
    if (dx || dy) map.panBy([dx, dy], { duration: 250 });
  }
  // 가까운 곳: 지금 화면에 받아 둔 지도 글자(도시·마을, 한국어 이름) 중 가장 가까운 것 — 새로 묻는 곳 없음
  async function nearest(f) {
    if (!globalThis.DZPLACE) return null;
    const [lng, lat] = f.geometry.coordinates, src = Object.keys(map.getStyle().sources).find(s => map.getSource(s)?.type === "vector"); if (!src) return null;
    let best = null;
    for (const q of map.querySourceFeatures(src, { sourceLayer: "place", filter: ["in", ["get", "class"], ["literal", ["city", "town", "village"]]] })) {
      const [x, y] = q.geometry.coordinates || [], p = q.properties, n = p[`name:${LANG}`] || (LANG === "ko" ? "" : p["name:latin"] || p.name); if (!n || typeof x !== "number") continue;
      const d = DZPLACE.km(y, x, lat, lng); if (!best || d < best.d) best = { d, n, x, y };
    }
    if (!best || best.d > 600) return null;
    return tx("nearV").replace("{p}", best.n).replace("{d}", DZPLACE.dirKo(best.y, best.x, lat, lng)).replace("{n}", Math.max(10, Math.round(best.d / 10) * 10));
  }
  // 이 재난을 다룬 소식: 화면이 받아 둔 뉴스 중 같은 종류 제목 + 가까운 곳(400km)이거나 같은 나라
  const KIND_OF = { EQ: "quake", TC: "typhoon", FL: "flood", VO: "volcano", WF: "fire", DR: "drought" };
  // 지진은 그 지진 뒤에 나온 기사만: 제목에 규모가 있으면 비슷해야(±0.4) 하고, 없으면 가까운 곳 기사만(같은 나라의 다른 지진이 붙지 않게)
  const magIn = s => { const m = /(?:\bM|magnitude|규모|Ｍ)\s*(\d(?:\.\d)?)/i.exec(s) || /(\d\.\d)[- ]?(?:magnitude|strong|규모)/i.exec(s); return m ? +m[1] : null; };
  function related(kind, lat, lng, codes, word, q, strict) {     // strict = 확인된 산불·눈: 200km 안, 실제로 일어난 소식만
    if (!globalThis.DZKIND || !globalThis.DZPLACE || typeof items === "undefined") return [];
    const set = new Set(codes), re = word && word.length > 2 ? new RegExp(`\\b${word.replace(/[^a-z]/gi, "")}\\b`, "i") : null, out = [], seen = new Set();
    for (const it of items) {
      if (/USGS|EMSC|BMKG|GDACS|NOAA|기상청|気象庁/.test(it.source_name || "")) continue;
      if ((!strict && DZKIND.topicOf || DZKIND.kindOf)(it.title) !== kind) continue;
      const near = typeof it.latitude === "number" && DZPLACE.km(lat, lng, it.latitude, it.longitude) < (strict ? 200 : 400), same = set.size && set.has(DZPLACE.iso(it.country));
      if (q) { const m = magIn(it.title); if (it._t < q.t - 6e5 || (m != null ? Math.abs(m - q.mag) > 0.4 || !(near || same) : !near)) continue; }
      if (kind === "typhoon" ? !(re && re.test(it.title)) && !near : !(near || same)) continue;
      const k = String(it.title).slice(0, 40); if (seen.has(k)) continue; seen.add(k); out.push([near ? 0 : 1, it]);
    }
    return out.sort((a, b) => a[0] - b[0] || b[1]._t - a[1]._t).slice(0, 3).map(x => x[1]);
  }
  function newsBox(list) {
    const d = el("div", "dz-news"); d.append(el("div", "dz-k", `📰 ${tx("heard")}`));
    if (!list.length) d.append(el("div", "dz-note", tx("noHeard")));
    for (const it of list) { const b = el("button", "dz-newsb"), s = el("span"); b.type = "button"; setText(s, it.title, null, true); b.append(s, el("small", null, ` ${it.source_name || ""} · ${ago(it._t)}`)); b.addEventListener("click", () => openItem(it, true)); d.append(b); }
    return d;
  }
  // index.html 의 누르기가 먼저 실행되므로, 그 전에(캡처 단계) 재난을 눌렀는지 봐 두고 뉴스 열기를 건너뜀
  const baseCluster = openCluster, baseItem = openItem;
  openCluster = function (...a) { if (!pending) return baseCluster.apply(this, a); };
  openItem = function (it, move, ...r) { if (!(pending && !move)) return baseItem.call(this, it, move, ...r); };
  function bindHandlers() {
    handlersOn = true;
    const area = map.getCanvasContainer(), at = e => { const r = map.getCanvas().getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    map.getContainer().addEventListener("click", e => {
      pending = null;
      if (!area.contains(e.target)) return;
      try { pending = pick(at(e)); } catch (err) { console.warn("disaster-layer", err); }
      if (pending) setTimeout(() => { pending = null; }, 0);
    }, true);
    map.on("click", () => { if (!pending) return; const p = pending; pending = null; openDz(p); });
    // 마우스를 올리면 무엇·어디인지 한 줄로(PC)
    const tip = el("div", "dz-tip"); tip.hidden = true; map.getContainer().append(tip);
    let last = 0;
    map.on("mousemove", e => {
      if (!ids().length) { tip.hidden = true; return; }
      const now = performance.now(); if (now - last < 40) return; last = now;
      const h = pick(e.point); tip.hidden = !h || !matchMedia("(hover: hover)").matches;
      if (!h) return;
      map.getCanvas().style.cursor = "pointer";
      if (tip.hidden) return;
      tip.textContent = tipOf(h.all[0]) + (h.all.length > 1 ? ` (+${h.all.length - 1})` : "");
      const w = map.getContainer().clientWidth; tip.style.left = `${Math.min(e.point.x + 14, w - tip.offsetWidth - 8)}px`; tip.style.top = `${e.point.y + 16}px`;
    });
    map.on("mouseout", () => { tip.hidden = true; });
    map.on("movestart", () => { tip.hidden = true; });
  }
  function tipOf(f) {
    const p = f.properties;
    if (f.source === "dz-quake") return `${tx("quakeName").replace("{m}", (+p.mag).toFixed(1))} · ${quakeWhere(p.place).region} · ${ago(Date.parse(p.time))}`;
    if (f.source === "dz-alert") return p.label || "";
    if (f.source === "dz-typhoon") { const r = tcRows.get(p.sid); return r ? alertLabel(r) : p.text || ""; }
    if (f.source === "dz-heat") return `${tx("heatTitle")} · ${ago(Date.parse(p.acq))}`;
    if (p.off) { const r = confRef.get(p.cid); return r ? [confTitle(r), confWhere(r), p.label].filter(Boolean).join(" · ") : tx(p.kind); }
    const it = newsRef.get(String(p.nid)); return it ? `${tx(p.kind)} · ${it.tr || it.title}`.slice(0, 80) : tx(p.kind);
  }
  function link(href, text) {
    if (!/^https?:\/\//i.test(href || "")) return null;
    const a = el("a", "dz-link", text); a.href = href; a.target = "_blank"; a.rel = "noopener noreferrer";
    return a;
  }
  const nearLine = line => { const d = line(tx("near"), "…"); d.classList.add("dz-near"); return d; };
  // ── 확인된 산불·눈 카드 ──
  const US_KO = { AL: "앨라배마", AK: "알래스카", AZ: "애리조나", AR: "아칸소", CA: "캘리포니아", CO: "콜로라도", CT: "코네티컷", DE: "델라웨어", FL: "플로리다", GA: "조지아", HI: "하와이", ID: "아이다호", IL: "일리노이", IN: "인디애나", IA: "아이오와", KS: "캔자스", KY: "켄터키", LA: "루이지애나", ME: "메인", MD: "메릴랜드", MA: "매사추세츠", MI: "미시간", MN: "미네소타", MS: "미시시피", MO: "미주리", MT: "몬태나", NE: "네브래스카", NV: "네바다", NH: "뉴햄프셔", NJ: "뉴저지", NM: "뉴멕시코", NY: "뉴욕", NC: "노스캐롤라이나", ND: "노스다코타", OH: "오하이오", OK: "오클라호마", OR: "오리건", PA: "펜실베이니아", RI: "로드아일랜드", SC: "사우스캐롤라이나", SD: "사우스다코타", TN: "테네시", TX: "텍사스", UT: "유타", VT: "버몬트", VA: "버지니아", WA: "워싱턴주", WV: "웨스트버지니아", WI: "위스콘신", WY: "와이오밍" };
  const CNAME = { US: ["미국", "USA", "アメリカ"], AU: ["호주", "Australia", "オーストラリア"], JP: ["일본", "Japan", "日本"], KR: ["한국", "South Korea", "韓国"] };
  const CSRC = { nifc: "National Interagency Fire Center (WFIGS)", nsw: "NSW Rural Fire Service (CC BY)", qld: "Queensland Fire Department (CC BY 4.0)", nws: "NOAA / National Weather Service", jma: "気象庁ホームページ (アメダス) を加工して作成", kfs: "산림청 산불발생통계", kma: "기상청 기상특보" };
  const confTitle = r => r.kind === "fire" ? tx("cFire") : r.status === "warning" ? tx("cWarn") : r.status === "advisory" ? tx("cAdv") : tx("cSnow");
  function confWhere(r) {
    const c = (CNAME[r.iso2] || [r.iso2])[{ en: 1, ja: 2 }[LANG] || 0] || "", st = r.iso2 === "US" ? (String(r.place || "").match(/([A-Z]{2})$/) || [])[1] : null;
    const reg = st ? (LANG === "ko" ? US_KO[st] || st : st) : r.iso2 === "AU" ? (LANG === "ko" ? (/Queensland/.test(r.place) ? "퀸즐랜드주" : "뉴사우스웨일스주") : /Queensland/.test(r.place) ? "Queensland" : "New South Wales") : r.iso2 === "KR" ? r.place || r.name : LANG === "ja" ? r.name : r.place || r.name;
    return [c, reg].filter(Boolean).join(" ");
  }
  function confCard(f, line) {
    const r = confRef.get(f.properties.cid); if (!r) return el("div", "card dz-card", "—");
    const c = el("div", "card dz-card"), tu = Date.parse(r.updated_at), ts = Date.parse(r.started_at);
    c.append(el("div", "title", `${r.kind === "fire" ? "🔥" : "❄️"} ${confTitle(r)}`), el("div", "dz-where", `📍 ${confWhere(r)}`));
    const sub = r.iso2 === "KR" ? (r.kind === "snow" && r.name !== r.place ? r.name : "") : r.iso2 === "JP" ? r.name : [r.name, /County/.test(r.place || "") ? r.place.replace(/, [A-Z]{2}$/, "") : r.iso2 === "AU" && /,/.test(r.place || "") ? r.place.split(",")[0] : ""].filter(Boolean).join(" · ");
    if (sub) c.append(el("div", "dz-detail2", sub));
    if (r.snow_cm != null) { c.append(el("div", "dz-big", `${tx("newK")} ${Math.round(r.snow_cm)}cm`)); const s = tx("snowSay")[r.level]; if (s) c.append(el("div", "dz-say", s)); }
    c.append(line(tx("stK"), tx("st")[r.status] || r.status));
    if (r.size_ha) c.append(line(tx("sizeK"), `${r.size_ha >= 10 ? Math.round(r.size_ha).toLocaleString() : r.size_ha}ha (${tx("soccer").replace("{n}", Math.max(1, Math.round(r.size_ha / 0.714)).toLocaleString())})`));
    if (r.contained != null) c.append(line(tx("contK"), `${Math.round(r.contained)}%`));
    if (r.depth_cm != null) c.append(line(tx("depthK"), `${Math.round(r.depth_cm)}cm`));
    if (r.cause) c.append(line(tx("causeK"), r.cause));
    c.append(nearLine(line));
    if (Number.isFinite(ts)) c.append(line(tx("startK"), `${ago(ts)} · ${kst(ts)}`));
    if (Number.isFinite(tu)) c.append(line(tx("lastK"), `${ago(tu)} · ${kst(tu)}`));
    c.append(newsBox(related(r.kind === "fire" ? "fire" : "cold", r.lat, r.lng, [], "", null, true)), ...[link(r.url, tx("open"))].filter(Boolean), el("div", "dz-src", `${tx("src")}: ${CSRC[r.src] || r.src}`));
    return c;
  }
  // ⚠️ 지도가 준 점(f)은 {...f} 로 복사하면 geometry 가 빠짐(그래서 열원 아이콘이 눌러도 안 열렸음, 2026-12-18 고침)
  function cardOf(f) {
    const p = f.properties, c = el("div", "card dz-card"), lid = f.layer.id;
    const line = (k, v) => { const d = el("div", "dz-row"); d.append(el("span", "dz-k", k), el("span", null, v)); return d; };
    if (/^dz-(fire|flood|cold)$/.test(lid)) {
      if (p.off) return confCard(f, line);
      const it = newsRef.get(String(p.nid));
      if (it && typeof card === "function") { const box = card(it, true); box.prepend(el("div", "dz-src", `${{ fire: "🔥", flood: "🌊", cold: "❄️" }[p.kind] || ""} ${tx(p.kind)} · ${tx("newsBased")}`)); return box; }
      return el("div", "card dz-card", "—");
    }
    if (lid === "dz-alert-icon" || lid === "dz-alert-label") return cardOf({ geometry: f.geometry, properties: f.properties, layer: { id: "dz-alert" } });
    if (lid === "dz-quake-label") return cardOf({ geometry: f.geometry, properties: f.properties, layer: { id: "dz-quake" } });
    if (lid === "dz-tc-now" || lid === "dz-tc-mark" || lid === "dz-tc-label") { const r = tcRows.get(p.sid); return r ? cardOf({ geometry: f.geometry, properties: f.properties, layer: { id: "dz-alert" }, properties: r }) : el("div", "card dz-card", "—"); }
    if (lid === "dz-heat-icon") return cardOf({ geometry: f.geometry, properties: f.properties, layer: { id: "dz-heat" } });
    if (lid === "dz-quake") {
      const t = Date.parse(p.time);
      const w = quakeWhere(p.place), [lng, lat] = f.geometry.coordinates, dep = p.depth != null && p.depth !== "" ? +p.depth : null;
      c.append(el("div", "title", tx("quakeName").replace("{m}", (+p.mag).toFixed(1))), el("div", "dz-where", `📍 ${w.region}`));
      if (w.detail) c.append(el("div", "dz-detail2", w.detail));
      c.append(el("div", "meta", `🕒 ${ago(t)} · ${kst(t)}`));
      if (LANG === "ko" && globalThis.DZPLACE) c.append(el("div", "dz-say", DZPLACE.quakeMeans(+p.mag, dep)));
      c.append(nearLine(line));
      if (globalThis.DZPLACE) c.append(line(tx("seoul"), tx("about").replace("{n}", (Math.round(DZPLACE.km(37.5665, 126.978, lat, lng) / 10) * 10).toLocaleString())));
      if (dep != null) c.append(line(tx("depth"), `${Math.round(dep)} km`));
      const pager = line(tx("pager"), p.alert ? tx("pagerV")[p.alert] : tx("noPager"));
      if (p.alert) { const dot = el("i", "dz-dot"); dot.style.background = LEVEL[p.alert]; pager.lastChild.prepend(dot); }
      c.append(pager);
      if (p.tsunami === true || p.tsunami === "true") c.append(el("div", "dz-note", `🌊 ${tx("tsunami")}`));
      if (+p.mag >= 4.5) c.append(newsBox(related("quake", lat, lng, w.iso ? [w.iso] : [], "", { mag: +p.mag, t })));
      c.append(...[link(p.url, tx("open"))].filter(Boolean), el("div", "dz-src", `${tx("src")}: USGS`));
    } else if (lid === "dz-alert") {
      const t = Date.parse(p.time), lv = line(tx("levelK"), `${tx("levelV")[p.level] || p.level}`);
      const dot = el("i", "dz-dot"); dot.style.background = LEVEL[(p.level || "green").toLowerCase()] || LEVEL.green; lv.lastChild.prepend(dot);
      const title = el("div", "title"); setText(title, p.title || "");
      if (p.live) {                                     // 진행 중 표(dz_alerts)
        const tf = Date.parse(p.from_date), tu = Date.parse(p.to_date || p.updated);
        const [lng, lat] = f.geometry?.coordinates || [p.lng, p.lat], ko = LANG === "ko" && globalThis.DZPLACE, list = globalThis.DZPLACE ? DZPLACE.countries(p.country, LANG) : [p.country].filter(Boolean);
        c.append(el("div", "title", `${typeName(p.type)}${p.type === "TC" && p.name ? ` ${String(p.name).replace(/-\d+$/, "")}` : ""}`), el("div", "dz-where", `📍 ${alertWhere(p) || p.name || ""}`),
          el("div", "meta", `🚨 ${tx("ongoing")}${Number.isFinite(tf) ? ` · ${kst(tf)} ${tx("since")}` : ""}`), lv);
        if (p.severity && !/^Magnitude 0\b/.test(p.severity)) c.append(line(tx("sevK"), ko ? DZPLACE.severity(p.severity) : p.severity));
        if (p.population && (ko || !/^0 deaths/.test(p.population))) c.append(line(tx("popK"), ko ? DZPLACE.people(p.population) : p.population));
        if (p.type !== "DR") c.append(nearLine(line));                    // 가뭄은 넓은 지역이라 가까운 곳이 뜻이 없음
        if (list.length > 3) c.append(line(tx("allC"), list.join(", ")));
        if (Number.isFinite(tu)) c.append(line(tx("lastSeen"), `${ago(tu)} · ${kst(tu)}`));
        c.append(newsBox(related(KIND_OF[p.type], lat, lng, globalThis.DZPLACE ? DZPLACE.isos(p.country) : [], p.type === "TC" ? String(p.name || "").replace(/-\d+$/, "") : "")));
        if (p.type === "TC" && (p.has_track === 1 || p.has_track === "1")) {
          const lg = el("div", "dz-note"), inf = tcInfo.get(p.id);
          if (!on.has("typhoon")) lg.append(el("div", "dz-tc-hint", tx("tcHint")));
          if (inf?.peak) lg.append(el("div", "dz-tc-peak", `🔥 ${tx(inf.peak)}: ${tx("cat")[inf.cat]}`));
          else if (inf?.same) lg.append(el("div", "dz-tc-peak", `${tx("sameAll")}: ${tx("cat")[inf.cat]}`));
          if (inf?.wind) lg.append(el("div", "dz-tc-peak", `💨 ${tx("windMax").replace("{n}", inf.wind)}`));
          lg.append(`🌀 ${tx("track")}: ${tx("trackNote")}`);
          const keys = el("div", "dz-cats");
          for (const k of ["TD", "TS", "TY", "ST"]) { const i = el("span"), d = el("i", "dz-dot"); d.style.background = CAT_COLOR[k]; i.append(d, tx("cat")[k]); keys.append(i); }
          lg.append(keys);
          const wk = el("div", "dz-cats"); wk.append(el("span", null, `${tx("windK")}:`));
          tx("windLv").forEach((t, i) => { const sp = el("span"), d = el("i", "dz-dot dz-sq"); d.style.background = ["rgba(249,115,22,.25)", "rgba(249,115,22,.5)", "rgba(220,38,38,.7)"][i]; sp.append(d, t); wk.append(sp); });
          lg.append(wk);
          const ta = Date.parse(p.track_at);
          if (Number.isFinite(ta)) lg.append(el("div", null, `${tx("trackAt")} ${ago(ta)} · ${kst(ta)} (GDACS 방문 허용 시간에만 받아요 — 하루 한 번)`));
          c.append(lg);
        }
        c.append(el("div", "dz-note", tx("alertNote")), ...[link(p.url, tx("open"))].filter(Boolean), el("div", "dz-src", `${tx("src")}: Global Disaster Alert and Coordination System, GDACS`));
        return c;
      }
      c.append(el("div", "meta", `${tx("types")[p.type] || p.type} · ${tx("first")} ${ago(t)} · ${kst(t)}`), title, lv, el("div", "dz-note", tx("alertNote")),
        ...[link(p.url, tx("open"))].filter(Boolean), el("div", "dz-src", `${tx("src")}: Global Disaster Alert and Coordination System, GDACS`));
    } else {
      const t = Date.parse(p.acq), [lng, lat] = f.geometry.coordinates;
      const nominal = /~n$/.test(p.sat || ""), sat = { N20: "NOAA-20 (VIIRS)", N21: "NOAA-21 (VIIRS)" }[String(p.sat || "").replace(/~n$/, "")] || p.sat;
      c.append(el("div", "title", tx("heatTitle")), el("div", "meta", `${ago(t)} · ${kst(t)} · ${p.daynight === "N" ? tx("night") : tx("day")}`),
        nearLine(line), el("div", "dz-note", tx("heatNote")));
      if (nominal) c.append(el("div", "dz-note", `ℹ️ ${tx("lowConf")}`));
      if (p.frp) c.append(line(tx("frp"), `${Math.round(+p.frp)} MW`));
      c.append(line(tx("sat"), sat),
        link(`https://firms.modaps.eosdis.nasa.gov/map/#d:24hrs;@${(+lng).toFixed(3)},${(+lat).toFixed(3)},9.0z`, tx("firmsMap")),
        el("div", "dz-src", `${tx("src")}: NASA FIRMS`));
    }
    return c;
  }

  // ── 켜고 끄기 버튼 (지도 오른쪽 위, 확대 버튼 아래) ──
  function renderCtrl() {
    if (!ctrlBox) return;
    ctrlBox.replaceChildren(...KINDS.map(k => {
      const b = el("button", `dz-btn dz-${k}`);
      b.type = "button"; b.title = tx(`${k}T`); b.setAttribute("aria-label", tx(`${k}T`)); b.setAttribute("aria-pressed", String(on.has(k)));
      b.append(svgIc({ quake: IC.quake, alert: IC.siren, typhoon: IC.spiral, heat: IC.flame, fire: IC.flame, flood: IC.FL, cold: IC.cold }[k], "dz-ic"), el("span", null, tx(k)));
      if (k === "typhoon") b.append(el("small", "dz-n", data.typhoon ? String(tcRows.size) : ""));
      if (k === "fire" || k === "cold") b.append(el("small", "dz-n"));
      b.addEventListener("click", () => toggle(k));
      return b;
    }), Object.assign(el("div", "dz-key", tx("key")), { hidden: !on.has("fire") && !on.has("cold") }));
    for (const k of ["fire", "cold"]) offCount(k);
  }
  function offCount(k) {                                 // 버튼 옆 숫자 = 공식 확인된 곳(산불은 아직 타는 곳만)
    const n = ctrlBox?.querySelector(`.dz-${k} .dz-n`); if (n) n.textContent = data[k] && on.has(k) ? String(data[k].features.filter(f => f.properties.off && !f.properties.dim).length) : "";
  }
  function tcCount() {                                   // 버튼 옆 숫자 = 지금 진행 중인 태풍 수(0 이면 안내 글)
    const b = ctrlBox?.querySelector(".dz-typhoon"); if (!b) return;
    const n = b.querySelector(".dz-n"); if (n) n.textContent = String(tcRows.size);
    b.title = tcRows.size ? tx("typhoonT") : `${tx("typhoonT")} — ${tx("noTc")}`;
  }
  function toggle(k) {
    on.has(k) ? on.delete(k) : on.add(k);
    local.set("dzLayers", [...on]);
    ctrlBox?.querySelector(`.dz-${k}`)?.setAttribute("aria-pressed", String(on.has(k)));
    const key = ctrlBox?.querySelector(".dz-key"); if (key) key.hidden = !on.has("fire") && !on.has("cold");
    if (k === "fire" || k === "cold") offCount(k);
    if (!map) return;
    show(k, on.has(k));
    if (on.has(k)) refresh([k]);
    if (!on.size) { clearInterval(timer); timer = null; } else startTimer();
  }
  function startTimer() {
    if (timer) return;
    timer = setInterval(() => { if (document.visibilityState === "visible" && on.size) refresh(); }, 10 * 60e3);   // 켜져 있을 때만 10분마다
  }

  // ── 기존 함수 감싸기 ──
  const baseLayers = addNewsLayers;
  addNewsLayers = function () {
    baseLayers();
    try {
      addLayers();
      if (!ctrlBox) {
        map.addControl({ onAdd() { ctrlBox = el("div", "maplibregl-ctrl dz-ctrl"); renderCtrl(); return ctrlBox; }, onRemove() { ctrlBox?.remove(); } }, "top-right");
      }
      ready = true;
      if (on.size) { refresh(); startTimer(); }
    } catch (e) { console.warn("disaster-layer", e); }   // 문제가 생겨도 뉴스 지도는 그대로
  };
  // 뉴스가 새로 들어오거나 기간·필터가 바뀌면(render) 켜져 있는 산불·홍수·한파를 다시 계산(0.3초 모아서)
  let nt = 0;
  const baseRender = render;
  render = function (...a) {
    const r = baseRender.apply(this, a);
    clearTimeout(nt); nt = setTimeout(() => { const ks = NEWSK.filter(k => on.has(k)); if (ks.length) refresh(ks); }, 300);
    return r;
  };
  // 아래 범례: [재난]만 골랐을 때 그 아래 줄에 재난 종류별 건수(지금 화면 기준) — 누르면 그 종류의 지도 층 켜고 끄기
  const DETAIL = [["quake", "quake"], ["typhoon", "typhoon"], ["flood", "flood"], ["fire", "fire"], ["cold", "cold"], ["volcano", "alert"], ["drought", "alert"], ["heat", null]];
  function legendDetail() {
    const box = $("legend");
    if (!box || typeof LEGEND_CATS === "undefined" || !globalThis.DZKIND) return;
    box.querySelector(".dz-detail")?.remove();
    const onlyDz = !hiddenCats.has("disaster") && LEGEND_CATS.some(k => k !== "disaster" && hiddenCats.has(k));
    if (!onlyDz) return;
    const counts = {}; let other = 0;
    for (const it of filtered()) { if (catOf(it) !== "disaster") continue; const k = DZKIND.kindOf(it.title); k ? (counts[k] = (counts[k] || 0) + 1) : other++; }
    const row = el("div", "row dz-detail"), L = DZKIND.LABEL[LANG] || DZKIND.LABEL.ko;
    row.append(el("span", "dz-dk", tx("detail")));
    for (const [k, layer] of DETAIL) {
      if (!counts[k] && !layer) continue;
      const b = el("button", "dz-chip"); b.type = "button";
      if (layer) { b.setAttribute("aria-pressed", String(on.has(layer))); b.title = tx(`${layer}T`); b.addEventListener("click", () => { toggle(layer); legendDetail(); }); }
      else b.disabled = true;
      const ic = { quake: IC.quake, typhoon: IC.TC, flood: IC.FL, fire: IC.flame, cold: IC.cold, volcano: IC.VO, drought: IC.DR, heat: IC.DR }[k];
      b.append(svgIc(ic, "dz-ic"), L[k] || k, el("small", null, (counts[k] || 0).toLocaleString()));
      row.append(b);
    }
    const hb = el("button", "dz-chip"); hb.type = "button"; hb.setAttribute("aria-pressed", String(on.has("heat"))); hb.title = tx("heatT");
    hb.append(svgIc(IC.flame, "dz-ic"), tx("heatN"), el("small", null, data.heat ? data.heat.features.length.toLocaleString() : "·"));
    hb.addEventListener("click", () => { toggle("heat"); legendDetail(); });
    row.append(hb);
    if (other) { const o = el("span", "dz-chip dz-other"); o.append(tx("other"), el("small", null, other.toLocaleString())); row.append(o); }
    box.append(row);
  }
  if (typeof renderLegend === "function") {
    const baseLegend = renderLegend;
    renderLegend = function (...a) { const r = baseLegend.apply(this, a); try { legendDetail(); } catch (e) { console.warn("disaster-layer legend", e); } return r; };
  }
  // 재난 종류 규칙(dz-kinds.js)을 불러옴 — 다 받으면 켜진 층·범례를 다시
  if (!globalThis.DZKIND) {
    const sc = document.createElement("script");
    sc.src = "dz-kinds.js";
    sc.onload = () => { const ks = NEWSK.filter(k => on.has(k)); if (ks.length) refresh(ks); try { legendDetail(); } catch { /* 다음 render 때 */ } };
    document.head.append(sc);
  }
  const baseStatic = applyStatic;
  applyStatic = function () { baseStatic(); renderCtrl(); refresh(["quake", "alert", "typhoon"].filter(k => on.has(k))); };   // 언어 바꾸면 버튼 글자·경보 이름도
  $("range").addEventListener("change", () => { if (on.has("quake")) refresh(["quake"]); });          // 지진은 뉴스 기간을 따름
  document.addEventListener("visibilitychange", () => {                                                // 휴대폰을 다시 켰을 때
    if (document.visibilityState === "visible" && on.size && Date.now() - lastAt > 10 * 60e3) refresh();
  });
  // 이 파일을 받는 사이에 지도가 먼저 만들어졌으면(느린 휴대폰 등) 지금 붙임 — 원래 함수는 뉴스 출처가 있으면 바로 끝남
  if (map?.getSource?.("news")) addNewsLayers();

  const css = document.createElement("style");
  css.textContent = `
.dz-ctrl { display: grid; gap: 4px; background: rgba(17,24,39,.92); border: 1px solid var(--line); border-radius: 10px; padding: 5px; }
.dz-btn { display: flex; align-items: center; gap: 6px; background: transparent; border: 1px solid var(--line); border-radius: 999px;
  padding: 4px 10px; font-size: 12px; color: var(--text); white-space: nowrap; cursor: pointer; }
.dz-btn[aria-pressed="false"] { opacity: .45; }
.dz-btn[aria-pressed="true"] { border-color: var(--accent); }
.dz-ic { width: 15px; height: 15px; flex: none; fill: none; stroke: currentColor; stroke-width: 2.2; stroke-linecap: round; stroke-linejoin: round; }
.dz-quake .dz-ic { color: #e2e8f0; }
.dz-alert .dz-ic { color: #f97316; }
.dz-typhoon .dz-ic { color: #38bdf8; stroke-width: 2.4; }
.dz-btn[aria-pressed="true"].dz-typhoon .dz-ic { animation: dzSpin 3s linear infinite; }
@keyframes dzSpin { to { transform: rotate(-360deg); } }
.dz-btn .dz-n { font-size: 10.5px; color: var(--muted); margin-left: -2px; }
.dz-btn .dz-n:empty { display: none; }
.dz-key { max-width: 132px; padding: 1px 4px 2px; font-size: 10.5px; line-height: 1.4; color: var(--muted); } .dz-key[hidden] { display: none; }
.dz-big { font-size: 19px; font-weight: 800; color: #7dd3fc; } html[data-theme="light"] .dz-big { color: #0369a1; }
.dz-tc-hint { color: #7dd3fc; margin-bottom: 3px; }
.dz-tc-peak { color: var(--text); font-weight: 600; }
.dz-sq { border-radius: 2px; }
.dz-heat .dz-ic { color: #fb923c; fill: rgba(251,146,60,.35); }
.dz-fire .dz-ic { color: #ef4444; fill: rgba(239,68,68,.3); }
.dz-flood .dz-ic { color: #60a5fa; }
.dz-cold .dz-ic { color: #7dd3fc; }
.legend .dz-detail { flex-wrap: wrap; gap: 4px; border-top: 1px dashed var(--line); padding-top: 4px; margin-top: 2px; }
.legend .dz-detail .dz-dk { font-size: 11px; color: var(--muted); align-self: center; margin-right: 2px; }
.legend .dz-detail .dz-chip { display: inline-flex; align-items: center; gap: 4px; }
.legend .dz-detail .dz-chip .dz-ic { width: 13px; height: 13px; color: currentColor; fill: none; }
.legend .dz-detail .dz-chip[aria-pressed="false"] { opacity: .55; }
.legend .dz-detail .dz-chip:disabled, .legend .dz-detail .dz-other { opacity: .6; cursor: default; }
.dz-btn[aria-pressed="true"].dz-alert .dz-ic { animation: dzSiren 1.6s ease-in-out infinite; }
@keyframes dzSiren { 0%, 100% { color: #f97316; } 50% { color: #ef4444; filter: drop-shadow(0 0 3px #ef4444); } }
@media (prefers-reduced-motion: reduce) { .dz-btn .dz-ic { animation: none !important; } }
.dz-card { gap: 4px; }
.dz-row { display: flex; gap: 8px; font-size: 12.5px; align-items: center; }
.dz-k { color: var(--muted); min-width: 64px; }
.dz-cats { display: flex; flex-wrap: wrap; gap: 4px 10px; margin-top: 3px; } .dz-cats span { white-space: nowrap; }
.dz-where { font-size: 15px; font-weight: 700; color: var(--text); }
.dz-detail2 { font-size: 12.5px; color: var(--muted); margin-top: -2px; }
.dz-say { font-size: 13px; line-height: 1.5; padding: 6px 9px; border-radius: 8px; background: color-mix(in srgb, var(--accent) 14%, transparent); }
.dz-news { display: grid; gap: 4px; border-top: 1px solid var(--line); padding-top: 6px; margin-top: 2px; font-size: 12.5px; }
.dz-newsb { text-align: left; background: none; border: 0; padding: 2px 0; font: inherit; color: var(--text); cursor: pointer; line-height: 1.45; } .dz-newsb:hover span { text-decoration: underline; } .dz-newsb small { color: var(--muted); }
.dz-more { width: 100%; padding: 8px 10px; border: 1px solid var(--line); border-radius: 8px; background: transparent; color: var(--text); font-size: 12.5px; cursor: pointer; } .dz-more:hover { border-color: var(--accent); }
.dz-nav { display: flex; align-items: center; justify-content: space-between; font-size: 12px; color: var(--muted); padding-right: 18px; } .dz-nav button { width: 32px; height: 28px; border: 1px solid var(--line); border-radius: 7px; background: transparent; color: var(--text); font-size: 16px; cursor: pointer; }
.dz-tip { position: absolute; z-index: 5; pointer-events: none; max-width: 280px; padding: 5px 9px; border-radius: 7px; background: rgba(11,15,23,.94); border: 1px solid #334155; color: #f1f5f9; font-size: 12.5px; font-weight: 600; } .dz-tip[hidden] { display: none; }
.dz-card { overflow-y: auto; }
.maplibregl-popup.dz-pop { z-index: 6; }
.dz-dot { display: inline-block; width: 9px; height: 9px; border-radius: 50%; margin-right: 6px; vertical-align: -1px; }
.dz-note { font-size: 12px; color: var(--muted); line-height: 1.45; }
.dz-link { font-size: 12.5px; color: var(--accent); }
.dz-src { font-size: 11px; color: var(--muted); }
@media (max-width: 767px) { .dz-btn { padding: 6px 10px; } .dz-btn.dz-heat { max-width: 112px; white-space: normal; text-align: left; line-height: 1.25; border-radius: 12px; word-break: keep-all; } .dz-key { max-width: 108px; } }`;
  document.head.append(css);
})();
