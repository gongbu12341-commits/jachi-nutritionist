import json
import os
from datetime import datetime

from fastapi import Depends, FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import OAuth2PasswordBearer
from pydantic import BaseModel

from .database import Base, engine, get_conn, get_db
from .levels import exp_sql, level_of
from .routers import cookwave
from .routers import auth, budget, chat, inventory, levels, ocr
from .security import get_current_user

# ORM 모델(User) 테이블을 보완한다. 전체 스키마는 db SQL로 먼저 생성해야 한다.
try:
    Base.metadata.create_all(bind=engine)
except Exception as e:
    print(f"[경고] DB 초기화(create_all) 실패 - MySQL이 실행 중인지 확인하세요: {e}")

app = FastAPI(
    title="자취생 영양사 API",
    description="자취생을 위한 식단 및 영양 관리 서비스 백엔드 API입니다.",
    version="1.0.0",
)

allowed_origins = [
    origin.strip()
    for origin in os.getenv("ALLOWED_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173").split(
        ","
    )
    if origin.strip()
]

# 자격 증명 요청은 명시적으로 허용한 프론트엔드 출처에서만 받는다.
app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router, prefix="/api")
app.include_router(inventory.router, prefix="/api")
app.include_router(ocr.router, prefix="/api")
app.include_router(levels.router, prefix="/api")
app.include_router(chat.router, prefix="/api")
app.include_router(cookwave.router, prefix="/api")
app.include_router(budget.router, prefix="/api")


# 상태 확인 엔드포인트
@app.get("/")
def read_root():
    return {"message": "자취생 영양사 백엔드 서버가 정상적으로 실행 중입니다! 🚀"}


# 게시판 요청/응답 모델
# 이 분류의 글은 레시피 정보(재료·비용·칼로리·조리 순서)를 저장하지 않는다.
FREE_BOARD = "자유게시판"


class RecipeIngredient(BaseModel):
    """레시피 재료 한 줄 (재료명 + 분량)"""

    name: str
    amount: str = ""


class RecipeDetail(BaseModel):
    """레시피 글의 상세 정보. Post.recipe_detail(JSON) 컬럼에 저장한다."""

    cook_time: int | None = None  # 조리 시간(분)
    servings: int | None = None  # 몇 인분
    ingredients: list[RecipeIngredient] = []
    steps: list[str] = []  # 조리 순서
    tools: list[str] = []  # 필요한 도구


class PostCreate(BaseModel):
    """게시글 작성(POST /posts)·수정(PATCH /posts/{id}) 요청 body 형태"""

    category_name: str
    title: str
    content: str
    ingredients: list[str] | None = None  # 재료 태그 목록
    calories: int | None = None  # 예상 칼로리(kcal)
    recipe_price: int | None = None
    image_url: str | None = None
    recipe_detail: RecipeDetail | None = None


class PostUpdate(PostCreate):
    """게시글 수정(PATCH /posts/{post_id}) 요청 body. 작성과 같은 항목을 모두 보낸다."""


class PostListItem(BaseModel):
    """게시글 목록(GET /posts)에서 게시글 1개를 표현하는 형태"""

    post_id: int
    user_id: int  # 작성자 회원 번호. 프론트에서 본인 글 여부를 판별한다.
    category_name: str
    title: str
    author_name: str
    author_level: int = 1  # 작성자 레벨(1~5)
    created_at: str
    view_count: int
    like_count: int
    avg_star: float
    rating_count: int
    ingredients: list[str] | None = None  # 재료 태그 목록
    calories: int | None = None  # 예상 칼로리(kcal)
    recipe_price: int | None
    image_url: str | None
    recipe_detail: RecipeDetail | None = None
    is_hot: bool
    comment_count: int  # DB에 저장된 실제 댓글 개수


class CommentCreate(BaseModel):
    """댓글 작성(POST /posts/{post_id}/comments) 요청 body 형태"""

    content: str


class CommentUpdate(BaseModel):
    """댓글 수정(PATCH /comments/{comment_id}) 요청 body 형태"""

    content: str


