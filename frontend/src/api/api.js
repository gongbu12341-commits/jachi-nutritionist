// =========================================================
// 💡 API 레이어 (FastAPI 백엔드 실연동)
// =========================================================

export const API_BASE = import.meta.env.VITE_API_BASE_URL ?? 'http://127.0.0.1:8000';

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

  const userResponse = await fetch(`${API_BASE}/api/users/${userId}`, {
    headers: { Authorization: `Bearer ${data.token}` },
  });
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

  let session;
  try {
    session = JSON.parse(raw);
  } catch {
    localStorage.removeItem(SESSION_KEY);
    return null;
  }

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
// 🥕 식재료함 (Inventory) API — 다른 보호 API와 동일하게 JWT 인증 사용
// ---------------------------------------------------------

function authHeaders() {
  const me = getCurrentUser();
  if (!me) return null;
  return { Authorization: `Bearer ${me.token}` };
}

// ---------------------------------------------------------
// ⭐ 회원 레벨 · 출석 API
//    응답: { level, title, exp, current_level_exp, next_level_exp,
//           breakdown: { post_exp, like_exp, rating_exp, attendance_exp }, attended_today }
// ---------------------------------------------------------

// GET /api/levels/me
export async function getMyLevel() {
  const headers = authHeaders();
  if (!headers) throw new Error('로그인이 필요합니다.');

  const response = await fetch(`${API_BASE}/api/levels/me`, { headers });
  const data = await response.json();
  if (!response.ok) throw new Error(getErrorMessage(data, '레벨 정보를 불러오지 못했습니다.'));
  return data;
}

// POST /api/levels/attendance → 위 응답 + { newly_attended, gained_exp, leveled_up }
//    하루에 여러 번 불러도 경험치는 한 번만 오른다.
export async function checkAttendance() {
  const headers = authHeaders();
  if (!headers) throw new Error('로그인이 필요합니다.');

  const response = await fetch(`${API_BASE}/api/levels/attendance`, { method: 'POST', headers });
  const data = await response.json();
  if (!response.ok) throw new Error(getErrorMessage(data, '출석 체크에 실패했습니다.'));
  return data;
}

// ---------------------------------------------------------
// 💰 한 달 식비 예산 · 영양 조언 API
//    응답: { month, budget, spent, remaining, days_left, elapsed_percent, spent_percent, daily_allowance,
//           status: 'none'|'good'|'warn'|'over', nutrients, macro_ratio,
//           advice: [{ kind, tone, title, message }], recommended_foods, item_count }
// ---------------------------------------------------------

// GET /api/budget/summary
export async function getBudgetSummary() {
  const headers = authHeaders();
  if (!headers) throw new Error('로그인이 필요합니다.');

  const response = await fetch(`${API_BASE}/api/budget/summary`, { headers });
  const data = await response.json();
  if (!response.ok) throw new Error(getErrorMessage(data, '식비 정보를 불러오지 못했습니다.'));
  return data;
}

