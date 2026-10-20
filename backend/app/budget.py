"""한 달 식비 예산·영양 균형을 계산하고 상황별 조언을 만든다.

DB를 쓰지 않는 순수 함수만 둔다. (routers/budget.py가 DB에서 값을 모아 넘긴다)
영양 기준은 한국인 영양소 섭취기준(KDRI)의 성인 에너지 비율을 따른다.
  탄수화물 55~65% · 단백질 7~20% · 지방 15~30%
자취생 식단은 단백질이 모자라기 쉬워서 단백질은 15% 미만부터 부족으로 본다.
"""

from __future__ import annotations

import calendar
from datetime import date, datetime, timedelta, timezone

# 한국은 서머타임이 없어 고정 +9시간으로 충분하다. (Windows에는 IANA 시간대 DB가 없다)
KST = timezone(timedelta(hours=9))

MAX_MONTHLY_BUDGET = 10_000_000

CARB_MAX = 65
PROTEIN_MIN = 15
FAT_MAX = 30

# 영양 상태별로 추천하는 값싸고 건강한 자취 식재료
FOODS_FOR = {
    "protein": ["달걀", "두부", "닭가슴살", "고등어캔", "우유", "그릭요거트"],
    "vegetable": ["양배추", "콩나물", "시금치", "애호박", "브로콜리", "당근"],
    "light": ["두부", "버섯", "양배추", "닭가슴살", "현미밥", "오이"],
    "carb": ["현미", "고구마", "바나나", "오트밀", "통밀빵"],
    "balanced": ["달걀", "두부", "양배추", "바나나", "현미", "콩나물"],
}

# 지출에서 비중이 크면 조언하는 분류 (음료·가공식품·양념)
EXTRA_CATEGORIES = {"drink", "other"}

NUTRIENT_KEYS = ("calories", "carbs", "protein", "fat")


def now_kst() -> datetime:
    """한국 시간(naive). DB에는 시간대 없이 저장한다."""
    return datetime.now(KST).replace(tzinfo=None)


def month_range(today: date) -> tuple[datetime, datetime]:
    """today가 속한 달의 [1일 0시, 다음 달 1일 0시)."""
    start = datetime(today.year, today.month, 1)
    days = calendar.monthrange(today.year, today.month)[1]
    return start, start + timedelta(days=days)


def budget_status(budget: int | None, spent: int, today: date) -> dict:
    """예산 대비 이번 달 지출 현황. 추정 없이 기록과 날짜로만 계산한다.

    상태는 '한 달 중 지난 기간 비율'과 '예산 중 쓴 비율'을 비교해 정한다.
      over: 예산을 넘김 / warn: 지난 기간보다 예산을 더 많이 씀 / good: 그 반대
    """
    days_in_month = calendar.monthrange(today.year, today.month)[1]
    days_left = days_in_month - today.day + 1  # 오늘 포함

    result = {
        "month": f"{today.year}-{today.month:02d}",
        "budget": budget,
        "spent": spent,
        "remaining": None,
        "days_in_month": days_in_month,
        "days_left": days_left,
        "elapsed_percent": round(today.day / days_in_month * 100),  # 오늘까지 지난 기간
        "spent_percent": None,
        "daily_allowance": None,
        "status": "none",
    }
    if not budget:
        return result

    remaining = budget - spent
    result["remaining"] = remaining
    result["spent_percent"] = round(spent / budget * 100)
    result["daily_allowance"] = max(remaining, 0) // days_left
    if remaining < 0:
        result["status"] = "over"
    elif spent / budget > today.day / days_in_month:
        result["status"] = "warn"
    else:
        result["status"] = "good"
    return result


def macro_ratio(nutrients: dict) -> dict | None:
    """탄·단·지 g을 에너지 비율(%)로 바꾼다. 탄수화물·단백질 4kcal, 지방 9kcal."""
    kcal = {
        "carbs": float(nutrients.get("carbs") or 0) * 4,
        "protein": float(nutrients.get("protein") or 0) * 4,
        "fat": float(nutrients.get("fat") or 0) * 9,
    }
    total = sum(kcal.values())
    if total <= 0:
        return None
    return {key: round(value / total * 100) for key, value in kcal.items()}


def _won(value: int) -> str:
    return f"{value:,}원"