class CommentResponse(BaseModel):
    """댓글 조회/작성 응답에서 댓글 1개를 표현하는 형태"""

    comment_id: int
    user_id: int
    user_name: str
    user_level: int = 1  # 댓글 작성자 레벨(1~5)
    content: str
    created_at: str


class PostDetail(PostListItem):
    """게시글 상세(GET /posts/{post_id})에서 사용하는 형태"""

    content: str
    liked: bool
    my_star: int
    comments: list[CommentResponse]


class LikeResponse(BaseModel):
    """좋아요 토글(POST /posts/{post_id}/like) 응답 형태"""

    liked: bool
    like_count: int


class RatingRequest(BaseModel):
    """별점 등록(PUT /posts/{post_id}/rating) 요청 body 형태"""

    star: int


class RatingResponse(BaseModel):
    """별점 등록/취소 응답 형태 (avg_star, rating_count가 다시 계산되어 내려감)"""

    avg_star: float
    rating_count: int
    my_star: int


# 게시글과 댓글을 MySQL에서 읽는다. 서버를 다시 켜도 내용이 남는다.
# 개수를 따로 계산하면 좋아요와 댓글이 여러 개여도 중복해서 세지 않는다.
POST_SELECT = f"""
    SELECT p.post_id, p.user_id, c.name AS category_name, p.title, p.content,
           u.user_name AS author_name, {exp_sql("p.user_id")} AS author_exp,
           p.created_at, p.view_count,
           p.recipe_price, p.image_url, p.ingredients, p.calories, p.recipe_detail,
           (SELECT COUNT(*) FROM Post_like l
            WHERE l.post_id = p.post_id) AS like_count,
           (SELECT COALESCE(AVG(r.star), 0) FROM Post_rating r
            WHERE r.post_id = p.post_id) AS avg_star,
           (SELECT COUNT(*) FROM Post_rating r
            WHERE r.post_id = p.post_id) AS rating_count,
           (SELECT COUNT(*) FROM Comment cm
            WHERE cm.post_id = p.post_id) AS comment_count
    FROM Post p
    JOIN Category c ON c.category_id = p.category_id
    JOIN User u ON u.user_id = p.user_id
"""


# 댓글도 작성자 이름과 레벨을 함께 읽는다.
COMMENT_SELECT = f"""
    SELECT cm.comment_id, cm.user_id, u.user_name, cm.content, cm.created_at,
           {exp_sql("cm.user_id")} AS user_exp
    FROM Comment cm
    JOIN User u ON u.user_id = cm.user_id
"""


# 조회는 로그인 없이도 가능하고, 작성할 때는 로그인을 확인한다.
optional_oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/auth/login", auto_error=False)


# 좋아요 개수가 100 이상이면 "인기글" 등록
HOT_THRESHOLD = 100


# 필요한 헬퍼 함수들
def _find_post(post_id: int, cur, user_id: int | None = None) -> dict:
    """post_id로 게시글을 찾아서 반환. 없으면 404 에러를 발생시킴."""
    cur.execute(POST_SELECT + " WHERE p.post_id = %s", (post_id,))
    post = cur.fetchone()
    if post is None:
        raise HTTPException(status_code=404, detail="게시글을 찾을 수 없습니다.")

    post["_liked"] = False
    post["_my_star"] = 0
    if user_id is not None:
        cur.execute(
            "SELECT user_id FROM Post_like WHERE post_id = %s AND user_id = %s", (post_id, user_id)
        )
        post["_liked"] = cur.fetchone() is not None
        cur.execute(
            "SELECT star FROM Post_rating WHERE post_id = %s AND user_id = %s", (post_id, user_id)
        )
        rating = cur.fetchone()
        if rating is not None:
            post["_my_star"] = rating["star"]
    return post


def _avg_star(post: dict) -> float:
    """DB에서 구한 별점 평균을 소수 첫째 자리까지 표시한다."""
    return round(float(post["avg_star"] or 0), 1)


def _parse_ingredients(value) -> list[str] | None:
    """DB의 JSON 컬럼(문자열/None)을 파이썬 리스트로 변환한다."""
    if value is None:
        return None
    if isinstance(value, (list, tuple)):
        return list(value)
    try:
        parsed = json.loads(value)
        return parsed if isinstance(parsed, list) else None
    except (ValueError, TypeError):
        return None