// PUT /api/budget → { monthly_budget }  (0 또는 null이면 예산 해제)
export async function setMonthlyBudget(monthlyBudget) {
  const headers = authHeaders();
  if (!headers) throw new Error('로그인이 필요합니다.');

  const response = await fetch(`${API_BASE}/api/budget`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify({ monthly_budget: monthlyBudget }),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(getErrorMessage(data, '예산을 저장하지 못했습니다.'));
  return data;
}

// GET /api/budget/expenses → { items: [{ expense_id, item_name, food_category, amount, spent_at, inventory_id }] }
export async function getExpenses() {
  const headers = authHeaders();
  if (!headers) throw new Error('로그인이 필요합니다.');

  const response = await fetch(`${API_BASE}/api/budget/expenses`, { headers });
  const data = await response.json();
  if (!response.ok) throw new Error(getErrorMessage(data, '지출 내역을 불러오지 못했습니다.'));
  return data;
}

// PUT /api/budget/expenses/{id} — 보낸 필드(item_name, amount, food_category)만 수정
export async function updateExpense(expenseId, fields) {
  const headers = authHeaders();
  if (!headers) throw new Error('로그인이 필요합니다.');

  const response = await fetch(`${API_BASE}/api/budget/expenses/${expenseId}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(fields),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(getErrorMessage(data, '지출 기록을 수정하지 못했습니다.'));
  return data;
}

// DELETE /api/budget/expenses/{id}
export async function deleteExpense(expenseId) {
  const headers = authHeaders();
  if (!headers) throw new Error('로그인이 필요합니다.');

  const response = await fetch(`${API_BASE}/api/budget/expenses/${expenseId}`, { method: 'DELETE', headers });
  const data = await response.json();
  if (!response.ok) throw new Error(getErrorMessage(data, '지출 기록을 삭제하지 못했습니다.'));
  return data;
}

// GET /api/inventory/list → { items, total_price, total_calories }
export async function getInventoryList() {
  const headers = authHeaders();
  if (!headers) throw new Error('로그인이 필요합니다.');

  const response = await fetch(`${API_BASE}/api/inventory/list`, { headers });
  const data = await response.json();
  if (!response.ok) throw new Error(getErrorMessage(data, '식재료 목록을 불러오지 못했습니다.'));
  return data;
}

// POST /api/inventory/add → { saved_count }
export async function addInventoryItems(items, ocr_id = null) {
  const headers = authHeaders();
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
  const headers = authHeaders();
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

// ---------------------------------------------------------
// 📝 게시글 / 💬 댓글 / ⭐ 별점 (MySQL에 저장하는 실제 API)
// ---------------------------------------------------------

// 게시판 요청에만 사용하는 공통 처리입니다. 서버가 HTML 오류를 보내도 안내 문구를 보여줍니다.
async function requestBoard(path, options = {}) {
  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, options);
  } catch {
    throw new Error('서버에 연결할 수 없습니다. 잠시 후 다시 시도해주세요.');
  }

  const data = await response.json().catch(() => null);
  if (!response.ok) {
    let message = getErrorMessage(data || {}, '요청을 처리하지 못했습니다. 잠시 후 다시 시도해주세요.');
    if (Array.isArray(data?.detail)) {
      message = data.detail.map((item) => item.msg).join('\n');
    }
    const error = new Error(message);
    error.status = response.status;
    throw error;
  }
  if (data === null) throw new Error('서버 응답을 읽지 못했습니다. 다시 시도해주세요.');
  return data;
}

// GET /api/ocr/history → 최근 영수증 분석 요약
export async function getOcrHistory() {
  const headers = authHeaders();
  if (!headers) throw new Error('로그인이 필요합니다.');

  const response = await fetch(`${API_BASE}/api/ocr/history`, { headers });
  const data = await response.json();
  if (!response.ok) throw new Error(getErrorMessage(data, '영수증 분석 내역을 불러오지 못했습니다.'));
  return data;
}

// 선택한 식재료를 하나의 요청과 DB 트랜잭션으로 삭제한다.
// removeExpense: true면 잘못 등록한 재료로 보고 식비 지출 기록도 함께 지운다.
export async function deleteInventoryItems(itemIds, { removeExpense = false } = {}) {
  const headers = authHeaders();
  if (!headers) throw new Error('로그인이 필요합니다.');

  const response = await fetch(`${API_BASE}/api/inventory/delete-selected`, {
    method: 'POST',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({ item_ids: itemIds, remove_expense: removeExpense }),
  });

  const data = await response.json();
  if (!response.ok) throw new Error(getErrorMessage(data, '선택한 식재료 삭제에 실패했습니다.'));
  return data;
}

function boardHeaders() {
  const me = getCurrentUser();
  if (!me) throw new Error('로그인이 필요합니다.');
  return { 'Content-Type': 'application/json', Authorization: `Bearer ${me.token}` };
}

export async function getPosts() {
  return requestBoard('/posts');
}

export async function getPost(postId) {
  const me = getCurrentUser();
  try {
    return await requestBoard(`/posts/${postId}`, {
      headers: me ? { Authorization: `Bearer ${me.token}` } : {},
    });
  } catch (err) {
    if (err.status === 404) return null;
    throw err;
  }
}

export async function getPopularPosts(limit = 5) {
  const posts = await getPosts();
  return posts
    .sort((a, b) => {
      if (b.like_count !== a.like_count) return b.like_count - a.like_count;
      return b.avg_star - a.avg_star;
    })
    .slice(0, limit);
}

export async function createPost({ category_name, title, content, ingredients, recipe_price, calories, image_url, recipe_detail }) {
  return requestBoard('/posts', {
    method: 'POST',
    headers: boardHeaders(),
    body: JSON.stringify({
      category_name, title, content,
      ingredients: ingredients ?? null,
      recipe_price: recipe_price ?? null,
      calories: calories ?? null,
      image_url: image_url ?? null,
      recipe_detail: recipe_detail ?? null,
    }),
  });
}

export async function updatePost(postId, { category_name, title, content, ingredients, recipe_price, calories, image_url, recipe_detail }) {
  return requestBoard(`/posts/${postId}`, {
    method: 'PATCH',
    headers: boardHeaders(),
    body: JSON.stringify({
      category_name, title, content,
      ingredients: ingredients ?? null,
      recipe_price: recipe_price ?? null,
      calories: calories ?? null,
      image_url: image_url ?? null,
      recipe_detail: recipe_detail ?? null,
    }),
  });
}

export async function deletePost(postId) {
  return requestBoard(`/posts/${postId}`, {
    method: 'DELETE',
    headers: boardHeaders(),
  });
}

export async function createComment(postId, content) {
  const trimmedContent = content.trim();
  if (!trimmedContent) throw new Error('댓글 내용을 입력해주세요.');
  if (trimmedContent.length > 500) throw new Error('댓글은 500자까지 입력할 수 있습니다.');
  return requestBoard(`/posts/${postId}/comments`, {
    method: 'POST',
    headers: boardHeaders(),
    body: JSON.stringify({ content: trimmedContent }),
  });
}

export async function updateComment(commentId, content) {
  const trimmedContent = content.trim();
  if (!trimmedContent) throw new Error('댓글 내용을 입력해주세요.');
  if (trimmedContent.length > 500) throw new Error('댓글은 500자까지 입력할 수 있습니다.');
  return requestBoard(`/comments/${commentId}`, {
    method: 'PATCH',
    headers: boardHeaders(),
    body: JSON.stringify({ content: trimmedContent }),
  });
}

export async function deleteComment(commentId) {
  return requestBoard(`/comments/${commentId}`, {
    method: 'DELETE',
    headers: boardHeaders(),
  });
}

export async function ratePost(postId, star) {
  return requestBoard(`/posts/${postId}/rating`, {
    method: 'PUT', headers: boardHeaders(), body: JSON.stringify({ star }),
  });
}

export async function unratePost(postId) {
  return requestBoard(`/posts/${postId}/rating`, { method: 'DELETE', headers: boardHeaders() });
}

export async function toggleLike(postId) {
  return requestBoard(`/posts/${postId}/like`, { method: 'POST', headers: boardHeaders() });
}

// POST /api/ocr/analyze : 영수증 이미지를 백엔드로 보내 분석 결과(재료·가격·분류·영양소)를 받는다.
//   응답: { ocr_id, items: [...] }  (Inventory + Food_dictionary 조인 형태)
//   OCR은 이 앱의 핵심 기능이므로 mock을 두지 않는다.
//   백엔드/OCR 엔진이 준비되지 않으면 에러를 그대로 올려 호출부(UploadCard)가 안내하게 한다.
export async function analyzeReceipt(file) {
  const headers = authHeaders();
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

// 분석 당시 상품 목록을 조회한다.
export async function getOcrDetail(ocrId) {
  const headers = authHeaders();
  if (!headers) throw new Error('로그인이 필요합니다.');
  const response = await fetch(`${API_BASE}/api/ocr/history/${ocrId}`, { headers });
  const data = await response.json().catch(() => null);
  if (!response.ok) throw new Error(getErrorMessage(data || {}, '분석 상세를 불러오지 못했습니다.'));
  if (!data) throw new Error('서버 응답을 읽지 못했습니다.');
  return data;
}

export async function deleteOcrHistory(ocrId) {
  const headers = authHeaders();
  if (!headers) throw new Error('로그인이 필요합니다.');
  const response = await fetch(`${API_BASE}/api/ocr/history/${ocrId}`, { method: 'DELETE', headers });
  const data = await response.json().catch(() => null);
  if (!response.ok) throw new Error(getErrorMessage(data || {}, '분석 내역 삭제에 실패했습니다.'));
  return data;
}

// ---------------------------------------------------------
// 💬 챗봇 API (로그인 필요)
//    메시지: { message_id, role: 'user' | 'assistant', content, created_at }
// ---------------------------------------------------------

// GET /api/chat/history → { messages } (오래된 순, 최근 100개)
export async function getChatHistory() {
  const headers = authHeaders();
  if (!headers) throw new Error('로그인이 필요합니다.');
  return requestBoard('/api/chat/history', { headers });
}

// POST /api/chat → { messages: [내 질문, 챗봇 답변] }
//    답변을 받은 경우에만 서버에 저장된다.
export async function sendChatMessage(message) {
  const headers = authHeaders();
  if (!headers) throw new Error('로그인이 필요합니다.');
  return requestBoard('/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify({ message }),
  });
}

// DELETE /api/chat/history → { deleted }
export async function clearChatHistory() {
  const headers = authHeaders();
  if (!headers) throw new Error('로그인이 필요합니다.');
  return requestBoard('/api/chat/history', { method: 'DELETE', headers });
}
