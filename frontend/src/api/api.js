// =========================================================
// 💡 API 레이어 (FastAPI 백엔드 실연동)
// =========================================================

import { mockPosts } from '../mocks/mockData';

export const API_BASE = 'http://127.0.0.1:8000';

const SESSION_KEY = 'jachi_session';

// 💡 JWT 토큰 안의 내용(payload)을 꺼내보는 함수
//    토큰은 "헤더.내용.서명" 3부분으로 되어 있는데, 가운데 부분에 user_id가 들어있음
function decodeToken(token) {
  const payloadPart = token.split('.')[1];
  const decoded = JSON.parse(atob(payloadPart.replace(/-/g, '+').replace(/_/g, '/')));
  return decoded; // { sub: "3", exp: ... } 형태, sub이 user_id
}

// 💡 에러 메시지 뽑아내는 함수
//    우리가 만든 API는 {"error": "..."} 형태로 에러를 주고,
//    FastAPI가 자동으로 만드는 입력값 검증 에러는 {"detail": [...]} 형태라서 둘 다 확인
function getErrorMessage(data, fallback) {
  if (data.error) return data.error;
  if (typeof data.detail === 'string') return data.detail;
  return fallback;
}

// ---------------------------------------------------------
// 🔐 인증 API
// ---------------------------------------------------------

// POST /api/auth/signup
export async function signup({ user_name, user_email, user_password }) {
  const response = await fetch(`${API_BASE}/api/auth/signup`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ user_name, user_email, user_password }),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(getErrorMessage(data, '회원가입에 실패했습니다.'));
  }

  return data;
}

// POST /api/auth/login
export async function login({ user_email, user_password }) {
  const response = await fetch(`${API_BASE}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ user_email, user_password }),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(getErrorMessage(data, '로그인에 실패했습니다.'));
  }

  // 💡 로그인 응답엔 token만 있어서, 토큰 안에서 user_id를 꺼낸 다음
  //    회원 상세 조회 API로 나머지 정보(이름, 이메일, 가입일)를 받아옴
  const payload = decodeToken(data.token);
  const userId = payload.sub;

  const userResponse = await fetch(`${API_BASE}/api/users/${userId}`);
  const userData = await userResponse.json();

  if (!userResponse.ok) {
    throw new Error(getErrorMessage(userData, '회원 정보를 불러오지 못했습니다.'));
  }

  const session = {
    user_id: userData.user_id,
    user_name: userData.user_name,
    user_email: userData.user_email,
    created_at: userData.created_at,
    token: data.token,  // 💡 이후 요청마다 Authorization 헤더에 이걸 실어 보냄
  };

  localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  return session;
}

// POST /api/auth/reset-password (이메일 + 닉네임 확인 → 임시 비밀번호 발급)
//    백엔드 auth 라우터에 구현되어 있습니다. FindPassword.jsx에서 호출합니다.
export async function resetPassword({ user_email, user_name }) {
  const response = await fetch(`${API_BASE}/api/auth/reset-password`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ user_email, user_name }),
  });

  const data = await response.json();
  if (!response.ok) throw new Error(getErrorMessage(data, '회원 정보가 일치하지 않습니다.'));
  return data;
}

export function logout() {
  localStorage.removeItem(SESSION_KEY);
}

// 💡 저장된 세션을 읽어오되, user_id나 token이 없는 망가진 데이터면
//    무효 처리하고 지워버림 (예전 버전 api.js로 테스트하다 남은 찌꺼기 방지)
export function getCurrentUser() {
  const raw = localStorage.getItem(SESSION_KEY);
  if (!raw) return null;

  const session = JSON.parse(raw);

  if (!session.user_id || !session.token) {
    localStorage.removeItem(SESSION_KEY);
    return null;
  }

  return session;
}

// PATCH /api/users/{id} (닉네임 변경)
export async function updateProfile({ user_name }) {
  const me = getCurrentUser();
  if (!me) throw new Error('로그인이 필요합니다.');

  const response = await fetch(`${API_BASE}/api/users/${me.user_id}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${me.token}`,  // 💡 토큰 필수
    },
    body: JSON.stringify({ user_name }),
  });

  const data = await response.json();
  if (!response.ok) throw new Error(getErrorMessage(data, '프로필 수정에 실패했습니다.'));

  const session = { ...me, user_name: data.user_name };
  localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  return session;
}

// PATCH /api/users/{id}/password
export async function changePassword({ current_password, new_password }) {
  const me = getCurrentUser();
  if (!me) throw new Error('로그인이 필요합니다.');

  const response = await fetch(`${API_BASE}/api/users/${me.user_id}/password`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${me.token}`,
    },
    body: JSON.stringify({ current_password, new_password }),
  });

  const data = await response.json();
  if (!response.ok) throw new Error(getErrorMessage(data, '비밀번호 변경에 실패했습니다.'));
  return { success: true };
}