def _parse_recipe_detail(value) -> dict | None:
    """DB의 recipe_detail JSON 컬럼을 dict로 변환한다. 형식이 깨졌으면 없는 것으로 본다."""
    if value is None:
        return None
    if isinstance(value, dict):
        return value
    try:
        parsed = json.loads(value)
        return parsed if isinstance(parsed, dict) else None
    except (ValueError, TypeError):
        return None


def _clean_post(payload: PostCreate) -> dict:
    """작성·수정 요청을 검사하고 DB에 넣을 값으로 정리한다.

    자유게시판 글은 재료·비용·칼로리·레시피 상세를 모두 비운다.
    레시피 상세에 재료가 있으면 재료명만 뽑아 ingredients(식재료함 매칭용)에도 넣는다.
    """
    # 제목·본문·이미지·비용·칼로리·재료 태그 규칙은 _clean_post_payload와 같다.
    title, content, ingredients = _clean_post_payload(payload)
    image_url = (payload.image_url or "").strip() or None

    cleaned = {
        "title": title,
        "content": content,
        "image_url": image_url,
        "recipe_price": None,
        "calories": None,
        "ingredients": None,
        "recipe_detail": None,
    }
    if payload.category_name == FREE_BOARD:
        return cleaned

    cleaned["recipe_price"] = payload.recipe_price
    cleaned["calories"] = payload.calories

    names = ingredients or []
    detail = payload.recipe_detail
    if detail is not None:
        if detail.cook_time is not None and not (0 <= detail.cook_time <= 1440):
            raise HTTPException(
                status_code=400,
                detail="조리 시간은 0분에서 1440분 사이로 입력해 주세요.",
            )
        if detail.servings is not None and not (1 <= detail.servings <= 20):
            raise HTTPException(status_code=400, detail="인분은 1에서 20 사이로 입력해 주세요.")
        items = [
            {"name": i.name.strip(), "amount": i.amount.strip()}
            for i in detail.ingredients
            if i.name and i.name.strip()
        ]
        if any(len(i["amount"]) > 20 for i in items):
            raise HTTPException(status_code=400, detail="재료 분량은 20자 이하로 입력해 주세요.")
        steps = [s.strip() for s in detail.steps if s and s.strip()]
        if len(steps) > 30:
            raise HTTPException(
                status_code=400,
                detail="조리 순서는 최대 30단계까지 넣을 수 있습니다.",
            )
        if any(len(s) > 500 for s in steps):
            raise HTTPException(
                status_code=400,
                detail="조리 순서 한 단계는 500자 이하로 입력해 주세요.",
            )
        tools = [t.strip() for t in detail.tools if t and t.strip()]
        if len(tools) > 15 or any(len(t) > 20 for t in tools):
            raise HTTPException(
                status_code=400,
                detail="도구는 15개까지, 각 20자 이하로 입력해 주세요.",
            )
        if items:
            names = [i["name"] for i in items]
        cleaned["recipe_detail"] = {
            "cook_time": detail.cook_time,
            "servings": detail.servings,
            "ingredients": items,
            "steps": steps,
            "tools": tools,
        }

    # 레시피 상세에서 뽑은 재료명도 재료 태그와 같은 제한(최대 30개, 각 20자)을 적용한다.
    if len(names) > 30:
        raise HTTPException(status_code=400, detail="재료는 최대 30개까지 넣을 수 있습니다.")
    if any(len(i) > 20 for i in names):
        raise HTTPException(status_code=400, detail="재료 이름은 20자 이하로 입력해 주세요.")
    cleaned["ingredients"] = names or None
    return cleaned


def _json_or_none(value):
    return json.dumps(value, ensure_ascii=False) if value else None


