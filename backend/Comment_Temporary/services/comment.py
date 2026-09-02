from repositories.comment_repository import CommentRepository
from schemas.comment import CommentCreate, CommentUpdate


class CommentService:
    """댓글 비즈니스 로직을 담당한다."""

    def __init__(self, db):
        self.repository = CommentRepository(db)

    def get_comments(self, post_id: int) -> list[dict]:
        return self.repository.get_many_by_post(post_id)

    def create_comment(self, post_id: int, data: CommentCreate) -> dict:
        return self.repository.create(post_id, data.user_id, data.content)

    def update_comment(self, comment_id: int, data: CommentUpdate) -> dict:
        return self.repository.update(comment_id, data.content)

    def delete_comment(self, comment_id: int) -> None:
        self.repository.delete(comment_id)


def get_comments(db, post_id: int) -> list[dict]:
    return CommentService(db).get_comments(post_id)


def create_comment(db, post_id: int, data: CommentCreate) -> dict:
    return CommentService(db).create_comment(post_id, data)


def update_comment(db, comment_id: int, data: CommentUpdate) -> dict:
    return CommentService(db).update_comment(comment_id, data)


def delete_comment(db, comment_id: int) -> None:
    CommentService(db).delete_comment(comment_id)
