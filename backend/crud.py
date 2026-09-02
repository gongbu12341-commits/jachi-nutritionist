# =========================================================
# DB에 데이터 넣고, 찾고, 바꾸고, 지우는 함수들
# =========================================================

from datetime import datetime
import models
from security import hash_password


def get_user_by_email(db, email):
    all_users = db.query(models.User).all()
    result = None
    for user in all_users:
        if user.user_email == email and user.deleted_at is None:
            result = user
    return result


def get_user_by_id(db, user_id):
    all_users = db.query(models.User).all()
    result = None
    for user in all_users:
        if user.user_id == user_id and user.deleted_at is None:
            result = user
    return result


# 이메일 + 닉네임이 둘 다 일치하는 회원 찾기 (비밀번호 찾기용 본인 확인)
def get_user_by_email_and_name(db, email, name):
    all_users = db.query(models.User).all()
    result = None
    for user in all_users:
        if user.user_email == email and user.user_name == name and user.deleted_at is None:
            result = user
    return result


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