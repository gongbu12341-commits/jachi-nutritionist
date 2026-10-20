"""한 달 식비 예산·영양 조언 규칙을 DB 없이 검증한다."""

from datetime import date, datetime

import pytest
from app.budget import budget_status, build_report, macro_ratio, month_range, nutrition_advice
from app.schemas import BudgetUpdate
from pydantic import ValidationError

OCT_10 = date(2026, 10, 10)  # 31일까지 있는 달의 10일 → 오늘 포함 22일 남음


def test_month_range_covers_whole_month():
    assert month_range(date(2026, 2, 15)) == (datetime(2026, 2, 1), datetime(2026, 3, 1))
    assert month_range(date(2026, 12, 31)) == (datetime(2026, 12, 1), datetime(2027, 1, 1))


def test_without_budget_only_spending_is_reported():
    status = budget_status(None, 30000, OCT_10)
    assert status["status"] == "none"
    assert status["remaining"] is None
    assert status["daily_allowance"] is None
    assert status["spent"] == 30000


def test_on_track_budget_gives_daily_allowance():
    status = budget_status(300000, 80000, OCT_10)
    assert status["status"] == "good"
    assert status["remaining"] == 220000
    assert status["days_left"] == 22
    assert status["daily_allowance"] == 10000
    assert (status["elapsed_percent"], status["spent_percent"]) == (32, 27)


def test_spending_ahead_of_elapsed_days_warns():
    # 31일 중 10일(32%)이 지났는데 예산의 50%를 씀
    status = budget_status(300000, 150000, OCT_10)
    assert status["status"] == "warn"
    assert "projected" not in status


def test_over_budget_has_no_negative_allowance():
    status = budget_status(100000, 120000, OCT_10)
    assert status["status"] == "over"
    assert status["remaining"] == -20000
    assert status["daily_allowance"] == 0


def test_macro_ratio_uses_energy_not_grams():
    # 탄 100g(400kcal) · 단 25g(100kcal) · 지 0g → 80:20:0
    assert macro_ratio({"carbs": 100, "protein": 25, "fat": 0}) == {
        "carbs": 80,
        "protein": 20,
        "fat": 0,
    }
    assert macro_ratio({"carbs": 0, "protein": None, "fat": 0}) is None


@pytest.mark.parametrize(
    ("ratio", "categories", "title_part", "food"),
    [
        ({"carbs": 75, "protein": 10, "fat": 15}, {"vegetable"}, "단백질", "달걀"),
        ({"carbs": 45, "protein": 17, "fat": 38}, {"vegetable"}, "지방", "버섯"),
        ({"carbs": 70, "protein": 16, "fat": 14}, {"vegetable"}, "탄수화물", "두부"),
        ({"carbs": 58, "protein": 18, "fat": 24}, {"meat"}, "채소", "양배추"),
        ({"carbs": 58, "protein": 18, "fat": 24}, {"vegetable"}, "균형", "달걀"),
    ],
)
def test_nutrition_advice_picks_most_urgent_issue(ratio, categories, title_part, food):
    advice, foods = nutrition_advice(ratio, categories)
    assert title_part in advice["title"]
    assert food in foods


def test_report_flags_drinks_and_processed_food_spending():
    report = build_report(
        budget=200000,
        spent=50000,
        today=OCT_10,
        nutrients={"calories": 500, "carbs": 60, "protein": 20, "fat": 10},
        categories={"vegetable", "drink"},
        category_spent={"drink": 20000, "other": 5000, "vegetable": 25000},
    )
    kinds = [a["kind"] for a in report["advice"]]
    assert kinds == ["budget", "nutrition", "value"]
    assert "50%" in report["advice"][2]["title"]
    assert report["nutrients"]["protein"] == 20


def test_report_for_new_user_explains_next_steps():
    report = build_report(None, 0, OCT_10, {}, set(), {})
    assert [a["tone"] for a in report["advice"]] == ["info", "info"]
    assert report["macro_ratio"] is None
    assert report["recommended_foods"]


@pytest.mark.parametrize("value", [-1, 10_000_001])
def test_budget_must_be_in_range(value):
    with pytest.raises(ValidationError):
        BudgetUpdate(monthly_budget=value)


def test_deleting_inventory_keeps_expense_unless_asked():
    from app.schemas import InventoryBulkDelete

    assert InventoryBulkDelete(item_ids=[1]).remove_expense is False
    assert InventoryBulkDelete(item_ids=[1], remove_expense=True).remove_expense is True


def test_report_reset_keeps_budget_unless_asked():
    from app.schemas import ReportReset

    assert ReportReset().include_budget is False
    assert ReportReset(include_budget=True).include_budget is True
