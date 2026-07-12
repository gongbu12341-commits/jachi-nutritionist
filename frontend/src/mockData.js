// =========================================================
// 💡 FastAPI 응답 형태를 그대로 흉내 낸 Mock 데이터입니다.
//    - 필드명: MySQL 스키마 기반 snake_case (백엔드 Pydantic 응답과 동일하게 유지)
//    - like_count  : Post_like  테이블 COUNT(*) 집계 결과라고 가정
//    - avg_star    : Post_rating 테이블 AVG(star) 집계 결과라고 가정
//    - rating_count: Post_rating 테이블 COUNT(*) 집계 결과라고 가정
//    - author_name : User 조인 결과 (user_name)
//    - category_name: Category 조인 결과 (name)
//    백엔드가 완성되면 이 파일은 삭제하고 api.js 내부를 fetch로 교체하면 됩니다.
// =========================================================

const minutesAgo = (m) => new Date(Date.now() - m * 60 * 1000).toISOString();
const hoursAgo = (h) => minutesAgo(h * 60);
const daysAgo = (d) => hoursAgo(d * 24);

export const mockPosts = [
  {
    post_id: 1,
    category_id: 1,
    category_name: '레시피',
    title: '5000원 김치찌개 - 자취생의 든든한 한끼',
    author_name: '가성비_달인',
    created_at: minutesAgo(10),
    view_count: 1205,
    like_count: 120,
    avg_star: 4.8,
    rating_count: 25,
    recipe_price: 5000,
    image_url: "https://homecuisine.co.kr/files/attach/images/140/447/107/91e26cbc3594c06676e703301f6a9889.jpg",
    content: "자취생도 집에서 깊은 맛을 낼 수 있는 비법! 편의점 김치와 참치캔 하나면 끝납니다. 먼저 김치를 볶다가 물을 붓고, 참치 기름까지 모두 넣어주세요. 마지막에 청양고추를 썰어 넣으면 파는 것 부럽지 않습니다.",
    comments: [
      { comment_id: 1, user_name: "요리초보", content: "진짜 맛있어요! 딱 5천 원 나오네요.", created_at: minutesAgo(5) },
      { comment_id: 2, user_name: "자취생A", content: "생각보다 양이 많아서 두 끼 먹었습니다.", created_at: minutesAgo(3) },
    ]
  },
  {
    post_id: 2,
    category_id: 1,
    category_name: '레시피',
    title: '맛도리 팬 케이크',
    author_name: '자취10년차',
    created_at: hoursAgo(1),
    view_count: 122,
    like_count: 31,
    avg_star: 4.5,
    rating_count: 8,
    recipe_price: 8000,
    image_url: "https://images.unsplash.com/photo-1506084868230-bb9d95c24759?w=800&q=80",
    content: "매일 태워먹으시던 팬케이크 안태우고 10분만에 디저트 완성하는법 알려드림",
    comments: [
      { comment_id: 3, user_name: "달콤한자취", content: "꿀은 어떤걸 쓰셧는지 궁금합니다!", created_at: minutesAgo(30) }
    ]
  },
  {
    post_id: 3,
    category_id: 2,
    category_name: '자유',
    title: '이웃 때문에 미치겠다',
    author_name: '건강챙기기',
    created_at: daysAgo(3),
    view_count: 402,
    like_count: 126,
    avg_star: 4.9,
    rating_count: 12,
    recipe_price: null,
    image_url: "https://img.hankyung.com/photo/202402/01.35802176.1.jpg",
    content: "위층 할머니는 주차장에다가 쓰레기랑 페지만 겁나 쌓아두고 옆집은 젋은 여자있는데 처음에는 정상인인줄알았는데 조현병 환자인건지 밤에 잘때마다 울어재낀다 이사가야하냐 입주한지 1달도 안됐는데... 조언좀 ㅠㅠ",
    comments: [
      { comment_id: 4, user_name: "치킨매니아", content: "고백으로 혼내주자", created_at: daysAgo(2) },
      { comment_id: 5, user_name: "헬창", content: "그래서 옆집 이쁨?", created_at: daysAgo(2) },
      { comment_id: 6, user_name: "자취맨0265", content: "ㄹㅇ 헬이네", created_at: daysAgo(2) },
      { comment_id: 7, user_name: "자취맨0269", content: "알아보고 들어가지 그랬냐", created_at: daysAgo(1) },
      { comment_id: 8, user_name: "자취맨075", content: "불쌍", created_at: daysAgo(1) },
      { comment_id: 9, user_name: "자취맨065", content: "복수 ㄱㄱ 밤에 비의랩소디 부르자", created_at: daysAgo(1) },
      { comment_id: 10, user_name: "자취맨0285", content: "와.. 나랑 비슷하네", created_at: hoursAgo(20) }
    ]
  },
  {
    post_id: 4,
    category_id: 1,
    category_name: '레시피',
    title: '2000원 비빔밥 - 빠르고 건강하게!',
    author_name: '영양사_Park',
    created_at: hoursAgo(2),
    view_count: 650,
    like_count: 310,
    avg_star: 4.7,
    rating_count: 40,
    recipe_price: 2000,
    image_url: "https://img1.daumcdn.net/thumb/R1280x0.fpng/?fname=http://t1.daumcdn.net/brunch/service/user/80v4/image/l_vI_rE_P84p5blbaOtO9XUuI3U.png",
    content: "저는 애호박이랑 양파 넣어서 비볐는데요 야채남는거 있으면 넣으면 더 좋구요 양념장이 킥 입니다 양념장 레시피 알려드릴께요",
    comments: [
      { comment_id: 11, user_name: "다이어터", content: "글 쓰다 말았노", created_at: hoursAgo(1) },
      { comment_id: 12, user_name: "자취생C", content: "빨리 알려주삼", created_at: minutesAgo(50) }
    ]
  },
  {
    post_id: 5,
    category_id: 1,
    category_name: '레시피',
    title: '초간단 간장계란밥 (단돈 1500원!)',
    author_name: '자취10년차',
    created_at: hoursAgo(4),
    view_count: 450,
    like_count: 85,
    avg_star: 4.9,
    rating_count: 15,
    recipe_price: 1500,
    image_url: "https://semie.cooking/image/board/cooking/ri/wd/zkasgqkv/159694145hbcn.jpg",
    content: "귀찮을 땐 역시 간장계란밥! 버터 반 숟가락과 참기름 한 방울이 맛의 차이를 만듭니다. 계란은 꼭 반숙으로 하세요!",
    comments: [
      { comment_id: 13, user_name: "귀차니즘", content: "오늘 저녁은 이거다", created_at: hoursAgo(3) }
    ]
  },
  {
    post_id: 6,
    category_id: 1,
    category_name: '레시피',
    title: '홈메이드 스테이크 (가성비 소고기)',
    author_name: '고기러버',
    created_at: hoursAgo(6),
    view_count: 920,
    like_count: 150,
    avg_star: 4.8,
    rating_count: 22,
    recipe_price: 18000,
    image_url: "https://cdnweb01.wikitree.co.kr/webdata/editor/202602/24/img_20260224161207_fdb96459.webp",
    content: "특별한 날, 집에서 즐기는 스테이크! 호주산 소고기 등심을 사용하면 2만원 이하로 레스토랑 분위기를 낼 수 있습니다. 시즈닝을 충분히 하고 올리브유에 튀기듯 굽는 게 포인트예요.",
    comments: [
      { comment_id: 14, user_name: "미식가", content: "가성비 소고기 정보 좀 부탁드려요!", created_at: hoursAgo(5) }
    ]
  },
  {
    post_id: 7,
    category_id: 1,
    category_name: '레시피',
    title: '연어 덮밥 (사케동)',
    author_name: '일식셰프꿈나무',
    created_at: hoursAgo(8),
    view_count: 310,
    like_count: 55,
    avg_star: 4.6,
    rating_count: 9,
    recipe_price: 12000,
    image_url: "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRXoq-mXTb_V--MTMFb_aj1vPtNML1dKqAGNg&s",
    content: "냉동 연어 필렛을 사서 직접 손질하면 훨씬 저렴합니다. 간장 소스에 양파를 절여 밥 위에 올리고 연어를 얹으면 끝! 비린내 잡는 법도 알려드려요.",
    comments: []
  },
  {
    post_id: 8,
    category_id: 1,
    category_name: '레시피',
    title: '매콤 로제 파스타',
    author_name: '파스타장인',
    created_at: hoursAgo(12),
    view_count: 520,
    like_count: 70,
    avg_star: 4.7,
    rating_count: 11,
    recipe_price: 9000,
    image_url: "https://recipe1.ezmember.co.kr/cache/recipe/2025/01/07/dce2999136bb0fd1d8222c17f20ed9691.jpg",
    content: "시판 토마토 소스와 우유(또는 생크림)를 1:1로 섞고 고추장 반 스푼만 넣으면 한국인 입맛 저격 로제 파스타 완성!",
    comments: [
      { comment_id: 15, user_name: "자취생D", content: "고추장 넣는 건 처음인데 완전 꿀팁이네요!", created_at: hoursAgo(10) }
    ]
  },
  {
    post_id: 9,
    category_id: 3,
    category_name: '꿀팁',
    title: '대형마트 폐점 2시간 전 떨이 공략',
    author_name: '알뜰살뜰',
    created_at: hoursAgo(5),
    view_count: 890,
    like_count: 210,
    avg_star: 4.9,
    rating_count: 30,
    recipe_price: null,
    image_url: "https://images.unsplash.com/photo-1542838132-92c53300491e?w=800",
    content: "신선식품 50% 할인으로 일주일치 장보기 꿀팁!",
    comments: []
  },
  {
    post_id: 10,
    category_id: 3,
    category_name: '꿀팁',
    title: '배달비 0원 만들기 프로젝트',
    author_name: '프로배달러',
    created_at: hoursAgo(7),
    view_count: 540,
    like_count: 130,
    avg_star: 4.7,
    rating_count: 18,
    recipe_price: null,
    image_url: "https://images.unsplash.com/photo-1617347454431-f19470295627?w=800",
    content: "가까운 거리면 포장하세요! 쿠폰 중복 적용 팁 포함",
    comments: []
  },
  {
    post_id: 11,
    category_id: 3,
    category_name: '꿀팁',
    title: '편의점 1+1 상품 냉동 보관 꿀팁',
    author_name: '편순이',
    created_at: hoursAgo(9),
    view_count: 430,
    like_count: 95,
    avg_star: 4.8,
    rating_count: 14,
    recipe_price: null,
    image_url: "https://images.unsplash.com/photo-1556742049-0cfec4f6a45d?w=800",
    content: "음료수나 간편식 1+1 쟁여두고 오래 먹는 법",
    comments: []
  },
  {
    post_id: 12,
    category_id: 3,
    category_name: '꿀팁',
    title: '첫 자취방 구하기 대성공 후기',
    author_name: '새내기',
    created_at: hoursAgo(3),
    view_count: 180,
    like_count: 45,
    avg_star: 4.8,
    rating_count: 6,
    recipe_price: null,
    image_url: "https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?w=800",
    content: "햇빛 잘 드는 방 구하는 법과 부동산 체크리스트!",
    comments: []
  },
  {
    post_id: 13,
    category_id: 3,
    category_name: '꿀팁',
    title: '에어프라이어 vs 전자레인지 비교',
    author_name: '프로자취러',
    created_at: hoursAgo(11),
    view_count: 310,
    like_count: 88,
    avg_star: 4.7,
    rating_count: 10,
    recipe_price: null,
    image_url: "",
    content: "자취생 필수 가전, 무엇을 먼저 살까?",
    comments: []
  }
];

// 💡 OCR 분석 결과 mock (Inventory + Food_dictionary 조인 형태)
//    - food_id 매칭 성공 → food_name/영양성분은 Food_dictionary에서
//    - 매칭 실패 → food_id: null, custom_name만 존재, 영양성분 null
export const mockOcrItems = [
  { food_id: 101, food_name: '닭가슴살', custom_name: null, price: 5500, quantity: 1, unit: '팩', calories: 120.0, protein: 25.0, fat: 1.5, carbs: 0.0 },
  { food_id: 102, food_name: '햇반',     custom_name: null, price: 1800, quantity: 1, unit: '개', calories: 315.0, protein: 5.0,  fat: 1.0, carbs: 70.0 },
  { food_id: 103, food_name: '양파',     custom_name: null, price: 3200, quantity: 1, unit: '망', calories: 40.0,  protein: 1.0,  fat: 0.1, carbs: 9.0 },
  { food_id: null, food_name: null, custom_name: '종가집 김치', price: 8900, quantity: 1, unit: '개', calories: 15.0, protein: 1.0, fat: 0.2, carbs: 3.0 },
];