def _to_list_item(post: dict) -> dict:
    """내부 저장 형태(dict) -> PostListItem 응답 형태로 변환"""
    return {
        "post_id": post["post_id"],
        "user_id": post["user_id"],
        "category_name": post["category_name"],
        "title": post["title"],
        "author_name": post["author_name"],
        "author_level": level_of(post.get("author_exp")),
        "created_at": _date_text(post["created_at"]),
        "view_count": post["view_count"],
        "like_count": post["like_count"],
        "avg_star": _avg_star(post),
        "rating_count": post["rating_count"],
        "ingredients": _parse_ingredients(post.get("ingredients")),
        "calories": post.get("calories"),
        "recipe_price": post["recipe_price"],
        "image_url": post["image_url"],
        "recipe_detail": _parse_recipe_detail(post.get("recipe_detail")),
        "is_hot": post["like_count"] >= HOT_THRESHOLD,
        "comment_count": post["comment_count"],
    }


def _to_detail(post: dict, comments: list[dict] | None = None) -> dict:
    """내부 저장 형태(dict) -> PostDetail 응답 형태로 변환 (목록용 정보 + 본문/좋아요/별점 상태)"""
    return {
        **_to_list_item(post),
        "content": post["content"] or "",
        "liked": post["_liked"],
        "my_star": post["_my_star"],
        "comments": comments if comments is not None else [],
    }


def _date_text(value) -> str:
    """DB 날짜를 프론트엔드에서 읽을 수 있는 문자열로 바꾼다."""
    if isinstance(value, datetime):
        return value.isoformat()
    return str(value)


def _optional_user(token: str | None = Depends(optional_oauth2_scheme), db=Depends(get_db)):
    """토큰이 없으면 비회원 조회, 토큰이 있으면 기존 로그인 함수로 확인한다."""
    if token is None:
        return None
    try:
        user = get_current_user(token=token, db=db)
    except (ValueError, TypeError):
        user = None
    if user is None:
        raise HTTPException(
            status_code=401, detail="다시 로그인해 주세요.", headers={"WWW-Authenticate": "Bearer"}
        )
    return user


def _login_user(user=Depends(_optional_user)):
    """글과 댓글을 쓰거나 좋아요/별점을 바꿀 때 로그인한 회원이 필요하다."""
    if user is None:
        raise HTTPException(
            status_code=401, detail="로그인이 필요합니다.", headers={"WWW-Authenticate": "Bearer"}
        )
    return user


def _lock_post(post_id: int, cur):
    """같은 글의 저장 요청은 순서대로 처리하고, 없는 글이면 404를 보낸다."""
    cur.execute("SELECT post_id FROM Post WHERE post_id = %s FOR UPDATE", (post_id,))
    if cur.fetchone() is None:
        raise HTTPException(status_code=404, detail="게시글을 찾을 수 없습니다.")


def _lock_own_post(post_id: int, cur, user_id: int, action: str):
    """본인 글일 때만 수정·삭제하도록 확인하고, 같은 글의 요청은 순서대로 처리한다."""
    cur.execute("SELECT user_id FROM Post WHERE post_id = %s FOR UPDATE", (post_id,))
    post = cur.fetchone()
    if post is None:
        raise HTTPException(status_code=404, detail="게시글을 찾을 수 없습니다.")
    if post["user_id"] != user_id:
        raise HTTPException(
            status_code=403, detail=f"본인이 작성한 게시글만 {action}할 수 있습니다."
        )


def _get_comments(post_id: int, cur) -> list[dict]:
    """댓글을 작성 순서대로 가져온다. 이름은 회원 테이블에서 읽는다."""
    cur.execute(
        COMMENT_SELECT + " WHERE cm.post_id = %s ORDER BY cm.created_at ASC, cm.comment_id ASC",
        (post_id,),
    )
    return [_clean_comment(comment) for comment in cur.fetchall()]


def _clean_comment(comment: dict) -> dict:
    """DB 댓글 행을 응답 형태로 바꾼다. (작성 시각 문자열화, 경험치 → 레벨)"""
    comment["created_at"] = _date_text(comment["created_at"])
    comment["user_level"] = level_of(comment.pop("user_exp", 0))
    return comment