// DELETE /api/users/{id}
export async function withdrawAccount() {
  const me = getCurrentUser();
  if (!me) throw new Error('로그인이 필요합니다.');

  const response = await fetch(`${API_BASE}/api/users/${me.user_id}`, {
    method: 'DELETE',
    headers: {
      'Authorization': `Bearer ${me.token}`,
    },
  });

  if (!response.ok) {
    const data = await response.json();
    throw new Error(getErrorMessage(data, '회원 탈퇴에 실패했습니다.'));
  }

  logout();
  return { success: true };
}

// ---------------------------------------------------------
// 🥕 식재료함 (Inventory) API
//    deps.py의 임시 인증: X-Dev-User-Id 헤더로 user_id 전달 (없으면 서버가 1로 간주)
// ---------------------------------------------------------

function devUserHeaders() {
  const me = getCurrentUser();
  if (!me) return null;
  return { 'X-Dev-User-Id': String(me.user_id) };
}

// GET /api/inventory/list → { items, total_price, total_calories }
export async function getInventoryList() {
  const headers = devUserHeaders();
  if (!headers) throw new Error('로그인이 필요합니다.');

  const response = await fetch(`${API_BASE}/api/inventory/list`, { headers });
  const data = await response.json();
  if (!response.ok) throw new Error(getErrorMessage(data, '식재료 목록을 불러오지 못했습니다.'));
  return data;
}

// POST /api/inventory/add → { saved_count }
export async function addInventoryItems(items, ocr_id = null) {
  const headers = devUserHeaders();
  if (!headers) throw new Error('로그인이 필요합니다.');

  const response = await fetch(`${API_BASE}/api/inventory/add`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify({ ocr_id, items }),
  });

  const data = await response.json();
  if (!response.ok) throw new Error(getErrorMessage(data, '식재료 저장에 실패했습니다.'));
  return data;
}

