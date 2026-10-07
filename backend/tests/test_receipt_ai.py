import json
from unittest.mock import MagicMock

import pytest
from app import gemini, receipt_ai
from app.routers import ocr
from fastapi import HTTPException
from google.genai import errors

JPEG = b"\xff\xd8fake-jpeg"


def fake_client(monkeypatch, text, finish_reason="STOP"):
    response = MagicMock()
    response.text = text
    response.prompt_feedback = None
    response.candidates = [MagicMock(finish_reason=finish_reason)]
    client = MagicMock()
    client.models.generate_content.return_value = response
    monkeypatch.setattr(gemini, "client", lambda: client)
    return client.models.generate_content


def test_parses_items_and_skips_empty_rows(monkeypatch):
    data = {
        "store_name": " 이마트 성수점 ",
        "items": [
            {
                "name": "양파",
                "quantity": 2,
                "unit_price": 0,
                "total_price": 3000,
                "category": "vegetable",
            },
            {
                "name": " ",
                "quantity": 1,
                "unit_price": 100,
                "total_price": 100,
                "category": "other",
            },
            {"name": "봉투", "quantity": 1, "unit_price": 0, "total_price": 0, "category": "other"},
        ],
    }
    generate = fake_client(monkeypatch, json.dumps(data, ensure_ascii=False))

    result = receipt_ai.parse_receipt_details(JPEG, "image/jpeg")

    assert result == {
        "store_name": "이마트 성수점",
        "items": [
            {"name": "양파", "qty": 2, "unit_price": 1500, "total": 3000, "category": "vegetable"}
        ],
    }
    config = generate.call_args.kwargs["config"]
    assert config.response_mime_type == "application/json"
    assert generate.call_args.kwargs["contents"][0].inline_data.mime_type == "image/jpeg"


def test_truncated_answer_raises(monkeypatch):
    from google.genai import types

    fake_client(monkeypatch, '{"store_name": "마트", "items": [', types.FinishReason.MAX_TOKENS)
    with pytest.raises(ValueError, match="너무 많아"):
        receipt_ai.parse_receipt_details(JPEG, "image/jpeg")


def test_invalid_json_raises(monkeypatch):
    fake_client(monkeypatch, "영수증이 아닙니다")
    with pytest.raises(ValueError):
        receipt_ai.parse_receipt_details(JPEG, "image/jpeg")


@pytest.mark.parametrize(
    ("code", "status"),
    [(400, 503), (429, 429), (404, 503), (500, 502)],
)
def test_gemini_errors_become_http_errors(monkeypatch, code, status):
    message = "API_KEY_INVALID" if code == 400 else "error"
    error_class = errors.ServerError if code >= 500 else errors.ClientError

    def fail(*_):
        raise error_class(code, {"error": {"message": message}})

    monkeypatch.setattr(receipt_ai, "parse_receipt_details", fail)
    with pytest.raises(HTTPException) as error:
        ocr._analyze_with_gemini(JPEG, "image/jpeg")
    assert error.value.status_code == status
