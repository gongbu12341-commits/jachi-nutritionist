import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Loader2, Pencil, Check, X, AlertTriangle, ChevronRight, Boxes, LogOut, Trash2 } from 'lucide-react';
import { updateProfile, changePassword, withdrawAccount, getPosts, deletePost, getMyLevel } from '../api/api';
import { useNotice } from '../context/NoticeContext';
import { PasswordInput } from '../components/AuthLayout';
import { formatPostDate, getPostCategoryStyle } from '../utils/postCategories';
import LevelAvatar from '../components/LevelAvatar';
import { EXP_RULES, LEVELS } from '../utils/levels';

// 💡 마이페이지: 닉네임 변경 / 비밀번호 변경 / 회원탈퇴(소프트 삭제)
//    User 테이블 기준: user_name, user_email(수정 불가 - 로그인 키), created_at
const MyPage = ({ user, myLevel, onLevelLoaded, onUpdateUser, onLogout }) => {
  const navigate = useNavigate();
  const { notify, confirm } = useNotice();

  // --- 레벨: 들어올 때마다 최신 경험치를 다시 받아 온다 (좋아요·별점은 다른 회원이 바꾸므로) ---
  const userId = user?.user_id;
  React.useEffect(() => {
    if (!userId) return;
    getMyLevel().then(onLevelLoaded).catch(() => {});
  }, [userId, onLevelLoaded]);

  // --- 닉네임 수정 ---
  const [isEditingName, setIsEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState(user?.user_name ?? '');
  const [isSavingName, setIsSavingName] = useState(false);

  // --- 비밀번호 변경 ---
  const [currentPw, setCurrentPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [newPwConfirm, setNewPwConfirm] = useState('');
  const [isSavingPw, setIsSavingPw] = useState(false);

  // --- 회원탈퇴 ---
  const [showWithdrawConfirm, setShowWithdrawConfirm] = useState(false);
  const [isWithdrawing, setIsWithdrawing] = useState(false);

  // --- 내가 쓴 글 (user_id 기준으로 필터링) ---
  const [myPosts, setMyPosts] = useState(null); // null = 아직 불러오기 전
  const [postsError, setPostsError] = useState('');
  const [postsRetryCount, setPostsRetryCount] = useState(0);
  const [deletingPostId, setDeletingPostId] = useState(null);

  React.useEffect(() => {
    let cancelled = false;
    const loadMyPosts = async () => {
      setMyPosts(null);
      setPostsError('');
      try {
        const posts = await getPosts();
        if (!cancelled) {
          // 닉네임은 중복될 수 있으므로 회원 번호로 비교한다.
          setMyPosts(posts.filter((p) => p.user_id === user?.user_id));
        }
      } catch (err) {
        if (!cancelled) setPostsError(err.message || '내가 쓴 글을 불러오지 못했습니다.');
      }
    };
    loadMyPosts();
    // 화면을 떠나거나 계정이 바뀌면 이전 응답은 반영하지 않습니다.
    return () => { cancelled = true; };
  }, [user?.user_id, postsRetryCount]);

  // 🗑 내 글 삭제: DELETE /posts/{id} (댓글·좋아요·별점은 DB에서 함께 삭제된다)
  const handleDeletePost = async (post) => {
    if (deletingPostId !== null) return;
    const accepted = await confirm(`'${post.title}' 글을 삭제할까요?
댓글과 좋아요도 함께 사라지며 되돌릴 수 없습니다.`);
    if (!accepted) return;
    setDeletingPostId(post.post_id);
    try {
      await deletePost(post.post_id);
      setMyPosts((current) => current.filter((p) => p.post_id !== post.post_id));
      getMyLevel().then(onLevelLoaded).catch(() => {}); // 지운 글의 경험치가 빠진다.
    } catch (err) {
      notify(err.message);
    } finally {
      setDeletingPostId(null);
    }
  };

  const handleSaveName = async (e) => {
    e.preventDefault();
    if (!nameDraft.trim()) {
      notify('닉네임을 입력해주세요.');
      return;
    }
    setIsSavingName(true);
    try {
      const updated = await updateProfile({ user_name: nameDraft.trim() });
      onUpdateUser(updated);
      setIsEditingName(false);
    } catch (err) {
      notify(err.message);
    } finally {
      setIsSavingName(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (!currentPw || !newPw || !newPwConfirm) {
      notify('모든 비밀번호 항목을 입력해주세요.');
      return;
    }
    if (newPw !== newPwConfirm) {
      notify('새 비밀번호가 일치하지 않습니다.\n다시 확인해주세요.');
      return;
    }
    setIsSavingPw(true);
    try {
      await changePassword({ current_password: currentPw, new_password: newPw });
      notify('비밀번호가 변경되었습니다.');
      setCurrentPw('');
      setNewPw('');
      setNewPwConfirm('');
    } catch (err) {
      notify(err.message);
    } finally {
      setIsSavingPw(false);
    }
  };

  const handleWithdraw = async () => {
    setIsWithdrawing(true);
    try {
      await withdrawAccount();
      notify('탈퇴가 완료되었습니다.\n그동안 이용해주셔서 감사합니다.');
      onLogout();
      navigate('/', { replace: true });
    } catch (err) {
      notify(err.message);
      setIsWithdrawing(false);
    }
  };

  if (!user) return null;

  return (
    <div className="mx-auto max-w-5xl animate-fade-up px-5 pb-8 pt-10 sm:px-8">
      <p className="text-xs font-semibold tracking-[0.18em] text-caramel">MY PAGE</p>
      <h1 className="mt-2 text-3xl font-bold sm:text-4xl">내 정보</h1>

      <div className="mt-8 grid gap-6 lg:grid-cols-[300px_1fr]">
        {/* 왼쪽: 프로필 */}
        <aside className="space-y-4 lg:sticky lg:top-28 lg:self-start">
          <div className="card flex flex-col items-center p-7 text-center">
            <LevelAvatar level={myLevel?.level} className="h-24 w-24" />
            {myLevel && (
              <span className="mt-3 rounded-full bg-butter px-3 py-1 text-xs font-bold text-caramel">
                Lv.{myLevel.level} {myLevel.title}
              </span>
            )}
            <p className="mt-3 text-xl font-bold text-ink">{user.user_name}</p>
            <p className="mt-0.5 text-sm text-muted">{user.user_email}</p>
            {/* 가입일 (User.created_at 기준) - 예전 가입자는 값이 없을 수 있다 */}
            {user.created_at && (
              <p className="mt-3 rounded-full bg-cream px-3 py-1 text-xs text-muted">
                {new Date(user.created_at).toLocaleDateString('ko-KR', { year: 'numeric', month: 'long', day: 'numeric' })} 가입
              </p>
            )}
          </div>
          <nav className="card divide-y divide-line p-1.5">
            <Link to="/inventory" className="flex items-center justify-between rounded-xl px-4 py-3 text-sm font-medium hover:bg-cream">
              <span className="flex items-center gap-2.5"><Boxes size={17} className="text-muted" /> 내 식재료함</span>
              <ChevronRight size={16} className="text-muted" />
            </Link>
            <button type="button" onClick={onLogout} className="flex w-full items-center gap-2.5 rounded-xl px-4 py-3 text-left text-sm font-medium hover:bg-cream">
              <LogOut size={17} className="text-muted" /> 로그아웃
            </button>
          </nav>
        </aside>

        {/* 오른쪽: 설정 */}
        <div className="space-y-6">
          <LevelSection myLevel={myLevel} />

          <Section title="프로필">
            <div className="space-y-4">
              <div>
                <p className="field-label">닉네임</p>
                {isEditingName ? (
                  <form onSubmit={handleSaveName} className="flex gap-2">
                    <input
                      autoFocus
                      type="text"
                      aria-label="새 닉네임"
                      value={nameDraft}
                      onChange={(e) => setNameDraft(e.target.value)}
                      className="input"
                    />
                    <button type="submit" disabled={isSavingName} className="btn btn-primary rounded-2xl px-4" aria-label="닉네임 저장">
                      {isSavingName ? <Loader2 size={18} className="animate-spin" /> : <Check size={18} />}
                    </button>
                    <button
                      type="button"
                      onClick={() => { setIsEditingName(false); setNameDraft(user.user_name); }}
                      className="btn btn-secondary rounded-2xl px-4"
                      aria-label="취소"
                    >
                      <X size={18} />
                    </button>
                  </form>
                ) : (
                  <div className="flex items-center justify-between rounded-2xl border border-line px-4 py-3">
                    <span className="font-medium text-ink">{user.user_name}</span>
                    <button onClick={() => setIsEditingName(true)} className="btn btn-ghost px-3 py-1.5" aria-label="닉네임 수정">
                      <Pencil size={14} /> 변경
                    </button>
                  </div>
                )}
              </div>
              <div>
                <p className="field-label">이메일 <span className="font-normal">· 로그인에 쓰여 변경할 수 없어요</span></p>
                <p className="rounded-2xl bg-cream px-4 py-3 text-muted">{user.user_email}</p>
              </div>
            </div>
          </Section>

          <Section title="비밀번호 변경">
            <form onSubmit={handleChangePassword} className="space-y-4">
              <PasswordInput id="pw-current" label="현재 비밀번호" autoComplete="current-password" value={currentPw} onChange={(e) => setCurrentPw(e.target.value)} />
              <div className="grid gap-4 sm:grid-cols-2">
                <PasswordInput id="pw-new" label="새 비밀번호" autoComplete="new-password" value={newPw} onChange={(e) => setNewPw(e.target.value)} />
                <PasswordInput id="pw-new-confirm" label="새 비밀번호 확인" autoComplete="new-password" value={newPwConfirm} onChange={(e) => setNewPwConfirm(e.target.value)} />
              </div>
              <div className="flex justify-end">
                <button type="submit" disabled={isSavingPw} className="btn btn-primary">
                  {isSavingPw ? (<><Loader2 size={16} className="animate-spin" /> 변경 중...</>) : '비밀번호 변경'}
                </button>
              </div>
            </form>
          </Section>

          <Section title="내가 쓴 글" aside={myPosts?.length ? <span className="text-sm text-muted">{myPosts.length}개</span> : null}>
            {postsError ? (
              <div className="py-4 text-center" role="alert">
                <p className="text-sm text-danger">{postsError}</p>
                <button onClick={() => setPostsRetryCount((count) => count + 1)} className="btn btn-secondary mt-3">
                  다시 불러오기
                </button>
              </div>
            ) : myPosts === null ? (
              <div className="flex items-center justify-center py-6 text-muted">
                <Loader2 size={20} className="animate-spin" />
              </div>
            ) : myPosts.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted">아직 작성한 글이 없어요.</p>
            ) : (
              <ul className="-mx-2 divide-y divide-line">
                {myPosts.map((post) => (
                  <li key={post.post_id} className="flex items-center gap-2 px-2 py-2">
                    <Link to={`/community/${post.post_id}`} className="flex min-w-0 flex-1 items-center gap-3 rounded-xl py-1.5 hover:text-caramel">
                      <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${getPostCategoryStyle(post.category_name)}`}>{post.category_name}</span>
                      <span className="min-w-0 flex-1 truncate font-medium text-ink">{post.title}</span>
                      <span className="hidden shrink-0 text-xs text-muted sm:inline">{formatPostDate(post.created_at)} · 좋아요 {post.like_count}</span>
                    </Link>
                    <div className="flex shrink-0">
                      <Link to={`/community/${post.post_id}/edit`} aria-label={`${post.title} 수정`} className="icon-btn"><Pencil size={15} /></Link>
                      <button
                        type="button"
                        onClick={() => handleDeletePost(post)}
                        disabled={deletingPostId !== null}
                        aria-label={`${post.title} 삭제`}
                        className="icon-btn hover:text-danger"
                      >
                        {deletingPostId === post.post_id ? <Loader2 size={15} className="animate-spin" /> : <Trash2 size={15} />}
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Section>

          {/* 회원탈퇴 */}
          <div className="rounded-3xl border border-dashed border-line p-6">
            {!showWithdrawConfirm ? (
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="font-semibold text-ink">회원탈퇴</p>
                  <p className="mt-0.5 text-sm text-muted">작성한 글과 댓글은 삭제되지 않고 그대로 남아요.</p>
                </div>
                <button onClick={() => setShowWithdrawConfirm(true)} className="btn btn-secondary text-danger hover:text-danger">
                  탈퇴하기
                </button>
              </div>
            ) : (
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <p className="flex items-center gap-2 font-semibold text-danger">
                  <AlertTriangle size={18} /> 정말 탈퇴하시겠어요?
                </p>
                <div className="flex gap-2">
                  <button onClick={() => setShowWithdrawConfirm(false)} className="btn btn-secondary">취소</button>
                  <button onClick={handleWithdraw} disabled={isWithdrawing} className="btn btn-danger">
                    {isWithdrawing ? <Loader2 size={16} className="animate-spin" /> : '탈퇴 확인'}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

// ⭐ 레벨 진행도 · 활동별 경험치 · 레벨 안내
const LevelSection = ({ myLevel }) => {
  if (!myLevel) {
    return (
      <Section title="내 레벨">
        <p className="flex items-center gap-2 text-sm text-muted"><Loader2 size={16} className="animate-spin" /> 레벨 정보를 불러오는 중이에요.</p>
      </Section>
    );
  }

  const { level, exp, current_level_exp: currentExp, next_level_exp: nextExp, breakdown = {}, attended_today: attendedToday } = myLevel;
  const isMax = nextExp == null;
  const progress = isMax ? 100 : Math.round(((exp - currentExp) / (nextExp - currentExp)) * 100);

  return (
    <Section
      title="내 레벨"
      aside={
        <span className={`rounded-full px-3 py-1 text-xs font-semibold ${attendedToday ? 'bg-butter text-caramel' : 'bg-cream text-muted'}`}>
          {attendedToday ? '오늘 출석 완료' : '오늘 아직 출석 전'}
        </span>
      }
    >
      <div className="flex items-center justify-between text-sm">
        <span className="font-bold text-ink">Lv.{level} {myLevel.title}</span>
        <span className="text-muted">{isMax ? `${exp} EXP · 최고 레벨` : `${exp} / ${nextExp} EXP`}</span>
      </div>
      <div
        className="mt-2 h-3 overflow-hidden rounded-full bg-cream-deep"
        role="progressbar"
        aria-label="다음 레벨까지 진행도"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={progress}
      >
        <div className="h-full rounded-full bg-gradient-to-r from-honey to-caramel transition-[width] duration-500" style={{ width: `${progress}%` }} />
      </div>
      {!isMax && <p className="mt-2 text-xs text-muted">다음 레벨까지 {nextExp - exp} EXP 남았어요.</p>}

      <ul className="mt-5 grid gap-2 sm:grid-cols-2">
        {EXP_RULES.map((rule) => (
          <li key={rule.key} className="flex items-center justify-between rounded-2xl bg-cream px-4 py-3 text-sm">
            <span>
              <span className="font-semibold text-ink">{rule.label}</span>
              <span className="ml-1.5 text-xs text-muted">{rule.amount}</span>
            </span>
            <span className="font-bold text-caramel">+{breakdown[rule.key] ?? 0}</span>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-xs text-muted">본인이 누른 좋아요·별점은 경험치에 들어가지 않고, 글을 지우면 그 글로 얻은 경험치도 빠져요.</p>

      <ol className="mt-6 grid grid-cols-5 gap-2">
        {LEVELS.map((item) => {
          const reached = level >= item.level;
          return (
            <li key={item.level} className={`flex flex-col items-center rounded-2xl p-2 text-center ${item.level === level ? 'bg-butter ring-2 ring-honey' : ''}`}>
              <LevelAvatar level={item.level} className={`h-12 w-12 sm:h-14 sm:w-14 ${reached ? '' : 'opacity-40 grayscale'}`} />
              <span className="mt-1.5 text-xs font-bold text-ink">Lv.{item.level}</span>
              <span className="text-[11px] leading-tight text-muted">{item.title}</span>
              <span className="mt-0.5 text-[10px] text-muted">{item.requiredExp} EXP</span>
            </li>
          );
        })}
      </ol>
    </Section>
  );
};

const Section = ({ title, aside, children }) => (
  <section className="card p-6 sm:p-7">
    <div className="mb-5 flex items-center justify-between">
      <h2 className="text-lg font-bold">{title}</h2>
      {aside}
    </div>
    {children}
  </section>
);

export default MyPage;
