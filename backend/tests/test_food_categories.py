from app.food_categories import classify_food_category, normalize_food_category


def test_classifies_representative_and_future_food_names():
    assert classify_food_category("딸기 500 g") == "fruit"
    assert classify_food_category("청양고추 100 g") == "vegetable"
    assert classify_food_category("생연어") == "seafood"
    assert classify_food_category("프로틴 음료") == "drink"


def test_unknown_food_uses_safe_fallback():
    assert classify_food_category("처음 보는 상품") == "other"


def test_normalizes_only_supported_category():
    assert normalize_food_category(" FRUIT ") == "fruit"
    assert normalize_food_category("snack") is None
