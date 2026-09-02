from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, field_validator


class CommentContentMixin(BaseModel):
    content: str = Field(min_length=1, max_length=500)

    @field_validator("content")
    @classmethod
    def validate_content(cls, value: str) -> str:
        content = value.strip()
        if not content:
            raise ValueError("댓글 내용은 비어 있을 수 없습니다.")
        return content


class CommentCreate(CommentContentMixin):
    """댓글 생성 요청 본문."""

    # 로그인 기능 구현 전까지 user_id를 요청에서 임시로 받는다.
    user_id: int = Field(gt=0)


class CommentUpdate(CommentContentMixin):
    """댓글 수정 요청 본문."""


class CommentResponse(BaseModel):
    """클라이언트에 반환하는 댓글 응답 형식."""

    # dict와 ORM 객체 모두 응답 모델로 변환할 수 있게 한다.
    model_config = ConfigDict(from_attributes=True)

    comment_id: int
    post_id: int
    user_id: int
    user_name: str
    content: str
    created_at: datetime
    updated_at: datetime