def _clean_post_payload(payload) -> tuple[str, str, list[str] | None]:
    """글 작성과 수정이 같은 입력 규칙을 쓰도록 검증과 정리를 한곳에 모은다."""
    title = payload.title.strip()
    content = payload.content.strip()
    if not title or len(title) > 45:
        raise HTTPException(status_code=400, detail="제목은 1자에서 45자 사이로 입력해 주세요.")
    if not content or len(content.encode("utf-8")) > 65535:
        raise HTTPException(status_code=400, detail="본문이 비어 있거나 너무 깁니다.")
    if payload.image_url is not None and len(payload.image_url) > 255:
        raise HTTPException(status_code=400, detail="이미지 주소는 255자 이하로 입력해 주세요.")
    if payload.recipe_price is not None and not (0 <= payload.recipe_price <= 2147483647):
        raise HTTPException(status_code=400, detail="예상 비용을 올바르게 입력해 주세요.")
    if payload.calories is not None and not (0 <= payload.calories <= 2147483647):
        raise HTTPException(status_code=400, detail="예상 칼로리를 올바르게 입력해 주세요.")
    # 재료 태그: 빈 값 제거 + 공백 정리. 최대 30개, 각 20자로 제한.
    ingredients = None
    if payload.ingredients:
        cleaned = [i.strip() for i in payload.ingredients if i and i.strip()]
        if len(cleaned) > 30:
            raise HTTPException(status_code=400, detail="재료는 최대 30개까지 넣을 수 있습니다.")
        if any(len(i) > 20 for i in cleaned):
            raise HTTPException(status_code=400, detail="재료 이름은 20자 이하로 입력해 주세요.")
        ingredients = cleaned or None
    return title, content, ingredients


# 게시판 목록
@app.get("/posts", response_model=list[PostListItem])
def get_posts():
    conn = get_conn()
    cur = conn.cursor(dictionary=True)
    try:
        cur.execute(POST_SELECT + " ORDER BY p.created_at DESC, p.post_id DESC")
        posts = cur.fetchall()
        return [_to_list_item(post) for post in posts]
    finally:
        cur.close()
        conn.close()


# 게시판 상세
@app.get("/posts/{post_id}", response_model=PostDetail)
def get_post(post_id: int, user=Depends(_optional_user)):
    conn = get_conn()
    cur = conn.cursor(dictionary=True)
    try:
        _lock_post(post_id, cur)
        cur.execute("UPDATE Post SET view_count = view_count + 1 WHERE post_id = %s", (post_id,))
        user_id = user.user_id if user is not None else None
        post = _find_post(post_id, cur, user_id)
        comments = _get_comments(post_id, cur)
        result = _to_detail(post, comments)
        conn.commit()
        return result
    except Exception:
        conn.rollback()
        raise
    finally:
        cur.close()
        conn.close()


# 게시글 작성
@app.post("/posts", response_model=PostDetail, status_code=201)
def create_post(payload: PostCreate, user=Depends(_login_user)):
    cleaned = _clean_post(payload)

    conn = get_conn()
    cur = conn.cursor(dictionary=True)
    try:
        # 카테고리 번호를 정해 놓지 않고 실제 DB에서 이름으로 찾는다.
        cur.execute("SELECT category_id FROM Category WHERE name = %s", (payload.category_name,))
        category = cur.fetchone()
        if category is None:
            raise HTTPException(status_code=400, detail="등록되지 않은 카테고리입니다.")
        cur.execute(
            """
            INSERT INTO Post (user_id, category_id, title, content, recipe_price,
                              image_url, ingredients, calories, recipe_detail)
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s)
        """,
            (
                user.user_id,
                category["category_id"],
                cleaned["title"],
                cleaned["content"],
                cleaned["recipe_price"],
                cleaned["image_url"],
                _json_or_none(cleaned["ingredients"]),
                cleaned["calories"],
                _json_or_none(cleaned["recipe_detail"]),
            ),
        )
        post = _find_post(cur.lastrowid, cur, user.user_id)
        result = _to_detail(post)
        conn.commit()
        return result
    except Exception:
        conn.rollback()
        raise
    finally:
        cur.close()
        conn.close()


