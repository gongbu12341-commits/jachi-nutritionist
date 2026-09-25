"""식재료 이름을 UI용 대분류로 정규화한다.

개별 상품 아이콘을 맞히는 용도가 아니라 식재료함의 대표 카테고리를 정하는
용도다. 사용자가 수정한 카테고리는 DB에 저장되며 이 자동 분류보다 우선한다.
"""

FOOD_CATEGORIES = {
    "vegetable",
    "fruit",
    "meat",
    "seafood",
    "dairy",
    "grain",
    "drink",
    "other",
}

_CATEGORY_KEYWORDS = (
    # 양념은 '고추장'이 '고추'(채소)에 걸리지 않도록 가장 먼저 검사한다.
    (
        "other",
        (
            "고추장",
            "된장",
            "쌈장",
            "춘장",
            "간장",
            "소스",
            "케첩",
            "마요",
            "식초",
            "참기름",
            "들기름",
            "식용유",
            "올리브유",
            "드레싱",
            "액젓",
            "소금",
            "설탕",
            "후추",
            "조미료",
            "고춧가루",
            "물엿",
            "올리고당",
        ),
    ),
    (
        "seafood",
        (
            "생선",
            "고등어",
            "연어",
            "참치",
            "오징어",
            "문어",
            "낙지",
            "새우",
            "게",
            "조개",
            "굴",
            "전복",
            "해산물",
        ),
    ),
    (
        "dairy",
        ("우유", "요거트", "요구르트", "치즈", "버터", "크림", "계란", "달걀", "난황", "난백"),
    ),
    (
        "meat",
        (
            "닭",
            "치킨",
            "소고기",
            "쇠고기",
            "돼지",
            "삼겹살",
            "목살",
            "고기",
            "햄",
            "소시지",
            "오리",
        ),
    ),
    ("drink", ("음료", "주스", "프로틴", "커피", "생수", "탄산", "차 ", "티 ")),
    (
        "fruit",
        (
            "사과",
            "바나나",
            "딸기",
            "포도",
            "수박",
            "참외",
            "복숭아",
            "자두",
            "배 ",
            "귤",
            "오렌지",
            "키위",
            "망고",
            "과일",
        ),
    ),
    (
        "vegetable",
        (
            "양파",
            "대파",
            "쪽파",
            "배추",
            "상추",
            "오이",
            "고추",
            "브로콜리",
            "당근",
            "버섯",
            "토마토",
            "감자",
            "고구마",
            "마늘",
            "깻잎",
            "채소",
            "나물",
            "시금치",
            "파프리카",
            "피망",
            "부추",
            "호박",
            "가지",
            "청경채",
            "미나리",
            "생강",
            "양상추",
            "콩나물",
            "숙주",
        ),
    ),
    ("grain", ("쌀", "밥", "현미", "귀리", "보리", "밀", "빵", "면", "시리얼", "국수", "파스타")),
)


def normalize_food_category(category: str | None) -> str | None:
    """허용된 카테고리만 반환하고 빈 값이나 잘못된 값은 거부한다."""
    normalized = (category or "").strip().lower()
    return normalized if normalized in FOOD_CATEGORIES else None


def classify_food_category(*names: str | None) -> str:
    """실제 상품명부터 검사해 가장 알맞은 대분류를 반환한다."""
    name = " ".join(value.strip().lower() for value in names if value and value.strip())
    for category, keywords in _CATEGORY_KEYWORDS:
        if any(keyword in name for keyword in keywords):
            return category
    return "other"
