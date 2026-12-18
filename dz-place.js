// 재난 지역·내용을 쉬운 한국어로 (2026-12-18 사용자 "지진·경보 내용을 알 수 없고 지역도 모르겠다 — 아이콘을 누르면 정보가 나오게"). 화면(disaster-layer.js 가 불러옴)·Node 시험 둘 다.
// USGS 장소 글("45 km SSW of Hachinohe, Japan") → { region: "일본", detail: "Hachinohe에서 남남서쪽 45km" }, GDACS 세기·영향 글 → 한국어.
// 나라 이름은 country-data.js(COUNTRY_DATA), 거기 없는 미국 주·섬·바다 이름은 아래 표. 모르는 이름은 영어 그대로 둠(지어내지 않음).
// ⚠️ 정규식에 (?<= (?<! 쓰지 말 것(옛 아이폰에서 파일 전체 멈춤).
(function (g) {
  const KO = {
    // 미국 주
    Alabama: "미국 앨라배마주", Alaska: "미국 알래스카주", Arizona: "미국 애리조나주", Arkansas: "미국 아칸소주", California: "미국 캘리포니아주", CA: "미국 캘리포니아주", Colorado: "미국 콜로라도주", Connecticut: "미국 코네티컷주", Delaware: "미국 델라웨어주",
    Florida: "미국 플로리다주", Hawaii: "미국 하와이주", Idaho: "미국 아이다호주", Illinois: "미국 일리노이주", Indiana: "미국 인디애나주", Iowa: "미국 아이오와주", Kansas: "미국 캔자스주", Kentucky: "미국 켄터키주", Louisiana: "미국 루이지애나주",
    Maine: "미국 메인주", Maryland: "미국 메릴랜드주", Massachusetts: "미국 매사추세츠주", Michigan: "미국 미시간주", Minnesota: "미국 미네소타주", Mississippi: "미국 미시시피주", Missouri: "미국 미주리주", Montana: "미국 몬태나주", Nebraska: "미국 네브래스카주",
    Nevada: "미국 네바다주", NV: "미국 네바다주", "New Hampshire": "미국 뉴햄프셔주", "New Jersey": "미국 뉴저지주", "New Mexico": "미국 뉴멕시코주", "New York": "미국 뉴욕주", "North Carolina": "미국 노스캐롤라이나주", "North Dakota": "미국 노스다코타주",
    Ohio: "미국 오하이오주", Oklahoma: "미국 오클라호마주", Oregon: "미국 오리건주", Pennsylvania: "미국 펜실베이니아주", "South Carolina": "미국 사우스캐롤라이나주", "South Dakota": "미국 사우스다코타주", Tennessee: "미국 테네시주", Texas: "미국 텍사스주",
    Utah: "미국 유타주", Vermont: "미국 버몬트주", Virginia: "미국 버지니아주", Washington: "미국 워싱턴주", "West Virginia": "미국 웨스트버지니아주", Wisconsin: "미국 위스콘신주", Wyoming: "미국 와이오밍주",
    // 나라·섬 가운데 나라 이름표에 없는 것
    MX: "멕시코", "Puerto Rico": "푸에르토리코(미국령)", "U.S. Virgin Islands": "미국령 버진아일랜드", "British Virgin Islands": "영국령 버진아일랜드", Guam: "괌(미국령)", "Northern Mariana Islands": "북마리아나 제도(미국령)", "American Samoa": "미국령 사모아",
    "New Caledonia": "누벨칼레도니(프랑스령)", "French Guiana": "프랑스령 기아나", "Cook Islands": "쿡 제도", "Wallis and Futuna": "왈리스 푸투나(프랑스령)", Aruba: "아루바", Curacao: "퀴라소", Niue: "니우에", Reunion: "레위니옹(프랑스령)", "Saint Helena": "세인트헬레나(영국령)",
    Guadeloupe: "과들루프(프랑스령)", Martinique: "마르티니크(프랑스령)", Greenland: "그린란드", Svalbard: "스발바르", "Svalbard and Jan Mayen": "스발바르 얀마옌", Antarctica: "남극", "Saint Eustatius and Saba": "카리브 네덜란드령 섬", "Falkland Islands": "포클랜드 제도",
    "Timor Leste": "동티모르", "Timor-Leste": "동티모르", "Democratic Republic of Congo": "콩고민주공화국", "Republic of Congo": "콩고공화국", "Bosnia & Herzegovina": "보스니아 헤르체고비나", "The Republic of North Macedonia": "북마케도니아", "Türkiye": "튀르키예", Turkey: "튀르키예",
    "Antigua and Barbuda": "앤티가 바부다", "Democratic Republic of the Congo": "콩고민주공화국", "Republic of the Congo": "콩고공화국",
    // 섬·바다·해령
    "Aleutian Islands": "알류샨 열도", "Rat Islands": "랫 제도", "Fox Islands": "폭스 제도", "Andreanof Islands": "안드레아노프 제도", "Kodiak Island": "코디액섬", "Kuril Islands": "쿠릴 열도", "Volcano Islands": "이오 열도(화산 열도)", "Izu Islands": "이즈 제도",
    "Bonin Islands": "오가사와라 제도", "Ryukyu Islands": "류큐 열도(오키나와)", Honshu: "혼슈", Hokkaido: "홋카이도", Kyushu: "규슈", Shikoku: "시코쿠", "Fiji Islands": "피지", "Loyalty Islands": "로열티 제도", "Kermadec Islands": "케르마덱 제도",
    "Mariana Islands": "마리아나 제도", "Solomon Islands": "솔로몬 제도", "Santa Cruz Islands": "산타크루즈 제도", "D'Entrecasteaux Islands": "당트르카스토 제도", "South Sandwich Islands": "사우스샌드위치 제도", "South Georgia Island": "사우스조지아섬",
    "Macquarie Island": "매쿼리섬", "Easter Island": "이스터섬", "Prince Edward Islands": "프린스에드워드 제도", "Balleny Islands": "발레니 제도", "Galapagos Islands": "갈라파고스 제도", "Revilla Gigedo Islands": "레비야히헤도 제도", "Nicobar Islands": "니코바르 제도",
    "Andaman Islands": "안다만 제도", "Chagos Archipelago": "차고스 제도", "Bouvet Island": "부베섬", "Owen Fracture Zone": "오언 단열대(아라비아해)", "Banda Sea": "반다해", "Molucca Sea": "몰루카해", "Celebes Sea": "술라웨시해", "Flores Sea": "플로레스해",
    "Java Sea": "자바해", "Bali Sea": "발리해", "Savu Sea": "사부해", "Philippine Islands": "필리핀", "Philippine Sea": "필리핀해", "Scotia Sea": "스코티아해", "Coral Sea": "산호해", "Bismarck Sea": "비스마르크해", "Sea of Okhotsk": "오호츠크해", "Bering Sea": "베링해",
    "Sea of Japan": "동해", "Yellow Sea": "서해", "East China Sea": "동중국해", "South China Sea": "남중국해", "Arabian Sea": "아라비아해", "Red Sea": "홍해", "Gulf of Aden": "아덴만", "Gulf of Alaska": "알래스카만", "Gulf of California": "캘리포니아만", "Gulf of Mexico": "멕시코만",
    "Caribbean Sea": "카리브해", "Mediterranean Sea": "지중해", "Aegean Sea": "에게해", "Norwegian Sea": "노르웨이해", "Greenland Sea": "그린란드해", "Drake Passage": "드레이크 해협", "Mona Passage": "모나 해협", "Antarctic Peninsula": "남극 반도", Africa: "아프리카", Australia: "호주",
    "Mid-Atlantic Ridge": "대서양 중앙 해령(바다 한가운데)", "Mid-Indian Ridge": "인도양 중앙 해령(바다 한가운데)", "Indian Ridge": "인도양 해령(바다 한가운데)", "Indian-Antarctic Ridge": "인도양·남극 사이 해령(바다 한가운데)", "Pacific-Antarctic Ridge": "태평양·남극 사이 해령(바다 한가운데)",
    "East Pacific Rise": "동태평양 해령(바다 한가운데)", "West Chile Rise": "칠레 서쪽 해령(바다 한가운데)", "Carlsberg Ridge": "칼스버그 해령(인도양 한가운데)", "Reykjanes Ridge": "레이캬네스 해령(아이슬란드 남쪽 바다)", "Galapagos Triple Junction": "갈라파고스 서쪽 바다",
    "Indian Ocean": "인도양", "Pacific Ocean": "태평양", "Atlantic Ocean": "대서양", "South Pacific Ocean": "남태평양", "North Pacific Ocean": "북태평양", "Southern Ocean": "남극해", "Arctic Ocean": "북극해", "Mauritius - Reunion": "모리셔스·레위니옹",
  };
  const DIR = { N: "북", NNE: "북북동", NE: "북동", ENE: "동북동", E: "동", ESE: "동남동", SE: "남동", SSE: "남남동", S: "남", SSW: "남남서", SW: "남서", WSW: "서남서", W: "서", WNW: "서북서", NW: "북서", NNW: "북북서" };
  const SIDE = { north: "북", south: "남", east: "동", west: "서", northeast: "북동", northwest: "북서", southeast: "남동", southwest: "남서" };
  const PART = { northern: "북부", southern: "남부", eastern: "동부", western: "서부", central: "중부", southeast: "남동부", southwest: "남서부", northeast: "북동부", northwest: "북서부", southwestern: "남서부", southeastern: "남동부", northwestern: "북서부", northeastern: "북동부" };
  const low = s => String(s || "").trim().toLowerCase();
  let byName = null, from = null;
  function table() {                                        // 나라 이름(영어·별칭) → { i, ko, ja }
    if (byName && from === g.COUNTRY_DATA) return byName;
    from = g.COUNTRY_DATA; byName = new Map();
    for (const c of from || []) for (const n of [c.en, ...(c.a || [])]) if (!byName.has(low(n))) byName.set(low(n), c);
    return byName;
  }
  const KOLOW = new Map(Object.entries(KO).map(([k, v]) => [low(k).replace(/^the /, ""), v]));
  const iso = name => table().get(low(name))?.i || { "türkiye": "TR", mx: "MX", "timor leste": "TL", "democratic republic of congo": "CD", "republic of congo": "CG" }[low(name)] || (/^미국 /.test(KOLOW.get(low(name)) || "") ? "US" : null);
  // 이름 하나 → 그 언어(모르면 영어 그대로)
  function one(name, lang) {
    const n = String(name || "").trim().replace(/^the /i, "");
    if (lang === "en" || !n) return n;
    const c = table().get(low(n));
    if (lang === "ja") return c?.ja || n;
    return KOLOW.get(low(n)) || c?.ko || n;
  }
  const known = (name, lang) => one(name, lang) !== String(name || "").trim().replace(/^the /i, "");
  // 지역 글 하나("south of the Fiji Islands", "Japan region", "northern Mid-Atlantic Ridge", "Off the coast of Aisen")
  function area(s, lang) {
    const t = String(s || "").trim();
    if (lang !== "ko" || !t || known(t, lang)) return one(t, lang);
    let m = /^(.+?) region$/i.exec(t); if (m) return `${area(m[1], lang)} 부근`;
    m = /^(north|south|east|west|northeast|northwest|southeast|southwest) of (?:the )?(.+)$/i.exec(t); if (m) return `${area(m[2], lang)} ${SIDE[low(m[1])]}쪽 바다`;
    m = /^(?:off|near) the (?:(north|south|east|west|northeast|northwest|southeast|southwest)(?:ern)? )?coast of (?:the )?(.+)$/i.exec(t); if (m) return `${area(m[2], lang)} ${m[1] ? `${SIDE[low(m[1])]}쪽 ` : ""}앞바다`;
    m = /^(\w+) (.+)$/.exec(t); if (m && PART[low(m[1])] && known(m[2], lang)) return `${one(m[2], lang)} ${PART[low(m[1])]}`;
    return t;
  }
  // USGS 장소 글 → 지역·자세한 자리·나라 코드
  function quakePlace(place, lang = "ko") {
    const s = String(place || "").trim().replace(/\s+/g, " "), parts = s.split(/, /), lastRaw = parts.at(-1), key = /^(.+?) region$/i.exec(lastRaw)?.[1] || lastRaw;
    if (!s) return { region: "", detail: "", iso: null };
    const m = /^(\d+) km ([NSEW]{1,3}) of (.+)$/.exec(parts[0]), code = iso(key);
    if (lang !== "ko") return { region: lang === "ja" ? one(lastRaw, lang) : lastRaw, detail: parts.length > 1 ? parts.slice(0, -1).join(", ") : "", iso: code };
    if (m && parts.length > 1) return { region: area(lastRaw, lang), detail: +m[1] ? `${one(m[3], lang)}에서 ${DIR[m[2]] || m[2]}쪽으로 ${m[1]}km` : `${one(m[3], lang)} 바로 근처`, iso: code };
    if (m) return { region: one(m[3], lang), detail: `${DIR[m[2]] || m[2]}쪽으로 ${m[1]}km`, iso: code };
    return { region: area(lastRaw, lang), detail: parts.slice(0, -1).reverse().map(p => area(p, lang)).join(" "), iso: code };
  }
  // 나라 여럿("Bolivia, Brazil, , Peru") → ["볼리비아","브라질","페루"]
  const countries = (s, lang = "ko") => String(s || "").split(",").map(x => x.trim()).filter(Boolean).map(x => one(x, lang));
  const isos = s => String(s || "").split(",").map(iso).filter(Boolean);
  const short = (list, lang = "ko", n = 2) => (list.length <= n + 1 ? list.join("·") : lang === "ko" ? `${list.slice(0, n).join("·")} 등 ${list.length}개 나라` : lang === "ja" ? `${list.slice(0, n).join("・")}など${list.length}か国` : `${list.slice(0, n).join(", ")} +${list.length - n}`);
  // 나라가 없는 태풍(바다 한가운데) → 큰 바다 이름
  function sea(lat, lng, lang = "ko") {
    const b = lng > 20 && lng < (lat < 0 ? 135 : 100) ? 0 : lng >= -70 && lng <= 20 || (lat > 10 && lng > -98 && lng < -70) ? 1 : 2, so = lat < 0 ? 1 : 0;
    return { ko: [["북인도양", "남인도양"], ["북대서양", "남대서양"], ["북태평양", "남태평양"]], en: [["North Indian Ocean", "South Indian Ocean"], ["North Atlantic", "South Atlantic"], ["North Pacific", "South Pacific"]], ja: [["北インド洋", "南インド洋"], ["北大西洋", "南大西洋"], ["北太平洋", "南太平洋"]] }[lang]?.[b][so] || "";
  }
  const num = v => Number(v).toLocaleString("en-US");
  // GDACS 세기 글 → 한국어(모르는 모양이면 그대로)
  function severity(s) {
    const t = String(s || "").trim();
    let m = /^(Minor|Medium|Severe|Major|High|Extreme)? ?impact for agricultural drought in ([\d.]+) km2/i.exec(t);
    if (m) { const k = Math.round(+m[2]), x = Math.round(k / 605); return `농사 피해 ${{ minor: "작음", medium: "중간", severe: "심함", major: "심함", high: "심함", extreme: "매우 심함" }[low(m[1])] || "있음"} · 넓이 ${num(k)}km²${x >= 2 ? `(서울의 약 ${num(x)}배)` : ""}`; }
    m = /^(.*?)\(maximum wind speed of (\d+) km\/h\)/i.exec(t);
    if (m) {
      const n = m[1], c = /categor\w*\s*(\d)/i.exec(n);
      const what = /post-tropical|extratropical/i.test(n) ? "열대 성질을 잃고 바뀐 저기압" : /depression/i.test(n) ? "열대저압부(태풍보다 약함)" : c ? `${+c[1] >= 3 ? "매우 강한 태풍" : "태풍"}(${c[1]}등급)` : /storm/i.test(n) ? "열대폭풍(약한 태풍)" : /typhoon|hurricane|cyclone/i.test(n) ? "태풍" : n.trim();
      return `${what} · 가장 센 바람 시속 ${m[2]}km`;
    }
    m = /magnitude ([\d.]+)M?, ?depth: ?([\d.]+) ?km/i.exec(t); if (m) return `규모 ${m[1]} · 깊이 ${Math.round(+m[2])}km`;
    m = /forest fire in ([\d.]+) ha/i.exec(t) || /^([\d.]+) ha\b/i.exec(t); if (m) return `탄 넓이 ${num(Math.round(+m[1]))}ha(축구장 약 ${num(Math.round(+m[1] / 0.714))}개)`;
    return t;
  }
  function people(s) {
    const t = String(s || "").trim();
    let m = /^(\d+) deaths?(?: and (\d+) displaced)?/i.exec(t); if (m) return `사망 ${num(m[1])}명${m[2] ? ` · 집을 떠난 사람 ${num(m[2])}명` : ""}`;
    m = /Category 1 \(120 km\/h\) wind speeds or higher is ([\d.]+)( million| thousand)?/i.exec(t);
    if (m) { const n = +m[1] * (/million/.test(m[2] || "") ? 1e6 : /thousand/.test(m[2] || "") ? 1e3 : 1); return n ? `시속 120km 넘는 바람을 맞을 수 있는 사람 약 ${num(n)}명` : "시속 120km 넘는 바람이 사람 사는 곳에 닿지 않을 것으로 예상"; }
    m = /^(?:Population affected .*?)?([\d.]+) (?:people )?in (?:MMI|the affected area)/i.exec(t) || /^([\d.]+) people affected/i.exec(t); if (m) return `영향받는 사람 약 ${num(Math.round(+m[1]))}명`;
    return t;
  }
  // 지진이 어느 정도인지 쉬운 말로(일반적인 설명 — 실제 피해는 지역·깊이에 따라 다름)
  function quakeMeans(mag, depth) {
    const a = mag < 3 ? "가까이 있어도 거의 못 느끼는 작은 지진이에요." : mag < 4 ? "가까운 곳에선 흔들림을 느낄 수 있지만 피해는 드문 크기예요." : mag < 5 ? "가까운 곳에선 창문·그릇이 흔들릴 정도예요. 피해는 대개 작아요." : mag < 6 ? "가까운 곳의 약한 건물은 금이 가거나 부서질 수 있는 크기예요." : mag < 7 ? "사람 사는 곳 가까이면 큰 피해가 날 수 있는 강한 지진이에요." : "넓은 지역에 심한 피해가 날 수 있는 아주 강한 지진이에요.";
    if (mag >= 4 && mag < 7.5 && depth >= 300) return `땅속 ${Math.round(depth)}km 로 아주 깊은 곳에서 나서, 크기에 비해 땅 위 흔들림과 피해는 작은 편이에요.`;
    return a + (mag >= 4 && depth >= 70 ? ` 땅속 ${Math.round(depth)}km 로 깊은 편이라 땅 위 흔들림은 약해져요.` : "");
  }
  const rad = Math.PI / 180;
  const km = (a, b, c, d) => 12742 * Math.asin(Math.sqrt(Math.sin((c - a) * rad / 2) ** 2 + Math.cos(a * rad) * Math.cos(c * rad) * Math.sin((d - b) * rad / 2) ** 2));
  function dirKo(a, b, c, d) {                              // (a,b)에서 본 (c,d) 방향
    const y = Math.sin((d - b) * rad) * Math.cos(c * rad), x = Math.cos(a * rad) * Math.sin(c * rad) - Math.sin(a * rad) * Math.cos(c * rad) * Math.cos((d - b) * rad);
    return ["북", "북동", "동", "남동", "남", "남서", "서", "북서"][Math.round(((Math.atan2(y, x) / rad + 360) % 360) / 45) % 8];
  }
  g.DZPLACE = { quakePlace, countries, isos, iso, short, sea, severity, people, quakeMeans, km, dirKo, one };
})(typeof globalThis !== "undefined" ? globalThis : this);
