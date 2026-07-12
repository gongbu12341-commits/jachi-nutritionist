// =========================================================
// 💡 API 레이어 (FastAPI 연동 준비)
//
//  지금은 mockData를 반환하지만, 함수 시그니처와 응답 형태는
//  FastAPI + MySQL 스키마 기준으로 맞춰져 있습니다.
//  백엔드가 준비되면 각 함수 내부만 fetch로 바꾸면 됩니다.
//  (각 함수 위 주석에 대응되는 엔드포인트 예시를 적어두었습니다)
// =========================================================

import { mockPosts, mockOcrItems } from './mockData';

// 백엔드 주소 (배포 시 환경변수로 분리 추천: import.meta.env.VITE_API_URL)
export const API_BASE = 'http://localhost:8000';

// 네트워크 지연 흉내 (mock 전용, fetch 전환 시 삭제)
const sleep = (ms = 300) => new Promise((res) => setTimeout(res, ms));

// mock 전용 인메모리 DB (새로고침하면 초기화됩니다)
let posts = JSON.parse(JSON.stringify(mockPosts));
let nextPostId = 100;
let nextCommentId = 1000;

// 💡 is_hot은 DB 컬럼이 아니라 계산 필드입니다 (좋아요 100개 이상).
//    백엔드에서 내려줘도 되고, 지금처럼 프론트에서 계산해도 됩니다.
const HOT_THRESHOLD = 100;
const withComputed = (post) => ({
  ...post,
  is_hot: post.like_count >= HOT_THRESHOLD,
  comment_count: post.comments?.length ?? post.comment_count ?? 0,
});

// ---------------------------------------------------------
// 🔐 인증 (User 테이블: user_email UNIQUE, user_name, user_password)
// ---------------------------------------------------------

const USERS_KEY = 'jachi_users';
const SESSION_KEY = 'jachi_session';

const loadUsers = () => JSON.parse(localStorage.getItem(USERS_KEY) || '[]');
const saveUsers = (users) => localStorage.setItem(USERS_KEY, JSON.stringify(users));

// POST /auth/signup
export async function signup({ user_name, user_email, user_password }) {
  await sleep();
  const users = loadUsers();

  // 스키마의 UNIQUE KEY uq_user_email 과 동일한 검증
  if (users.some((u) => u.user_email === user_email)) {
    throw new Error('이미 가입된 이메일입니다.');
  }

  const newUser = {
    user_id: users.length + 1,
    user_name,
    user_email,
    user_password, // ⚠️ 실제 백엔드에서는 해시 저장 (프론트 mock이라 평문)
  };
  users.push(newUser);
  saveUsers(users);

  return { user_id: newUser.user_id, user_name, user_email };
}

// POST /auth/login
export async function login({ user_email, user_password }) {
  await sleep();
  const users = loadUsers();
  const user = users.find(
    (u) => u.user_email === user_email && u.user_password === user_password
  );

  if (!user) {
    if (!users.some((u) => u.user_email === user_email)) {
      throw new Error('가입된 회원 정보가 없습니다. 회원가입을 먼저 진행해주세요.');
    }
    throw new Error('이메일 또는 비밀번호가 일치하지 않습니다.');
  }

  const session = { user_id: user.user_id, user_name: user.user_name, user_email: user.user_email };
  localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  return session;
}

// POST /auth/reset-password
export async function resetPassword({ user_email, user_name }) {
  await sleep();
  const users = loadUsers();
  const user = users.find((u) => u.user_email === user_email && u.user_name === user_name);
  if (!user) throw new Error('일치하는 회원 정보를 찾을 수 없습니다.');

  const tempPassword = '123456';
  user.user_password = tempPassword;
  saveUsers(users);
  return { temp_password: tempPassword };
}

export function logout() {
  localStorage.removeItem(SESSION_KEY);
}

export function getCurrentUser() {
  const raw = localStorage.getItem(SESSION_KEY);
  return raw ? JSON.parse(raw) : null;
}

// ---------------------------------------------------------
// 📝 게시글 (Post + Category/User 조인, Post_like/Post_rating 집계)
// ---------------------------------------------------------

// GET /posts
export async function getPosts() {
  await sleep();
  return posts.map(withComputed);
}

// GET /posts/{post_id}  (조회수 증가 포함)
//    응답에 liked(좋아요 여부), my_star(내가 남긴 별점, 없으면 0) 포함
//    → 백엔드: Post_like EXISTS 서브쿼리 + Post_rating에서 내 star 조회
export async function getPost(postId) {
  await sleep();
  const post = posts.find((p) => p.post_id === Number(postId));
  if (!post) return null;
  post.view_count += 1; // 백엔드에서 UPDATE Post SET view_count = view_count + 1
  return {
    ...withComputed(post),
    liked: likedPostIds.has(Number(postId)),
    my_star: myRatings.get(Number(postId)) ?? 0,
  };
}

// GET /posts/popular?limit=5  (좋아요 → 별점 순 정렬)
export async function getPopularPosts(limit = 5) {
  await sleep();
  return [...posts]
    .sort((a, b) => {
      if (b.like_count !== a.like_count) return b.like_count - a.like_count;
      return b.avg_star - a.avg_star;
    })
    .slice(0, limit)
    .map(withComputed);
}

// GET /posts?category=레시피&max_price=8000
//   (스키마의 idx_post_category_price 복합 인덱스를 활용하는 쿼리)
export async function getRecipesUnderBudget(maxPrice) {
  await sleep();
  return posts
    .filter((p) => p.category_name === '레시피' && p.recipe_price != null && p.recipe_price <= maxPrice)
    .map(withComputed);
}