// PUT /api/inventory/update/{id} → { updated, id }
export async function updateInventoryItem(itemId, fields) {
  const headers = devUserHeaders();
  if (!headers) throw new Error('로그인이 필요합니다.');

  const response = await fetch(`${API_BASE}/api/inventory/update/${itemId}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(fields),
  });

  const data = await response.json();
  if (!response.ok) throw new Error(getErrorMessage(data, '식재료 수정에 실패했습니다.'));
  return data;
}

// DELETE /api/inventory/delete/{id} → { deleted, id }
export async function deleteInventoryItem(itemId) {
  const headers = devUserHeaders();
  if (!headers) throw new Error('로그인이 필요합니다.');

  const response = await fetch(`${API_BASE}/api/inventory/delete/${itemId}`, {
    method: 'DELETE',
    headers,
  });

  const data = await response.json();
  if (!response.ok) throw new Error(getErrorMessage(data, '식재료 삭제에 실패했습니다.'));
  return data;
}

// ---------------------------------------------------------
// 📝 게시글 / 💬 댓글 / ⭐ 별점 / 🧾 OCR (아직 팀원 백엔드 미완성이라 Mock 유지)
// ---------------------------------------------------------

let posts = JSON.parse(JSON.stringify(mockPosts));
let nextPostId = 100;
let nextCommentId = 1000;

const HOT_THRESHOLD = 100;
const withComputed = (post) => ({
  ...post,
  is_hot: post.like_count >= HOT_THRESHOLD,
  comment_count: post.comments?.length ?? post.comment_count ?? 0,
});

export async function getPosts() {
  return posts.map(withComputed);
}

export async function getPost(postId) {
  const post = posts.find((p) => p.post_id === Number(postId));
  if (!post) return null;
  post.view_count += 1;
  return {
    ...withComputed(post),
    liked: likedPostIds.has(Number(postId)),
    my_star: myRatings.get(Number(postId)) ?? 0,
  };
}

export async function getPopularPosts(limit = 5) {
  return [...posts]
    .sort((a, b) => {
      if (b.like_count !== a.like_count) return b.like_count - a.like_count;
      return b.avg_star - a.avg_star;
    })
    .slice(0, limit)
    .map(withComputed);
}

export async function getRecipesUnderBudget(maxPrice) {
  return posts
    .filter((p) => p.category_name === '레시피' && p.recipe_price != null && p.recipe_price <= maxPrice)
    .map(withComputed);
}

export async function createPost({ category_name, title, content }) {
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

export async function createComment(postId, content) {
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

const myRatings = new Map();
const applyRating = (post, sumDelta, countDelta) => {
  const newCount = post.rating_count + countDelta;
  const newSum = post.avg_star * post.rating_count + sumDelta;
  post.rating_count = newCount;
  post.avg_star = newCount > 0 ? Math.round((newSum / newCount) * 10) / 10 : 0;
};

export async function ratePost(postId, star) {
  const post = posts.find((p) => p.post_id === Number(postId));
  if (!post) throw new Error('게시글을 찾을 수 없습니다.');

  const pid = Number(postId);
  const prevStar = myRatings.get(pid);

  if (prevStar != null) {
    applyRating(post, star - prevStar, 0);
  } else {
    applyRating(post, star, 1);
  }
  myRatings.set(pid, star);

  return { avg_star: post.avg_star, rating_count: post.rating_count, my_star: star };
}

export async function unratePost(postId) {
  const post = posts.find((p) => p.post_id === Number(postId));
  if (!post) throw new Error('게시글을 찾을 수 없습니다.');

  const pid = Number(postId);
  const prevStar = myRatings.get(pid);
  if (prevStar == null) {
    return { avg_star: post.avg_star, rating_count: post.rating_count, my_star: 0 };
  }

  applyRating(post, -prevStar, -1);
  myRatings.delete(pid);

  return { avg_star: post.avg_star, rating_count: post.rating_count, my_star: 0 };
}

const likedPostIds = new Set();

export async function toggleLike(postId) {
  const post = posts.find((p) => p.post_id === Number(postId));
  if (!post) throw new Error('게시글을 찾을 수 없습니다.');

  const pid = Number(postId);
  if (likedPostIds.has(pid)) {
    likedPostIds.delete(pid);
    post.like_count -= 1;
  } else {
    likedPostIds.add(pid);
    post.like_count += 1;
  }

  return { like_count: post.like_count, liked: likedPostIds.has(pid) };
}

export function hasLiked(postId) {
  return likedPostIds.has(Number(postId));
}

// POST /api/ocr/analyze : 영수증 이미지를 백엔드로 보내 실제 OCR 분석을 받는다.
//   응답: { ocr_id, items: [...] }  (Inventory + Food_dictionary 조인 형태)
//   OCR은 이 앱의 핵심 기능이므로 mock을 두지 않는다.
//   백엔드/OCR 엔진이 준비되지 않으면 에러를 그대로 올려 호출부(UploadCard)가 안내하게 한다.
export async function analyzeReceipt(file) {
  const headers = devUserHeaders();
  if (!headers) throw new Error('로그인이 필요합니다.');

  const form = new FormData();
  form.append('file', file);

  const response = await fetch(`${API_BASE}/api/ocr/analyze`, {
    method: 'POST',
    headers, // FormData이므로 Content-Type은 브라우저가 자동 설정
    body: form,
  });

  const data = await response.json();
  if (!response.ok) throw new Error(getErrorMessage(data, '영수증 분석에 실패했습니다.'));
  return data;
}