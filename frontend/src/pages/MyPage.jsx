import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { UserCircle, Loader2, Pencil, Check, X, KeyRound, AlertTriangle, Eye, EyeOff } from 'lucide-react';
import { updateProfile, changePassword, withdrawAccount, getPosts } from '../api/api';

// 💡 마이페이지: 닉네임 변경 / 비밀번호 변경 / 회원탈퇴(소프트 삭제)
//    User 테이블 기준: user_name, user_email(수정 불가 - 로그인 키), created_at
const MyPage = ({ user, onUpdateUser, onLogout }) => {
  const navigate = useNavigate();

  // --- 닉네임 수정 ---
  const [isEditingName, setIsEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState(user?.user_name ?? '');
  const [isSavingName, setIsSavingName] = useState(false);

  // --- 비밀번호 변경 ---
  const [currentPw, setCurrentPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [newPwConfirm, setNewPwConfirm] = useState('');
  const [showCurrentPw, setShowCurrentPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);
  const [showNewPwConfirm, setShowNewPwConfirm] = useState(false);
  const [isSavingPw, setIsSavingPw] = useState(false);

  // --- 회원탈퇴 ---
  const [showWithdrawConfirm, setShowWithdrawConfirm] = useState(false);
  const [isWithdrawing, setIsWithdrawing] = useState(false);

  // --- 내가 쓴 글 (author_name 기준으로 필터링) ---
  const [myPosts, setMyPosts] = useState(null); // null = 아직 불러오기 전
  const [postsError, setPostsError] = useState('');
  const [postsRetryCount, setPostsRetryCount] = useState(0);

  React.useEffect(() => {
    let cancelled = false;
    const loadMyPosts = async () => {
      setMyPosts(null);
      setPostsError('');
      try {
        const posts = await getPosts();
        if (!cancelled) {
          setMyPosts(posts.filter((p) => p.author_name === user?.user_name));
        }
      } catch (err) {
        if (!cancelled) setPostsError(err.message || '내가 쓴 글을 불러오지 못했습니다.');
      }
    };
    loadMyPosts();
    // 닉네임이 바뀌거나 화면을 떠나면 이전 응답은 반영하지 않습니다.
    return () => { cancelled = true; };
  }, [user?.user_name, postsRetryCount]);

  const handleSaveName = async (e) => {
    e.preventDefault();
    if (!nameDraft.trim()) {
      alert('닉네임을 입력해주세요!');
      return;
    }
    setIsSavingName(true);
    try {
      const updated = await updateProfile({ user_name: nameDraft.trim() });
      onUpdateUser(updated);
      setIsEditingName(false);
    } catch (err) {
      alert(err.message);
    } finally {
      setIsSavingName(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (!currentPw || !newPw || !newPwConfirm) {
      alert('모든 비밀번호 항목을 입력해주세요!');
      return;
    }
    if (newPw !== newPwConfirm) {
      alert('새 비밀번호가 일치하지 않습니다. 다시 확인해주세요!');
      return;
    }
    setIsSavingPw(true);
    try {
      await changePassword({ current_password: currentPw, new_password: newPw });
      alert('비밀번호가 변경되었습니다.');
      setCurrentPw('');
      setNewPw('');
      setNewPwConfirm('');
    } catch (err) {
      alert(err.message);
    } finally {
      setIsSavingPw(false);
    }
  };

  const handleWithdraw = async () => {
    setIsWithdrawing(true);
    try {
      await withdrawAccount();
      alert('탈퇴가 완료되었습니다. 그동안 이용해주셔서 감사합니다.');
      onLogout();
      navigate('/', { replace: true });
    } catch (err) {
      alert(err.message);
      setIsWithdrawing(false);
    }
  };

  if (!user) return null;

  return (
    <div className="min-h-screen bg-[#FFF9E7] flex flex-col items-center p-4 py-10">
      <div className="w-full max-w-md flex flex-col gap-6">

        {/* 프로필 카드 */}
        <div className="bg-white p-8 rounded-[40px] shadow-sm border border-orange-100 flex flex-col items-center animate-in fade-in zoom-in duration-500">
          <div className="w-16 h-16 bg-orange-100 rounded-full flex items-center justify-center mb-4">
            <UserCircle className="text-orange-500" size={32} />
          </div>
          <h1 className="text-3xl font-black text-[#5D4037] mb-1 font-sans">마이페이지</h1>
          <p className="text-gray-500 mb-8 font-bold text-sm">내 정보를 확인하고 관리해요</p>

          <div className="w-full flex flex-col gap-4">
            {/* 닉네임 */}
            <div>
              <label className="text-xs font-black text-gray-400 pl-1">닉네임</label>
              {isEditingName ? (
                <form onSubmit={handleSaveName} className="flex gap-2 mt-1">
                  <input
                    autoFocus
                    type="text"
                    value={nameDraft}
                    onChange={(e) => setNameDraft(e.target.value)}
                    className="flex-1 px-5 py-3 rounded-2xl bg-gray-50 border border-gray-200 focus:outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-100 transition-all font-bold"
                  />
                  <button
                    type="submit"
                    disabled={isSavingName}
                    className="px-4 rounded-2xl bg-[#F5A623] hover:bg-[#E09612] disabled:bg-gray-300 text-white transition-colors"
                    aria-label="닉네임 저장"
                  >
                    {isSavingName ? <Loader2 size={18} className="animate-spin" /> : <Check size={18} />}
                  </button>
                  <button
                    type="button"
                    onClick={() => { setIsEditingName(false); setNameDraft(user.user_name); }}
                    className="px-4 rounded-2xl bg-gray-100 hover:bg-gray-200 text-gray-500 transition-colors"
                    aria-label="취소"
                  >
                    <X size={18} />
                  </button>
                </form>
              ) : (
                <div className="flex items-center justify-between mt-1 px-5 py-3 rounded-2xl bg-gray-50 border border-gray-200">
                  <span className="font-bold text-gray-700">{user.user_name}</span>
                  <button
                    onClick={() => setIsEditingName(true)}
                    className="text-orange-400 hover:text-orange-500 transition-colors"
                    aria-label="닉네임 수정"
                  >
                    <Pencil size={16} />
                  </button>
                </div>
              )}
            </div>

            {/* 이메일 (수정 불가) */}
            <div>
              <label className="text-xs font-black text-gray-400 pl-1">이메일</label>
              <div className="mt-1 px-5 py-3 rounded-2xl bg-gray-100 border border-gray-200">
                <span className="font-bold text-gray-400">{user.user_email}</span>
              </div>
            </div>

            {/* 가입일 (User.created_at 기준) - 예전 가입자는 값이 없을 수 있어 그 경우 문구만 다르게 */}
            {user.created_at && (
              <p className="text-xs font-bold text-gray-400 text-center">
                {new Date(user.created_at).toLocaleDateString('ko-KR', { year: 'numeric', month: 'long', day: 'numeric' })} 가입
              </p>
            )}
          </div>
        </div>

        {/* 비밀번호 변경 카드 */}
        <div className="bg-white p-8 rounded-[40px] shadow-sm border border-orange-100 animate-in fade-in zoom-in duration-500">
          <div className="flex items-center gap-2 mb-6">
            <KeyRound className="text-orange-500" size={20} />
            <h2 className="text-lg font-black text-[#5D4037]">비밀번호 변경</h2>
          </div>
          <form onSubmit={handleChangePassword} className="flex flex-col gap-3">
            <div className="relative w-full">
              <input
                type={showCurrentPw ? 'text' : 'password'}
                placeholder="현재 비밀번호"
                value={currentPw}
                onChange={(e) => setCurrentPw(e.target.value)}
                className="w-full px-5 py-3.5 pr-12 rounded-2xl bg-gray-50 border border-gray-200 focus:outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-100 transition-all font-bold"
              />
              <button
                type="button"
                onClick={() => setShowCurrentPw((v) => !v)}
                className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 hover:text-orange-500 transition-colors"
                aria-label={showCurrentPw ? '비밀번호 숨기기' : '비밀번호 보기'}
              >
                {showCurrentPw ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
            <div className="relative w-full">
              <input
                type={showNewPw ? 'text' : 'password'}
                placeholder="새 비밀번호"
                value={newPw}
                onChange={(e) => setNewPw(e.target.value)}
                className="w-full px-5 py-3.5 pr-12 rounded-2xl bg-gray-50 border border-gray-200 focus:outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-100 transition-all font-bold"
              />
              <button
                type="button"
                onClick={() => setShowNewPw((v) => !v)}
                className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 hover:text-orange-500 transition-colors"
                aria-label={showNewPw ? '비밀번호 숨기기' : '비밀번호 보기'}
              >
                {showNewPw ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
            <div className="relative w-full">
              <input
                type={showNewPwConfirm ? 'text' : 'password'}
                placeholder="새 비밀번호 확인"
                value={newPwConfirm}
                onChange={(e) => setNewPwConfirm(e.target.value)}
                className="w-full px-5 py-3.5 pr-12 rounded-2xl bg-gray-50 border border-gray-200 focus:outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-100 transition-all font-bold"
              />
              <button
                type="button"
                onClick={() => setShowNewPwConfirm((v) => !v)}
                className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 hover:text-orange-500 transition-colors"
                aria-label={showNewPwConfirm ? '비밀번호 숨기기' : '비밀번호 보기'}
              >
                {showNewPwConfirm ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
            <button
              type="submit"
              disabled={isSavingPw}
              className="w-full bg-[#F5A623] hover:bg-[#E09612] disabled:bg-gray-300 text-white font-black py-3.5 rounded-2xl mt-1 transition-colors shadow-md flex items-center justify-center gap-2"
            >
              {isSavingPw ? (<><Loader2 size={18} className="animate-spin" /> 변경 중...</>) : '비밀번호 변경'}
            </button>
          </form>
        </div>

        {/* 내가 쓴 글 */}
        <div className="bg-white p-8 rounded-[40px] shadow-sm border border-orange-100 animate-in fade-in zoom-in duration-500">
          <h2 className="text-lg font-black text-[#5D4037] mb-4">내가 쓴 글</h2>
          {postsError ? (
            <div className="py-4 text-center" role="alert">
              <p className="text-sm font-bold text-red-600">{postsError}</p>
              <button
                onClick={() => setPostsRetryCount((count) => count + 1)}
                className="mt-3 text-sm font-bold text-[#5D4037] underline underline-offset-4"
              >
                다시 불러오기
              </button>
            </div>
          ) : myPosts === null ? (
            <div className="flex items-center justify-center py-6 text-gray-400">
              <Loader2 size={20} className="animate-spin" />
            </div>
          ) : myPosts.length === 0 ? (
            <p className="text-sm text-gray-400 font-bold text-center py-4">아직 작성한 글이 없어요.</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {myPosts.map((post) => (
                <li key={post.post_id}>
                  <button
                    onClick={() => navigate(`/community/${post.post_id}`)}
                    className="w-full text-left px-4 py-3 rounded-2xl bg-gray-50 hover:bg-orange-50 transition-colors flex items-center justify-between"
                  >
                    <span className="font-bold text-gray-700 truncate pr-3">{post.title}</span>
                    <span className="text-xs font-bold text-gray-400 shrink-0">❤ {post.like_count}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* 회원탈퇴 */}
        <div className="bg-white p-8 rounded-[40px] shadow-sm border border-orange-100 animate-in fade-in zoom-in duration-500">
          {!showWithdrawConfirm ? (
            <button
              onClick={() => setShowWithdrawConfirm(true)}
              className="w-full text-center text-sm font-bold text-gray-400 hover:text-red-500 transition-colors"
            >
              회원탈퇴
            </button>
          ) : (
            <div className="flex flex-col items-center gap-3">
              <div className="flex items-center gap-2 text-red-500">
                <AlertTriangle size={18} />
                <p className="text-sm font-black">정말 탈퇴하시겠어요?</p>
              </div>
              <p className="text-xs text-gray-400 font-bold text-center">
                작성한 글과 댓글은 삭제되지 않고 그대로 남아요.
              </p>
              <div className="flex gap-2 w-full mt-1">
                <button
                  onClick={() => setShowWithdrawConfirm(false)}
                  className="flex-1 py-3 rounded-2xl bg-gray-100 hover:bg-gray-200 text-gray-500 font-black transition-colors"
                >
                  취소
                </button>
                <button
                  onClick={handleWithdraw}
                  disabled={isWithdrawing}
                  className="flex-1 py-3 rounded-2xl bg-red-500 hover:bg-red-600 disabled:bg-gray-300 text-white font-black transition-colors flex items-center justify-center gap-2"
                >
                  {isWithdrawing ? <Loader2 size={16} className="animate-spin" /> : '탈퇴하기'}
                </button>
              </div>
            </div>
          )}
        </div>

      </div>
    </div>
  );
};

export default MyPage;
