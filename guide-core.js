// 🧭 쿼카 길 안내 목록 (2026-12-18 사용자 요청 "정보의 위치를 물으면 쿼카가 안내") — 화면 이름·위치·찾는 말·여는 법이 모두 여기 한 곳.
// 서버 supabase/functions/site-ai/guide-core.js 와 글자까지 같은 복사본(site-ai/test.mjs 가 검사): 여기를 고치면 cp → test.mjs → site-ai 다시 배포.
// 화면에 메뉴를 더하거나 이름을 바꾸면 이 목록도 고칠 것 — 쿼카는 여기 있는 곳만 안내함(없는 메뉴를 지어내지 않게).
//   id 열쇠(n- 뉴스 지도 / r- 부동산) · name 단추 이름 · where 어디 있는지 · say 찾는 말 · owner 운영자만 · go 여는 법(guide.js 가 읽음)
//   go: tab 옆 칸 탭 / grp 시세 묶음 / dz 지도 재난 단추 / press 눌러서 여는 단추 / front 부동산 요약 창 탭 / color 지도 색칠 / rank 순위 / finder 내 집 찾기 작은 탭
//       head [어느 칸, 제목 글] 그 제목으로 이동 / sel 반짝일 곳 / focus 글 쓰는 칸
(() => {
  const N = "뉴스 지도", R = "부동산 페이지";
  const PLACES = [
    // ── 뉴스 지도: 뉴스·찾기 ──
    { id: "n-news", name: "뉴스 목록", where: `${N} 오른쪽 [뉴스] 탭`, say: "최신 기사, 속보 목록", go: { tab: "news", sel: "#tabNews" } },
    { id: "n-search", name: "뉴스·나라 검색", where: `${N} 맨 위 검색 칸(나라 이름을 쓰면 지도가 그 나라로 가요)`, say: "기사 찾기, 나라 찾기, 베트남 뉴스", go: { tab: "news", focus: "#q" } },
    { id: "n-watch", name: "관심 소식", where: `${N} [뉴스] 탭 목록 위 ★ 관심 줄`, say: "관심 키워드, 관심 주제 등록, 알림", go: { tab: "news", sel: ".watchrow" } },
    { id: "n-sort", name: "정렬·분야·지역 고르기", where: `${N} [뉴스] 탭 목록 위 [정렬][분야][지역] 단추`, say: "많이 보도된 순, 정치만 보기, 지역별 기사", go: { tab: "news", sel: ".sorttools" } },
    { id: "n-regions", name: "지역 탭", where: `${N} 페이지의 지도 위쪽 줄(전 세계·한반도·동북아·유럽 등)`, say: "한반도만, 대륙별, 지도 지역 바꾸기", go: { sel: "#regions" } },
    { id: "n-legend", name: "지도 분야 단추", where: `${N} 페이지의 지도 왼쪽 아래(정치·경제·외교·분쟁·재난)`, say: "지도 아이콘 뜻, 범례, 분야별 색", go: { sel: "#legend" } },
    { id: "n-range", name: "기간 고르기", where: `${N} 위쪽 줄의 [1시간·6시간·24시간·3일] 칸`, say: "최근 몇 시간 기사, 기간 바꾸기", go: { sel: "#range" } },
    { id: "n-top5", name: "오늘의 주요뉴스 TOP5", where: `${N} 검색 칸 옆 [오늘의 주요뉴스 TOP5](안에 일반뉴스·시세반영 뉴스 두 탭)`, say: "가장 큰 뉴스, 시세에 영향 줄 뉴스", go: { press: "#rfTop5Btn", sel: "#rfTop5" } },
    { id: "n-brief", name: "한 장 요약", where: `${N} 위쪽 [☀ 요약]`, say: "오늘 요약, 아침 정리, 오늘 일정", go: { press: "#briefBtn", sel: "#brief" } },
    // ── 뉴스 지도: 재난 ──
    { id: "n-quake", name: "지진 지도", where: `${N} 페이지의 지도 오른쪽 위 [지진] 단추`, say: "지진 난 곳, 규모", go: { dz: "quake" } },
    { id: "n-alert", name: "재난 경보 지도", where: `${N} 페이지의 지도 오른쪽 위 [경보] 단추`, say: "화산, 가뭄, 홍수 경보, 진행 중인 재난", go: { dz: "alert" } },
    { id: "n-typhoon", name: "태풍 진로", where: `${N} 페이지의 지도 오른쪽 위 [태풍] 단추`, say: "태풍 경로, 태풍 위치, 바람 세기", go: { dz: "typhoon" } },
    { id: "n-fire", name: "산불 지도", where: `${N} 페이지의 지도 오른쪽 위 [산불] 단추(큰 아이콘 = 공식 확인, 작은 아이콘 = 뉴스)`, say: "진짜 산불 난 곳, 화재", go: { dz: "fire" } },
    { id: "n-snow", name: "폭설·한파 지도", where: `${N} 페이지의 지도 오른쪽 위 [폭설·한파] 단추`, say: "눈 온 곳, 대설특보, 추위", go: { dz: "cold" } },
    { id: "n-flood", name: "홍수 지도", where: `${N} 페이지의 지도 오른쪽 위 [홍수] 단추`, say: "침수, 폭우", go: { dz: "flood" } },
    { id: "n-heat", name: "위성 감지(미확인)", where: `${N} 페이지의 지도 오른쪽 위 [위성 감지(미확인)] 단추`, say: "열원, 인공위성이 본 뜨거운 곳", go: { dz: "heat" } },
    // ── 뉴스 지도: 시세 탭 ──
    { id: "n-stocks", name: "뉴스에 많이 나온 종목", where: `${N} [시세] 탭 맨 위`, say: "주식, 종목 가격, 삼성전자 주가", go: { tab: "market", hid: "stocks", sel: "#market .stk-mkt > h3" } },
    { id: "n-etf", name: "뉴스 주제별 ETF", where: `${N} [시세] 탭 '뉴스 주제별 ETF' 칸`, say: "ETF 가격, 테마, 반도체 ETF", go: { tab: "market", hid: "etf", sel: "#market .etf-mkt > h3" } },
    { id: "n-dart", name: "중요 공시", where: `${N} [시세] 탭 '중요 공시' 칸(공시를 누르면 회사 정보·기업 개요·공시 뒤 주가)`, say: "전자공시, DART, 유상증자, 자사주, 수주, 회사 정보, 공시 뒤 주가", go: { tab: "market", hid: "dart", sel: "#market .dk-mkt > h3" } },
    { id: "n-fx", name: "환율", where: `${N} [시세] 탭 '환율' 칸`, say: "달러, 엔화, 유로, 위안", go: { tab: "market", grp: "fx" } },
    { id: "n-kr", name: "한국 증시·증시 자금", where: `${N} [시세] 탭 '한국 증시 · 증시 자금' 칸`, say: "코스피, 코스닥, 예탁금, 신용", go: { tab: "market", grp: "kr" } },
    { id: "n-trade", name: "수출입 10일 속보", where: `${N} [시세] 탭 '수출입 10일 속보' 칸`, say: "수출, 수입, 반도체 수출, 관세청", go: { tab: "market", grp: "trade" } },
    { id: "n-rate", name: "금리", where: `${N} [시세] 탭 '금리 · 미 재무부 현금' 칸`, say: "국채 금리, 미국 10년물, 국고채, 실질금리", go: { tab: "market", grp: "rate" } },
    { id: "n-energy", name: "유가·에너지", where: `${N} [시세] 탭 '에너지 · 미국 재고' 칸`, say: "WTI, 브렌트유, 천연가스, 원유 재고", go: { tab: "market", grp: "energy" } },
    { id: "n-position", name: "선물 포지션", where: `${N} [시세] 탭 '선물 포지션' 칸`, say: "투기세력, COT, 순매수", go: { tab: "market", grp: "position" } },
    { id: "n-gold", name: "금 시세", where: `${N} [시세] 탭 '금' 칸`, say: "금값, KRX 금, 금 한 돈", go: { tab: "market", grp: "gold" } },
    { id: "n-bank", name: "금·은 살 때·팔 때", where: `${N} [시세] 탭 '살 때 · 팔 때 (우리은행)' 칸`, say: "골드바, 실버바, 은 시세, 금 팔 때 가격", owner: true, go: { tab: "market", grp: "bank" } },
    { id: "n-coin", name: "코인", where: `${N} [시세] 탭 '코인' 칸`, say: "비트코인, 이더리움, 테더", go: { tab: "market", grp: "crypto" } },
    { id: "n-calc", name: "계산값", where: `${N} [시세] 탭 맨 아래 '계산값' 칸`, say: "한미 금리차, 김치 프리미엄, 테더 프리미엄, 장단기 금리차", go: { tab: "market", grp: "derived" } },
    { id: "n-filter", name: "필터", where: `${N} 옆 칸 탭 줄 오른쪽 끝 [필터]`, say: "안 보이게 숨기기, 사라진 시세 칸 다시 켜기", go: { press: "#filterBtn", sel: "#filterPanel" } },
    // ── 뉴스 지도: AI·비교 ──
    { id: "n-forecast", name: "AI 예측", where: `${N} 위쪽 [🔮 예측]`, say: "내일 코스피 예측, 시세 전망", go: { press: "#aiFcBtn", sel: "#aiFc" } },
    { id: "n-score", name: "AI 예측 성적표", where: `${N} 위쪽 [🎯 성적]`, say: "적중률, 맞힌 비율", go: { press: "#aiScoreBtn", sel: "#aiScore" } },
    { id: "n-verdict", name: "AI 예측 결과", where: `${N} [AI 판단 결과] 탭 안의 [AI 예측 결과]`, say: "예측이 맞았는지 하나씩 확인, 왜 틀렸는지, AI 판단 결과", go: { tab: "reflect", vd: "result", sel: "#aiVerdict" } },
    { id: "n-future", name: "향후 예측 상품 목록", where: `${N} [AI 판단 결과] 탭 안의 [향후 예측] → [📋 상품 목록]`, say: "국내 상장 ETF 60여 개·코스피·코스닥·환율·금리·원자재가 오르고 내릴지 한눈에, 이름으로 찾기, 앞으로의 방향·확률, 예측 모델 설명", go: { tab: "reflect", vd: "future", fu: "list", sel: "#aiFuture" } },
    { id: "n-futtime", name: "기간별 예측 목록", where: `${N} [AI 판단 결과] 탭 안의 [향후 예측] → [⏱ 기간별 목록]`, say: "3일 뒤·1주일 뒤·한 달 뒤 예측, 기간 고르기, AI 분석 근거", go: { tab: "reflect", vd: "future", fu: "time", sel: "#aiFuture .fl-times" } },
    { id: "n-futchart", name: "예측 그래프", where: `${N} [AI 판단 결과] 탭 안의 [향후 예측] → [📈 그래프]`, say: "움직일 범위 그래프, 다가오는 일정(FOMC·금리 결정), 상품담기에서 받은 예측", go: { tab: "reflect", vd: "future", fu: "chart", sel: "#aiFuture" } },
    { id: "n-compare", name: "상품 비교", where: `${N} [비교] 탭`, say: "코스피와 금 비교, 수익률 비교 그래프, AI 해석", go: { tab: "compare", sel: "#tabCompare" } },
    { id: "n-cart", name: "상품담기 및 비교", where: `${N} [상품담기 및 비교] 탭`, say: "장바구니, 종목 담기, 담은 상품 AI 분석", go: { tab: "cart", sel: "#tabCart" } },
    { id: "n-theme", name: "밝은 화면·어두운 화면", where: "두 페이지 모두 맨 위 오른쪽 [☀ 밝게] / [🌙 어둡게]", say: "다크 모드, 화면 색 바꾸기", go: { sel: "#themeBtn" } },
    { id: "n-members", name: "회원 관리", where: `${N} 맨 위 [👥 회원]`, say: "가입 신청 승인, 회원 정지", owner: true, go: { sel: "#adminLink" } },
    { id: "n-health", name: "사이트 상태", where: `${N} 맨 위 [💰 AI 비용] 창 맨 아래 '사이트 상태' 줄의 [자세히](고장이 있으면 맨 위에 빨간 단추)`, say: "고장 난 곳, 멈춘 자료, 마지막 백업", owner: true, go: { press: "#aiCostBtn", sel: "#aiCost .hl-line" } },
    { id: "n-aicost", name: "AI 비용 계기판", where: `${N} 맨 위 [💰 AI 비용]`, say: "이번 달 AI 요금, 한도", owner: true, go: { press: "#aiCostBtn", sel: "#aiCost" } },
    { id: "q-saved", name: "저장한 쿼카 답", where: "쿼카 창 맨 위 [⭐ 저장한 답]", say: "저장해 둔 대화, 예전 답", go: { saved: true } },
    // ── 부동산: 요약 창 ──
    { id: "r-sum", name: "이번 주 부동산 요약", where: `${R} 맨 위 [📋 이번 주 요약]`, say: "부동산 한눈에, 최근 4주 집값, 부동산 소식", go: { front: "sum" } },
    { id: "r-newhigh", name: "신고가 난 곳", where: `${R} [📋 이번 주 요약] 안 '🔥 신고가' 칸`, say: "최고가 거래, 신고가 단지", go: { front: "sum", head: ["#reFront", "신고가"] } },
    { id: "r-unsold", name: "미분양", where: `${R} [📋 이번 주 요약] 안 '🏚 미분양' 칸`, say: "안 팔린 새 아파트, 준공 후 미분양", go: { front: "sum", head: ["#reFront", "미분양"] } },
    { id: "r-sale", name: "매매 한눈에", where: `${R} 맨 위 [매매]`, say: "시·구별 평당 매매가, 집값", go: { front: "sale" } },
    { id: "r-jeonse", name: "전세 한눈에", where: `${R} 맨 위 [전세]`, say: "시·구별 전세 시세, 갱신 비율", go: { front: "jeonse" } },
    { id: "r-wolse", name: "월세 한눈에", where: `${R} 맨 위 [월세]`, say: "시·구별 월세, 보증금", go: { front: "wolse" } },
    { id: "r-find", name: "아파트·동네 검색", where: `${R} 맨 위 [🔎 검색](단지나 동을 찾아 누르면 한 화면에)`, say: "우리 집 찾기, 단지 이름으로 찾기, 빌라·오피스텔 찾기", go: { front: "find", sel: "#reFront" } },
    { id: "r-detail", name: "단지 상세", where: `${R} [🔎 검색]에서 단지를 찾아 [단지 상세]를 누르면 나와요`, say: "한 단지의 실거래 기록, 전세 기록, 층별 거래, 전세 위험 체크, 동네 대비 가격, 비슷한 단지, 세대수, 역까지 걷는 시간, 평형별 가격, 분양가, 관심 단지 담기", go: { front: "find", sel: "#reFront" } },
    // ── 부동산: 옆 칸 탭 ──
    { id: "r-list", name: "시·구·동 목록", where: `${R} [목록] 탭`, say: "동네별 단지 목록", go: { tab: "list", sel: "[data-tab=list]" } },
    { id: "r-stats", name: "지역 통계 그래프", where: `${R} [통계] 탭`, say: "월별 가격 추이, 거래량 그래프, 최근 거래", go: { tab: "stats", sel: "#sTitle" } },
    { id: "r-forecast", name: "AI 권역 예측", where: `${R} [영향·예측] 탭 맨 위`, say: "집값 전망, 3개월 뒤 예측", go: { tab: "impact", head: ["#pane-impact", "AI 권역 예측"] } },
    { id: "r-loan", name: "대출 금리", where: `${R} [영향·예측] 탭 '금리·대출' 칸`, say: "주담대 금리, 기준금리, 전세대출 금리", go: { tab: "impact", head: ["#pane-impact", "금리·대출"] } },
    { id: "r-newslog", name: "뉴스 → 집값 기록", where: `${R} [영향·예측] 탭 아래쪽`, say: "재개발 소식 뒤 집값, 호재 뒤 가격", go: { tab: "impact", head: ["#pane-impact", "뉴스 → 집값 기록"] } },
    { id: "r-ratereact", name: "금리가 바뀐 뒤 지역 반응", where: `${R} [영향·예측] 탭 아래쪽`, say: "금리 인하 뒤 오른 동네", go: { tab: "impact", head: ["#pane-impact", "금리가 바뀐 뒤"] } },
    { id: "r-builders", name: "건설·리츠 주가와 집값", where: `${R} [영향·예측] 탭 맨 아래쪽`, say: "건설사 주가, 리츠", go: { tab: "impact", head: ["#pane-impact", "건설·리츠"] } },
    { id: "r-finder", name: "내 집 찾기", where: `${R} [내 집 찾기] 탭의 '집 찾기'`, say: "내 예산으로 살 수 있는 집, 대출 계산, 월 상환액", go: { tab: "finder", finder: "find", sel: "[data-tab=finder]" } },
    { id: "r-findcmp", name: "매물 비교(내 돈 계산)", where: `${R} [내 집 찾기] 탭의 '매물 비교'`, say: "필요한 내 돈까지 비교", go: { tab: "finder", finder: "compare", sel: "[data-tab=finder]" } },
    { id: "r-homecmp", name: "집 비교", where: `${R} [집 비교] 탭`, say: "두 아파트 비교, 안양 집과 용인 집", go: { tab: "homecmp", sel: "[data-tab=homecmp]" } },
    { id: "r-good", name: "전체 호재뉴스", where: `${R} [호재뉴스] 탭 → [📣 전체 호재]`, say: "개발 호재, GTX, 재건축 호재 지역, 지금 뜨는 곳", go: { tab: "good", gn: "all", sel: "#pane-good .gn-grid" } },
    { id: "r-goodmine", name: "내 지역 호재", where: `${R} [호재뉴스] 탭 → [📍 내 지역 호재]`, say: "내가 고른 구·시의 호재 소식만, 교통·개발·재건축·생활 편의, 지역 더하기·빼기", go: { tab: "good", gn: "mine", sel: "#pane-good .ga-mine" } },
    { id: "r-health", name: "사이트 상태", where: `${R} 맨 위 [💰 AI 비용] 창 맨 아래 '사이트 상태' 줄의 [자세히]`, say: "고장 난 곳, 멈춘 자료, 마지막 백업", owner: true, go: { press: "#aiCostBtn", sel: "#aiCost .hl-line" } },
    { id: "r-aicost", name: "AI 비용 계기판", where: `${R} 맨 위 [💰 AI 비용]`, say: "이번 달 AI 요금, 한도(뉴스 지도의 것과 같은 숫자)", owner: true, go: { press: "#aiCostBtn", sel: "#aiCost" } },
    { id: "r-goodset", name: "호재 지역 고르기", where: `${R} [호재뉴스] 탭 → [📍 내 지역 호재] 위쪽 [＋ 지역 고르기]`, say: "호재를 볼 지역(구 단위) 고르기·바꾸기, 최대 5곳", go: { tab: "good", gn: "set", sel: "#pane-good .ga-set" } },
    // ── 부동산: 순위 ──
    { id: "r-rank", name: "거래 많은 단지 순위", where: `${R} [순위] 탭`, say: "인기 아파트, 단지 순위", go: { tab: "rank", rank: { view: "place", cat: "trades" }, sel: "[data-tab=rank]" } },
    { id: "r-rankdear", name: "비싼 단지 순위", where: `${R} [순위] 탭 '비싼 (평당)'`, say: "가장 비싼 아파트, 왜 비싼지", go: { tab: "rank", rank: { view: "place", cat: "dear" }, sel: "[data-tab=rank]" } },
    { id: "r-rankcheap", name: "싼 단지 순위", where: `${R} [순위] 탭 '싼 (평당)'`, say: "가장 싼 아파트", go: { tab: "rank", rank: { view: "place", cat: "cheap" }, sel: "[data-tab=rank]" } },
    { id: "r-rankhigh", name: "신고가 많은 단지 순위", where: `${R} [순위] 탭 '신고가 많은'`, say: "신고가 순위", go: { tab: "rank", rank: { view: "place", cat: "highs" }, sel: "[data-tab=rank]" } },
    { id: "r-rankjeonse", name: "전세가율 높은 단지 순위", where: `${R} [순위] 탭 '전세가율 높은'`, say: "깡통전세 조심할 단지", go: { tab: "rank", rank: { view: "place", cat: "ratio" }, sel: "[data-tab=rank]" } },
    { id: "r-rankgap", name: "갭 작은 단지 순위", where: `${R} [순위] 탭 '갭 작은'`, say: "매매와 전세 차이 작은 단지", go: { tab: "rank", rank: { view: "place", cat: "gap" }, sel: "[data-tab=rank]" } },
    { id: "r-ranksgg", name: "시·구 순위", where: `${R} [순위] 탭의 '시·구 순위'`, say: "많이 오른 구, 지역 순위", go: { tab: "rank", rank: { view: "sgg", smode: "price" }, sel: "[data-tab=rank]" } },
    // ── 부동산: 지도 색칠 ──
    { id: "r-mapprice", name: "1년 가격 변화 지도", where: `${R} 지도 오른쪽 위 [🎨 지도 색칠] → '1년 가격 변화'`, say: "오른 동네 지도", go: { color: "price" } },
    { id: "r-mapvolume", name: "거래 늘어난 곳 지도", where: `${R} 지도 오른쪽 위 [🎨 지도 색칠] → '거래 늘어남'`, say: "거래 활발한 지역 지도", go: { color: "volume" } },
    { id: "r-maphigh", name: "신고가 비율 지도", where: `${R} 지도 오른쪽 위 [🎨 지도 색칠] → '신고가 비율'`, say: "신고가 많은 지역 지도", go: { color: "highs" } },
    { id: "r-mapjeonse", name: "전세가율 지도", where: `${R} 지도 오른쪽 위 [🎨 지도 색칠] → '전세가율'`, say: "전세가율, 깡통전세 위험 지역", go: { color: "jeonse" } },
    { id: "r-maprate", name: "금리 내린 뒤 반응 지도", where: `${R} 지도 오른쪽 위 [🎨 지도 색칠] → '금리 내린 뒤 반응'`, say: "금리에 민감한 지역 지도", go: { color: "rate" } },
    { id: "r-mapgap", name: "갭(매매−전세) 지도", where: `${R} 지도 오른쪽 위 [💰 매매·전세]`, say: "갭 지도, 매매가 전세가 차이", go: { color: "gap" } },
  ];
  const BY = new Map(PLACES.map(p => [p.id, p]));
  const pageOf = id => (id[0] === "r" ? "re" : id[0] === "n" ? "news" : "any");
  const listFor = owner => PLACES.filter(p => owner || !p.owner);
  // 쿼카에게 주는 글: 한 줄에 하나(회원에겐 운영자 전용 화면을 안 알려 줌)
  const text = owner => listFor(owner).map(p => `${p.id} | ${p.name} | ${p.where} | ${p.say}`).join("\n");
  globalThis.QKPLACES = { PLACES, get: id => BY.get(id), pageOf, listFor, text };
})();