// POST /posts
export async function createPost({ category_name, title, content }) {
  await sleep();
  const me = getCurrentUser();

  const newPost = {
    post_id: nextPostId++,
    category_id: { 레시피: 1, 자유: 2, 꿀팁: 3 }[category_name] ?? 2,
    category_name,
    title,
    content,
    image_url: null,
    recipe_price: null,
    view_count: 0,
    like_count: 0,
    avg_star: 0,
    rating_count: 0,
    author_name: me?.user_name ?? '알 수 없음',
    created_at: new Date().toISOString(),
    comments: [],
  };
  posts = [newPost, ...posts];
  return withComputed(newPost);
}

// ---------------------------------------------------------
// 💬 댓글 (Comment 테이블 - 별점 없음!)
// ---------------------------------------------------------

// POST /posts/{post_id}/comments
export async function createComment(postId, content) {
  await sleep();
  const me = getCurrentUser();
  const post = posts.find((p) => p.post_id === Number(postId));
  if (!post) throw new Error('게시글을 찾을 수 없습니다.');

  const newComment = {
    comment_id: nextCommentId++,
    user_name: me?.user_name ?? '알 수 없음',
    content,
    created_at: new Date().toISOString(),
  };
  post.comments.push(newComment);
  return newComment;
}

// ---------------------------------------------------------
// ⭐ 별점 (Post_rating: user_id+post_id 복합 PK → 유저당 1회)
// ---------------------------------------------------------

// 💡 mock 전용: 현재 유저가 게시글에 남긴 별점 (Post_rating 테이블 역할)
//    복합 PK (user_id, post_id) → 글당 내 별점은 최대 1개 → Map으로 표현
const myRatings = new Map(); // postId → star

// 평균 재계산 헬퍼 (백엔드에서는 AVG(star), COUNT(*)로 처리)
const applyRating = (post, sumDelta, countDelta) => {
  const newCount = post.rating_count + countDelta;
  const newSum = post.avg_star * post.rating_count + sumDelta;
  post.rating_count = newCount;
  post.avg_star = newCount > 0 ? Math.round((newSum / newCount) * 10) / 10 : 0;
};

// PUT /posts/{post_id}/rating  { star: 1~5 }
//   복합 PK 덕분에 유저당 1개 → 이미 별점이 있으면 UPSERT(갱신)됩니다.
//   (백엔드: INSERT ... ON DUPLICATE KEY UPDATE star = ?)
export async function ratePost(postId, star) {
  await sleep();
  const post = posts.find((p) => p.post_id === Number(postId));
  if (!post) throw new Error('게시글을 찾을 수 없습니다.');

  const pid = Number(postId);
  const prevStar = myRatings.get(pid);

  if (prevStar != null) {
    applyRating(post, star - prevStar, 0); // 갱신: 합계에서 이전 별점을 빼고 새 별점 반영
  } else {
    applyRating(post, star, 1);            // 신규: 표 1개 추가
  }
  myRatings.set(pid, star);

  return { avg_star: post.avg_star, rating_count: post.rating_count, my_star: star };
}

// DELETE /posts/{post_id}/rating  (별점 취소)
//   (백엔드: DELETE FROM Post_rating WHERE user_id=? AND post_id=?)
export async function unratePost(postId) {
  await sleep();
  const post = posts.find((p) => p.post_id === Number(postId));
  if (!post) throw new Error('게시글을 찾을 수 없습니다.');

  const pid = Number(postId);
  const prevStar = myRatings.get(pid);
  if (prevStar == null) {
    // 취소할 별점이 없으면 현재 상태 그대로 반환
    return { avg_star: post.avg_star, rating_count: post.rating_count, my_star: 0 };
  }

  applyRating(post, -prevStar, -1); // 내 표를 합계와 카운트에서 제거
  myRatings.delete(pid);

  return { avg_star: post.avg_star, rating_count: post.rating_count, my_star: 0 };
}

// 💡 mock 전용: 현재 유저가 좋아요 누른 게시글 목록 (Post_like 테이블 역할)
//    복합 PK (user_id, post_id) 덕분에 유저당 글당 1개만 존재 → Set으로 표현
const likedPostIds = new Set();

// POST /posts/{post_id}/like  (토글)
//    이미 좋아요 상태면 DELETE (취소), 아니면 INSERT
//    응답: { like_count, liked }
export async function toggleLike(postId) {
  await sleep();
  const post = posts.find((p) => p.post_id === Number(postId));
  if (!post) throw new Error('게시글을 찾을 수 없습니다.');

  const pid = Number(postId);
  if (likedPostIds.has(pid)) {
    likedPostIds.delete(pid);   // DELETE FROM Post_like WHERE user_id=? AND post_id=?
    post.like_count -= 1;
  } else {
    likedPostIds.add(pid);      // INSERT INTO Post_like (user_id, post_id)
    post.like_count += 1;
  }

  return { like_count: post.like_count, liked: likedPostIds.has(pid) };
}

// 현재 유저의 좋아요 여부 확인 (getPost 응답에 포함시킬 용도)
export function hasLiked(postId) {
  return likedPostIds.has(Number(postId));
}

// ---------------------------------------------------------
// 🧾 OCR + 식재료함 (OCR_record, Inventory + Food_dictionary 조인)
// ---------------------------------------------------------

// POST /ocr/analyze  (multipart/form-data: file)
//   응답: { ocr_id, items: [{ food_id, food_name, custom_name, price, quantity, unit, calories, protein, fat, carbs }] }
export async function analyzeReceipt(_file) {
  await sleep(1500); // OCR 처리 시간 흉내
  return {
    ocr_id: Date.now(),
    items: JSON.parse(JSON.stringify(mockOcrItems)),
  };
}