# 게시글 수정 (작성자 본인만)
@app.patch("/posts/{post_id}", response_model=PostDetail)
def update_post(post_id: int, payload: PostUpdate, user=Depends(_login_user)):
    cleaned = _clean_post(payload)

    conn = get_conn()
    cur = conn.cursor(dictionary=True)
    try:
        _lock_own_post(post_id, cur, user.user_id, "수정")
        cur.execute("SELECT category_id FROM Category WHERE name = %s", (payload.category_name,))
        category = cur.fetchone()
        if category is None:
            raise HTTPException(status_code=400, detail="등록되지 않은 카테고리입니다.")
        cur.execute(
            """
            UPDATE Post
            SET category_id = %s, title = %s, content = %s, recipe_price = %s,
                image_url = %s, ingredients = %s, calories = %s, recipe_detail = %s
            WHERE post_id = %s
        """,
            (
                category["category_id"],
                cleaned["title"],
                cleaned["content"],
                cleaned["recipe_price"],
                cleaned["image_url"],
                _json_or_none(cleaned["ingredients"]),
                cleaned["calories"],
                _json_or_none(cleaned["recipe_detail"]),
                post_id,
            ),
        )
        # 수정으로 조회수가 늘지 않도록 _find_post만 사용한다.
        post = _find_post(post_id, cur, user.user_id)
        result = _to_detail(post, _get_comments(post_id, cur))
        conn.commit()
        return result
    except Exception:
        conn.rollback()
        raise
    finally:
        cur.close()
        conn.close()


# 게시글 삭제. 댓글·좋아요·별점은 FK의 ON DELETE CASCADE로 함께 정리된다.
@app.delete("/posts/{post_id}")
def delete_post(post_id: int, user=Depends(_login_user)):
    conn = get_conn()
    cur = conn.cursor(dictionary=True)
    try:
        _lock_own_post(post_id, cur, user.user_id, "삭제")
        cur.execute("DELETE FROM Post WHERE post_id = %s", (post_id,))
        conn.commit()
        return {"deleted": True, "post_id": post_id}
    except Exception:
        conn.rollback()
        raise
    finally:
        cur.close()
        conn.close()


# "좋아요" 토글
@app.post("/posts/{post_id}/like", response_model=LikeResponse)
def toggle_like(post_id: int, user=Depends(_login_user)):
    conn = get_conn()
    cur = conn.cursor(dictionary=True)
    try:
        _lock_post(post_id, cur)
        cur.execute(
            "SELECT user_id FROM Post_like WHERE post_id = %s AND user_id = %s",
            (post_id, user.user_id),
        )
        liked = cur.fetchone() is not None
        if liked:
            cur.execute(
                "DELETE FROM Post_like WHERE post_id = %s AND user_id = %s", (post_id, user.user_id)
            )
        else:
            cur.execute(
                "INSERT INTO Post_like (post_id, user_id) VALUES (%s, %s)", (post_id, user.user_id)
            )
        post = _find_post(post_id, cur, user.user_id)
        result = {"liked": post["_liked"], "like_count": post["like_count"]}
        conn.commit()
        return result
    except Exception:
        conn.rollback()
        raise
    finally:
        cur.close()
        conn.close()


# 별점 등록, 수정
@app.put("/posts/{post_id}/rating", response_model=RatingResponse)
def rate_post(post_id: int, payload: RatingRequest, user=Depends(_login_user)):
    if not (1 <= payload.star <= 5):
        raise HTTPException(status_code=400, detail="별점은 1점에서 5점 사이여야 합니다.")

    conn = get_conn()
    cur = conn.cursor(dictionary=True)
    try:
        _lock_post(post_id, cur)
        cur.execute(
            """
            INSERT INTO Post_rating (post_id, user_id, star) VALUES (%s, %s, %s)
            ON DUPLICATE KEY UPDATE star = %s
        """,
            (post_id, user.user_id, payload.star, payload.star),
        )
        post = _find_post(post_id, cur, user.user_id)
        result = {
            "avg_star": _avg_star(post),
            "rating_count": post["rating_count"],
            "my_star": post["_my_star"],
        }
        conn.commit()
        return result
    except Exception:
        conn.rollback()
        raise
    finally:
        cur.close()
        conn.close()


