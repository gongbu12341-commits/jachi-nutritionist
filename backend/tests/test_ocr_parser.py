"""OCR 모델과 무관하게 영수증 표 해석 규칙을 검증한다."""

from app.ocr import extract_store_name, parse_boxes
from app.routers.ocr import _food_search_terms


def _line(y, *texts):
    boxes = []
    x = 10
    for text in texts:
        width = max(len(text) * 10, 20)
        boxes.append(
            {
                "text": text,
                "x": x,
                "right": x + width,
                "y": y,
                "height": 20,
                "score": 0.99,
            }
        )
        x += width + 30
    return boxes


def test_parses_only_product_table_and_keeps_columns_aligned():
    boxes = [
        *_line(10, "서울특별시 강남구 영동대로", "513"),
        *_line(40, "No", "상품명", "단가", "수량", "금액"),
        *_line(70, "1", "계란(특란) 30구", "7,980", "1", "7,980"),
        *_line(100, "2", "하림 닭가슴살 (블랙페퍼)", "4,980", "2", "9,960"),
        *_line(130, "3", "현미밥 2 kg", "8,900", "1", "8,900"),
        *_line(160, "과세 물품가액", "81,255"),
        *_line(190, "합계", "89,380"),
    ]

    assert parse_boxes(boxes) == [
        {"name": "계란(특란) 30구", "qty": 1, "unit_price": 7980, "total": 7980},
        {
            "name": "하림 닭가슴살 (블랙페퍼)",
            "qty": 2,
            "unit_price": 4980,
            "total": 9960,
        },
        {"name": "현미밥 2 kg", "qty": 1, "unit_price": 8900, "total": 8900},
    ]


def test_infers_quantity_when_ocr_misses_quantity_column():
    boxes = [
        *_line(10, "상품명", "단가", "수량", "금액"),
        *_line(40, "닭가슴살", "4,980", "9,960"),
        *_line(70, "합계", "9,960"),
    ]

    assert parse_boxes(boxes) == [{"name": "닭가슴살", "qty": 2, "unit_price": 4980, "total": 9960}]


def test_supports_multiple_columns_merged_into_one_ocr_box():
    boxes = [
        *_line(10, "No 상품명 단가 수량 금액"),
        *_line(40, "1 두부 300 g 1,980 1 1,980"),
        *_line(70, "부가세", "180"),
    ]

    assert parse_boxes(boxes) == [
        {"name": "두부 300 g", "qty": 1, "unit_price": 1980, "total": 1980}
    ]


def test_builds_dictionary_terms_from_commercial_product_names():
    assert _food_search_terms("계란(특란) 30구")[0] == "달걀"
    assert _food_search_terms("하림 닭가슴살 (블랙페퍼)")[0] == "닭가슴살"
    assert _food_search_terms("현미밥 2 kg")[0] == "현미"
    assert _food_search_terms("프로틴 음료 250 ml (6입)")[0] == "단백질 음료"


def test_headerless_receipt_chooses_continuous_products_not_isolated_address():
    boxes = [
        *_line(10, "서울시 중구 세종대로", "110"),
        *_line(70, "사과", "3,000"),
        *_line(100, "우유", "2,500"),
        *_line(130, "두부", "1,800"),
        *_line(170, "결제금액", "7,300"),
    ]

    assert parse_boxes(boxes) == [
        {"name": "사과", "qty": 1, "unit_price": 3000, "total": 3000},
        {"name": "우유", "qty": 1, "unit_price": 2500, "total": 2500},
        {"name": "두부", "qty": 1, "unit_price": 1800, "total": 1800},
    ]


def test_rejects_single_weak_line_when_no_table_header_exists():
    assert parse_boxes(_line(10, "서울시 강남구 테헤란로", "123")) == []


def test_merges_wrapped_name_with_numeric_continuation_line():
    numeric_line = _line(65, "2,900원", "2개", "5,800원")
    for box in numeric_line:
        box["x"] += 400
        box["right"] += 400
    boxes = [
        *_line(10, "품목", "단가", "수량", "금액"),
        *_line(40, "유기농 저지방 우유"),
        *numeric_line,
        *_line(100, "총계", "5,800원"),
    ]

    assert parse_boxes(boxes) == [
        {"name": "유기농 저지방 우유", "qty": 2, "unit_price": 2900, "total": 5800}
    ]


def test_joins_price_split_at_thousands_comma():
    boxes = [
        *_line(10, "상품명", "수량", "단가", "금액"),
        *_line(40, "3", "국산 생새우 300g", "1", "8,900", "8,", "900"),
        *_line(70, "합계", "8,900"),
    ]

    assert parse_boxes(boxes) == [
        {"name": "국산 생새우 300g", "qty": 1, "unit_price": 8900, "total": 8900}
    ]


def test_strips_quantity_and_fixes_unit_typos_in_name():
    boxes = [
        *_line(10, "상품명", "수량", "단가", "금액"),
        *_line(40, "1", "한돈 삼겹살 60Og", "1", "12,900", "12,900"),
        *_line(70, "2", "서울우유 IL", ";", "2,980", "2,980"),
        *_line(100, "합계", "15,880"),
    ]

    assert parse_boxes(boxes) == [
        {"name": "한돈 삼겹살 600g", "qty": 1, "unit_price": 12900, "total": 12900},
        {"name": "서울우유 1L", "qty": 1, "unit_price": 2980, "total": 2980},
    ]


def _curved_row(y, *texts):
    """오른쪽으로 갈수록 위로 휘는 영수증 행. 금액 열이 다음 행 쪽으로 밀린다."""
    boxes = []
    x = 10
    for text in texts:
        width = max(len(text) * 10, 40)
        # 오른쪽 금액 열일수록 기울기가 커진다(종이 휨).
        slope = -0.02 if x < 200 else -0.08
        left_y = y - 0.02 * x if x < 200 else y - 0.02 * 200 - 0.08 * (x - 200)
        right_y = left_y + slope * width
        boxes.append(
            {
                "text": text,
                "x": x,
                "right": x + width,
                "y": (left_y + right_y) / 2,
                "left_y": left_y,
                "right_y": right_y,
                "height": 20,
                "score": 0.99,
            }
        )
        x += width + 30
    return boxes


def test_follows_curved_rows_instead_of_mixing_neighbors():
    boxes = [
        *_curved_row(10, "상품명", "수량", "단가", "금액"),
        *_curved_row(40, "양파 1kg", "1", "3,480", "3,480"),
        *_curved_row(70, "생새우 300g", "1", "8,900", "8,900"),
        *_curved_row(100, "합계", "12,380"),
    ]

    assert parse_boxes(boxes) == [
        {"name": "양파 1kg", "qty": 1, "unit_price": 3480, "total": 3480},
        {"name": "생새우 300g", "qty": 1, "unit_price": 8900, "total": 8900},
    ]


def test_extracts_store_and_branch_name_from_receipt_header():
    boxes = [
        *_line(10, "emart"),
        *_line(40, "이마트 강남점"),
        *_line(80, "상품명", "단가", "수량", "금액"),
    ]

    assert extract_store_name(boxes) == "이마트 강남점"


def test_unknown_store_uses_generic_name():
    boxes = [*_line(10, "영수증"), *_line(50, "상품명", "단가", "수량", "금액")]

    assert extract_store_name(boxes) == "마트"
