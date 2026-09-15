import json
from unittest.mock import MagicMock

import pytest
from fastapi import HTTPException

from app.routers import ocr


def connection(monkeypatch, snapshot):
    conn = MagicMock()
    cur = conn.cursor.return_value
    cur.fetchone.return_value = snapshot
    monkeypatch.setattr(ocr, "get_conn", lambda: conn)
    return conn, cur


def test_snapshot_remains_available_without_inventory(monkeypatch):
    items = [{"original_name": "오이", "quantity": 1, "total_price": 2980}]
    conn, cur = connection(monkeypatch, {"ocr_id": 1, "result_items": json.dumps(items)})
    result = ocr.get_ocr_detail(1, user_id=7)
    assert result["items"] == items
    assert result["source"] == "snapshot"
    assert cur.execute.call_count == 1
    assert cur.execute.call_args.args[1] == (1, 7)
    conn.close.assert_called_once()


def test_old_record_reports_inventory_fallback(monkeypatch):
    _, cur = connection(monkeypatch, {"ocr_id": 1, "result_items": None})
    cur.fetchall.return_value = []
    result = ocr.get_ocr_detail(1, user_id=7)
    assert result["source"] == "inventory"
    assert result["items"] == []
    assert cur.execute.call_args.args[1] == (1, 7)


def test_missing_or_other_users_record_is_not_exposed(monkeypatch):
    conn, cur = connection(monkeypatch, None)
    with pytest.raises(HTTPException) as error:
        ocr.get_ocr_detail(1, user_id=7)
    assert error.value.status_code == 404
    assert cur.execute.call_count == 1
    conn.close.assert_called_once()


def test_empty_snapshot_does_not_fall_back(monkeypatch):
    _, cur = connection(monkeypatch, {"ocr_id": 1, "result_items": "[]"})
    assert ocr.get_ocr_detail(1, user_id=7)["source"] == "snapshot"
    assert cur.execute.call_count == 1


def test_delete_is_scoped_to_owner(monkeypatch):
    conn, cur = connection(monkeypatch, None)
    cur.rowcount = 1
    result = ocr.delete_ocr_history(3, user_id=7)
    assert result == {"deleted": True, "ocr_id": 3}
    sql, parameters = cur.execute.call_args.args
    assert "user_id = %s" in sql
    assert parameters == (3, 7)
    conn.commit.assert_called_once()
    conn.rollback.assert_not_called()


def test_delete_missing_or_other_users_record_rolls_back(monkeypatch):
    conn, cur = connection(monkeypatch, None)
    cur.rowcount = 0
    with pytest.raises(HTTPException) as error:
        ocr.delete_ocr_history(3, user_id=7)
    assert error.value.status_code == 404
    conn.commit.assert_not_called()
    conn.rollback.assert_called_once()
    conn.close.assert_called_once()
