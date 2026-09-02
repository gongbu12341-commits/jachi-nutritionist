from dataclasses import dataclass
from datetime import datetime


@dataclass
class Comment:
    comment_id: int
    post_id: int
    user_id: int
    content: str
    user_name: str | None = None
    created_at: datetime | None = None
    updated_at: datetime | None = None
