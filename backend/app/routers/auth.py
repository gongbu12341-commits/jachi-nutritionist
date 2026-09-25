# =========================================================
# 로그인 관련 API 8개
# =========================================================

from fastapi import APIRouter, Depends
from fastapi.responses import JSONResponse
from sqlalchemy.orm import Session

from .. import crud, schemas
from ..database import get_db
from ..security import check_password, get_current_user, make_temp_password, make_token

router = APIRouter()


@router.post("/auth/signup")
def signup(payload: schemas.SignupRequest, db: Session = Depends(get_db)):
    existing_user = crud.get_user_by_email_any(db, payload.user_email)
    if existing_user is not None:
        return JSONResponse(status_code=400, content={"error": "이미 가입된 이메일입니다."})
    new_user = crud.create_user(db, payload.user_name, payload.user_email, payload.user_password)
    result = {
        "user_id": new_user.user_id,
        "user_name": new_user.user_name,
        "user_email": new_user.user_email,
        "created_at": str(new_user.created_at),
    }
    return JSONResponse(status_code=201, content=result)


@router.post("/auth/login")
def login(payload: schemas.LoginRequest, db: Session = Depends(get_db)):
    user = crud.get_user_by_email(db, payload.user_email)
    if user is None:
        return JSONResponse(
            status_code=401, content={"error": "이메일 또는 비밀번호가 일치하지 않습니다."}
        )
    password_ok = check_password(payload.user_password, user.user_password)
    if not password_ok:
        return JSONResponse(
            status_code=401, content={"error": "이메일 또는 비밀번호가 일치하지 않습니다."}
        )
    token = make_token(user.user_id)
    return {"token": token}


# 비밀번호 찾기 (이메일 + 닉네임 확인되면 임시 비밀번호 발급)
@router.post("/auth/reset-password")
def reset_password(payload: schemas.ResetPasswordRequest, db: Session = Depends(get_db)):
    user = crud.get_user_by_email_and_name(db, payload.user_email, payload.user_name)
    if user is None:
        return JSONResponse(
            status_code=404, content={"error": "일치하는 회원 정보를 찾을 수 없습니다."}
        )
    temp_password = make_temp_password()
    crud.update_password(db, user, temp_password)
    return {"temp_password": temp_password}


@router.get("/users/{user_id}")
def get_user(user_id: int, current_user=Depends(get_current_user)):
    # 이메일이 포함되므로 본인만 조회할 수 있다.
    if current_user is None:
        return JSONResponse(status_code=401, content={"error": "로그인이 필요합니다."})
    if current_user.user_id != user_id:
        return JSONResponse(status_code=403, content={"error": "본인 정보만 조회할 수 있습니다."})
    result = {
        "user_id": current_user.user_id,
        "user_name": current_user.user_name,
        "user_email": current_user.user_email,
        "created_at": str(current_user.created_at),
    }
    return result


@router.patch("/users/{user_id}")
def update_user(
    user_id: int,
    payload: schemas.UserUpdateRequest,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    if current_user is None:
        return JSONResponse(status_code=401, content={"error": "로그인이 필요합니다."})
    if current_user.user_id != user_id:
        return JSONResponse(status_code=403, content={"error": "본인 정보만 수정할 수 있습니다."})
    if payload.user_email is not None:
        other_user = crud.get_user_by_email(db, payload.user_email)
        if other_user is not None and other_user.user_id != user_id:
            return JSONResponse(status_code=400, content={"error": "이미 사용 중인 이메일입니다."})
    updated_user = crud.update_user(db, current_user, payload.user_name, payload.user_email)
    result = {
        "user_id": updated_user.user_id,
        "user_name": updated_user.user_name,
        "user_email": updated_user.user_email,
        "created_at": str(updated_user.created_at),
    }
    return result


@router.patch("/users/{user_id}/password")
def change_password(
    user_id: int,
    payload: schemas.PasswordUpdateRequest,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    if current_user is None:
        return JSONResponse(status_code=401, content={"error": "로그인이 필요합니다."})
    if current_user.user_id != user_id:
        return JSONResponse(
            status_code=403, content={"error": "본인 비밀번호만 변경할 수 있습니다."}
        )
    password_ok = check_password(payload.current_password, current_user.user_password)
    if not password_ok:
        return JSONResponse(
            status_code=400, content={"error": "현재 비밀번호가 일치하지 않습니다."}
        )
    crud.update_password(db, current_user, payload.new_password)
    return {"message": "비밀번호가 변경되었습니다."}


@router.delete("/users/{user_id}")
def delete_user(
    user_id: int, db: Session = Depends(get_db), current_user=Depends(get_current_user)
):
    if current_user is None:
        return JSONResponse(status_code=401, content={"error": "로그인이 필요합니다."})
    if current_user.user_id != user_id:
        return JSONResponse(status_code=403, content={"error": "본인 계정만 탈퇴할 수 있습니다."})
    crud.delete_user(db, current_user)
    return {"message": "탈퇴가 완료되었습니다."}


@router.post("/auth/logout")
def logout(current_user=Depends(get_current_user)):
    if current_user is None:
        return JSONResponse(status_code=401, content={"error": "로그인이 필요합니다."})
    return {"message": "로그아웃되었습니다."}