# 별점 취소
@app.delete("/posts/{post_id}/rating", response_model=RatingResponse)
def unrate_post(post_id: int, user=Depends(_login_user)):
    conn = get_conn()
    cur = conn.cursor(dictionary=True)
    try:
        _lock_post(post_id, cur)
        cur.execute(
            "DELETE FROM Post_rating WHERE post_id = %s AND user_id = %s", (post_id, user.user_id)
        )
        post = _find_post(post_id, cur, user.user_id)
        result = {
            "avg_star": _avg_star(post),
            "rating_count": post["rating_count"],
            "my_star": 0,
        }
        conn.commit()
        return result
    except Exception:
        conn.rollback()
        raise
    finally:
        cur.close()
        conn.close()


# 댓글 목록 조회
@app.get("/posts/{post_id}/comments", response_model=list[CommentResponse])
def get_comments(post_id: int):
    conn = get_conn()
    cur = conn.cursor(dictionary=True)
    try:
        _find_post(post_id, cur)
        return _get_comments(post_id, cur)
    finally:
        cur.close()
        conn.close()


# 댓글 작성
@app.post("/posts/{post_id}/comments", response_model=CommentResponse, status_code=201)
def create_comment(post_id: int, payload: CommentCreate, user=Depends(_login_user)):
    content = payload.content.strip()
    if not content or len(content) > 500:
        raise HTTPException(status_code=400, detail="댓글은 1자에서 500자 사이로 입력해 주세요.")

    conn = get_conn()
    cur = conn.cursor(dictionary=True)
    try:
        _lock_post(post_id, cur)
        cur.execute(
            "INSERT INTO Comment (post_id, user_id, content) VALUES (%s, %s, %s)",
            (post_id, user.user_id, content),
        )
        comment_id = cur.lastrowid
        cur.execute(COMMENT_SELECT + " WHERE cm.comment_id = %s", (comment_id,))
        comment = _clean_comment(cur.fetchone())
        conn.commit()
        return comment
    except Exception:
        # 저장 중 오류가 나면 이번 요청의 변경 내용을 취소한다.
        conn.rollback()
        raise
    finally:
        cur.close()
        conn.close()


# 댓글 수정
@app.patch("/comments/{comment_id}", response_model=CommentResponse)
def update_comment(comment_id: int, payload: CommentUpdate, user=Depends(_login_user)):
    content = payload.content.strip()
    if not content or len(content) > 500:
        raise HTTPException(status_code=400, detail="댓글은 1자에서 500자 사이로 입력해 주세요.")

    conn = get_conn()
    cur = conn.cursor(dictionary=True)
    try:
        cur.execute("SELECT user_id FROM Comment WHERE comment_id = %s FOR UPDATE", (comment_id,))
        comment = cur.fetchone()
        if comment is None:
            raise HTTPException(status_code=404, detail="댓글을 찾을 수 없습니다.")
        if comment["user_id"] != user.user_id:
            raise HTTPException(status_code=403, detail="본인이 작성한 댓글만 수정할 수 있습니다.")

        cur.execute("UPDATE Comment SET content = %s WHERE comment_id = %s", (content, comment_id))
        cur.execute(COMMENT_SELECT + " WHERE cm.comment_id = %s", (comment_id,))
        updated_comment = _clean_comment(cur.fetchone())
        conn.commit()
        return updated_comment
    except Exception:
        conn.rollback()
        raise
    finally:
        cur.close()
        conn.close()


# 댓글 삭제
@app.delete("/comments/{comment_id}")
def delete_comment(comment_id: int, user=Depends(_login_user)):
    conn = get_conn()
    cur = conn.cursor(dictionary=True)
    try:
        cur.execute("SELECT user_id FROM Comment WHERE comment_id = %s FOR UPDATE", (comment_id,))
        comment = cur.fetchone()
        if comment is None:
            raise HTTPException(status_code=404, detail="댓글을 찾을 수 없습니다.")
        if comment["user_id"] != user.user_id:
            raise HTTPException(status_code=403, detail="본인이 작성한 댓글만 삭제할 수 있습니다.")

        cur.execute("DELETE FROM Comment WHERE comment_id = %s", (comment_id,))
        conn.commit()
        return {"deleted": True, "comment_id": comment_id}
    except Exception:
        conn.rollback()
        raise
    finally:
        cur.close()
        conn.close()