def budget_advice(status: dict) -> dict:
    budget, spent = status["budget"], status["spent"]
    if not budget:
        return {
            "kind": "budget",
            "tone": "info",
            "title": "한 달 식비 예산을 정해 보세요",
            "message": "예산을 정하면 남은 금액과 하루에 써도 되는 식비를 계산해 드려요.",
        }
    if status["status"] == "over":
        return {
            "kind": "budget",
            "tone": "warn",
            "title": f"이번 달 예산을 {_won(spent - budget)} 넘었어요",
            "message": "남은 기간은 장보기를 줄이고 식재료함에 있는 재료로 먼저 만들어 드세요.",
        }
    period = (
        f"한 달의 {status['elapsed_percent']}%가 지났고 예산은 {status['spent_percent']}%를 썼어요."
    )
    allowance = (
        f"남은 {status['days_left']}일은 하루 {_won(status['daily_allowance'])}까지 쓸 수 있어요."
    )
    if status["status"] == "warn":
        return {
            "kind": "budget",
            "tone": "warn",
            "title": "지난 기간보다 예산을 빨리 쓰고 있어요",
            "message": f"{period} {allowance}",
        }
    return {
        "kind": "budget",
        "tone": "good",
        "title": "예산 안에서 잘 쓰고 있어요",
        "message": f"{period} {allowance}",
    }


def nutrition_advice(ratio: dict | None, categories: set[str]) -> tuple[dict, list[str]]:
    """영양 조언 1개와 추천 식재료 목록. 가장 급한 문제 하나만 짚는다."""
    if ratio is None:
        return (
            {
                "kind": "nutrition",
                "tone": "info",
                "title": "식재료를 등록하면 영양 균형을 봐 드려요",
                "message": "영수증을 올리면 탄수화물·단백질·지방 비율을 분석해요.",
            },
            FOODS_FOR["balanced"],
        )
    if ratio["protein"] < PROTEIN_MIN:
        return (
            {
                "kind": "nutrition",
                "tone": "warn",
                "title": f"단백질이 부족해요 ({ratio['protein']}%)",
                "message": "에너지의 15~20%는 단백질로 채우는 게 좋아요. "
                "달걀·두부는 싸고 요리도 쉬워요.",
            },
            FOODS_FOR["protein"],
        )
    if ratio["fat"] > FAT_MAX:
        return (
            {
                "kind": "nutrition",
                "tone": "warn",
                "title": f"지방 비중이 높아요 ({ratio['fat']}%)",
                "message": "튀김·가공육은 줄이고 굽거나 데치는 조리법으로 바꿔 보세요.",
            },
            FOODS_FOR["light"],
        )
    if ratio["carbs"] > CARB_MAX:
        return (
            {
                "kind": "nutrition",
                "tone": "warn",
                "title": f"탄수화물 위주예요 ({ratio['carbs']}%)",
                "message": "밥·면 양을 조금 줄이고 단백질 반찬을 하나 더해 보세요.",
            },
            FOODS_FOR["protein"],
        )
    if "vegetable" not in categories:
        return (
            {
                "kind": "nutrition",
                "tone": "warn",
                "title": "식재료함에 채소가 없어요",
                "message": "양배추·콩나물은 싸고 오래가서 자취 식단에 넣기 좋아요.",
            },
            FOODS_FOR["vegetable"],
        )
    return (
        {
            "kind": "nutrition",
            "tone": "good",
            "title": "영양 균형이 좋아요",
            "message": f"탄수화물 {ratio['carbs']}% · 단백질 {ratio['protein']}% · "
            f"지방 {ratio['fat']}%로 권장 범위 안이에요.",
        },
        FOODS_FOR["balanced"],
    )


def value_advice(category_spent: dict[str, int]) -> dict | None:
    """가성비 조언. 음료·가공식품에 돈이 많이 가면 알려 준다."""
    total = sum(category_spent.values())
    if total <= 0:
        return None
    extra = sum(category_spent.get(c, 0) for c in EXTRA_CATEGORIES)
    share = round(extra / total * 100)
    if share >= 30:
        return {
            "kind": "value",
            "tone": "warn",
            "title": f"음료·가공식품이 식비의 {share}%예요",
            "message": "같은 돈이면 달걀·두부·제철 채소가 배도 부르고 영양도 챙길 수 있어요.",
        }
    fresh = sum(category_spent.get(c, 0) for c in ("vegetable", "fruit", "meat", "seafood"))
    if fresh / total >= 0.5:
        return {
            "kind": "value",
            "tone": "good",
            "title": "신선식품 위주로 알뜰하게 샀어요",
            "message": f"이번 달 식비의 {round(fresh / total * 100)}%가 채소·과일·고기·생선이에요.",
        }
    return None


def build_report(
    budget: int | None,
    spent: int,
    today: date,
    nutrients: dict,
    categories: set[str],
    category_spent: dict[str, int],
) -> dict:
    """홈 화면 '식비·영양 한눈에 보기' 카드에 필요한 값을 한 번에 만든다."""
    status = budget_status(budget, spent, today)
    ratio = macro_ratio(nutrients)
    nutrition, foods = nutrition_advice(ratio, categories)
    advice = [budget_advice(status), nutrition]
    value = value_advice(category_spent)
    if value:
        advice.append(value)
    return {
        **status,
        "nutrients": {k: round(float(nutrients.get(k) or 0)) for k in NUTRIENT_KEYS},
        "macro_ratio": ratio,
        "advice": advice,
        "recommended_foods": foods,
    }
