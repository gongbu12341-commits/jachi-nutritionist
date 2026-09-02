from typing import Annotated

from fastapi import APIRouter, Depends, Path, Response, status
from pymysql.connections import Connection

from core.db import get_db
from schemas.comment import CommentCreate, CommentResponse, CommentUpdate
from services import comment as comment_service


router = APIRouter(tags=["comments"])
DbSession = Annotated[Connection, Depends(get_db)]


@router.get(
    "/posts/{post_id}/comments",
    response_model=list[CommentResponse],
)
def get_comments(post_id: int = Path(gt=0), *, db: DbSession):
    """특정 게시글의 댓글 목록 조회 API."""

    return comment_service.get_comments(db, post_id)


@router.post(
    "/posts/{post_id}/comments",
    response_model=CommentResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_comment(data: CommentCreate, db: DbSession, post_id: int = Path(gt=0)):
    """특정 게시글에 댓글을 생성하는 API."""

    return comment_service.create_comment(db, post_id, data)


@router.patch(
    "/comments/{comment_id}",
    response_model=CommentResponse,
)
def update_comment(data: CommentUpdate, db: DbSession, comment_id: int = Path(gt=0)):
    """댓글 내용을 수정하는 API."""

    return comment_service.update_comment(db, comment_id, data)


@router.delete(
    "/comments/{comment_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
def delete_comment(db: DbSession, comment_id: int = Path(gt=0)):
    """댓글을 삭제하고 204 응답을 반환하는 API."""

    comment_service.delete_comment(db, comment_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
