# =========================================================
# DB에 데이터 넣고, 찾고, 바꾸고, 지우는 함수들 (SQLAlchemy ORM)
#   - 조회는 전체 로드 후 파이썬 루프 대신 filter()로 DB에서 직접 거른다.
#   - deleted_at IS NULL 조건으로 탈퇴 회원은 제외한다.
# =========================================================

from datetime import datetime
from . import models
from .security import hash_password


def get_user_by_email(db, email):
    return (
        db.query(models.User)
        .filter(models.User.user_email == email, models.User.deleted_at.is_(None))
        .first()
    )


def get_user_by_email_any(db, email):
    """탈퇴(deleted_at) 여부와 무관하게 해당 이메일의 회원을 찾는다.
    회원가입 중복 체크용 — user_email이 DB에서 unique라 탈퇴 계정과도 충돌하기 때문."""
    return (
        db.query(models.User)
        .filter(models.User.user_email == email)
        .first()
    )


def get_user_by_id(db, user_id):
    return (
        db.query(models.User)
        .filter(models.User.user_id == user_id, models.User.deleted_at.is_(None))
        .first()
    )


# 이메일 + 닉네임이 둘 다 일치하는 회원 찾기 (비밀번호 찾기용 본인 확인)
def get_user_by_email_and_name(db, email, name):
    return (
        db.query(models.User)
        .filter(
            models.User.user_email == email,
            models.User.user_name == name,
            models.User.deleted_at.is_(None),
        )
        .first()
    )


def create_user(db, user_name, user_email, user_password):
    new_user = models.User(
        user_name=user_name,
        user_email=user_email,
        user_password=hash_password(user_password),
    )
    db.add(new_user)
    db.commit()
    db.refresh(new_user)
    return new_user


def update_user(db, user, new_name, new_email):
    if new_name is not None:
        user.user_name = new_name
    if new_email is not None:
        user.user_email = new_email
    db.commit()
    db.refresh(user)
    return user


def delete_user(db, user):
    user.deleted_at = datetime.utcnow()
    db.commit()
    return user


def update_password(db, user, new_password):
    user.user_password = hash_password(new_password)
    db.commit()
    return user
