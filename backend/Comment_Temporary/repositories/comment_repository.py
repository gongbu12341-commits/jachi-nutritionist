from fastapi import HTTPException, status
from pymysql import MySQLError
from pymysql.err import IntegrityError


class CommentRepository:
    """Comment 테이블의 순수 SQL CRUD를 담당한다."""

    def __init__(self, db):
        self.db = db

    def get_many_by_post(self, post_id: int) -> list[dict]:
        self._ensure_exists("Post", "post_id", post_id, "게시글을 찾을 수 없습니다.")
        with self.db.cursor() as cursor:
            cursor.execute(
                """
                SELECT c.comment_id, c.post_id, c.user_id, u.user_name,
                       c.content, c.created_at, c.updated_at
                FROM Comment AS c
                JOIN User AS u ON u.user_id = c.user_id
                WHERE c.post_id = %s
                ORDER BY c.created_at DESC, c.comment_id DESC
                """,
                (post_id,),
            )
            return cursor.fetchall()

    def get_by_id(self, comment_id: int) -> dict:
        with self.db.cursor() as cursor:
            cursor.execute(
                """
                SELECT c.comment_id, c.post_id, c.user_id, u.user_name,
                       c.content, c.created_at, c.updated_at
                FROM Comment AS c
                JOIN User AS u ON u.user_id = c.user_id
                WHERE c.comment_id = %s
                """,
                (comment_id,),
            )
            comment = cursor.fetchone()

        if comment is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="댓글을 찾을 수 없습니다.",
            )
        return comment

    def create(self, post_id: int, user_id: int, content: str) -> dict:
        try:
            with self.db.cursor() as cursor:
                cursor.execute(
                    """
                    INSERT INTO Comment (post_id, user_id, content)
                    VALUES (%s, %s, %s)
                    """,
                    (post_id, user_id, content),
                )
                comment_id = cursor.lastrowid
                self.db.commit()
        except IntegrityError as exc:
            self.db.rollback()
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="존재하지 않는 게시글 또는 사용자입니다.",
            ) from exc
        except MySQLError:
            self.db.rollback()
            raise

        return self.get_by_id(comment_id)

    def update(self, comment_id: int, content: str) -> dict:
        self.get_by_id(comment_id)

        try:
            with self.db.cursor() as cursor:
                cursor.execute(
                    """
                    UPDATE Comment
                    SET content = %s, updated_at = NOW()
                    WHERE comment_id = %s
                    """,
                    (content, comment_id),
                )
            self.db.commit()
        except MySQLError:
            self.db.rollback()
            raise

        return self.get_by_id(comment_id)

    def delete(self, comment_id: int) -> None:
        self.get_by_id(comment_id)

        try:
            with self.db.cursor() as cursor:
                cursor.execute("DELETE FROM Comment WHERE comment_id = %s", (comment_id,))
            self.db.commit()
        except MySQLError:
            self.db.rollback()
            raise

    def _ensure_exists(
        self,
        table: str,
        id_column: str,
        value: int,
        detail: str,
    ) -> None:
        # 테이블명과 컬럼명은 외부 입력이 아닌 내부 상수로만 전달한다.
        with self.db.cursor() as cursor:
            cursor.execute(
                f"SELECT 1 FROM {table} WHERE {id_column} = %s LIMIT 1",
                (value,),
            )
            exists = cursor.fetchone()

        if exists is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=detail)
