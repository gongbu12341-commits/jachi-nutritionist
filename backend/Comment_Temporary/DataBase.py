"""Legacy compatibility layer.

새 구조는 core/db.py 에서 DB 연결을 관리한다.
기존 import 경로를 유지하기 위해 get_db만 재내보낸다.
"""

from core.db import get_db

__all__ = ["get_db"]
