import CookWave from "../components/cookwave/CookWave";
import { useState, useEffect, useMemo, useRef } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import { Star, MessageCircle, ArrowLeft, Send, Eye, Loader2, ThumbsUp, Pencil, Trash2, Check, X, CircleCheck, UtensilsCrossed, Boxes } from 'lucide-react';

import { getPost, createComment, updateComment, deleteComment, getCurrentUser, ratePost, unratePost, toggleLike, deletePost, getInventoryList } from '../api/api';
import { formatRelativeTime } from '../utils/utils';
import { FREE_BOARD, formatPostDate, getPostCategoryStyle } from '../utils/postCategories';
import { buildPantryNames, hasIngredient } from '../utils/recipeMatch';
import { useAuthGuard } from '../hooks/useAuthGuard';
import ToolIcon from '../components/ToolIcon';
import LevelAvatar from '../components/LevelAvatar';
import LevelBadge from '../components/LevelBadge';
import { useNotice } from '../context/NoticeContext';

const RecipeDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const requireLogin = useAuthGuard(); // 💡 눈팅은 자유, 액션은 로그인 필수
  const { notify, confirm } = useNotice();

  const [post, setPost] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [inputText, setInputText] = useState('');
  const [commentList, setCommentList] = useState([]);
  const [loadError, setLoadError] = useState('');
  const [retryCount, setRetryCount] = useState(0);
  const [commentError, setCommentError] = useState('');
  const [isCommenting, setIsCommenting] = useState(false);
  const [editingCommentId, setEditingCommentId] = useState(null);
  const [editCommentText, setEditCommentText] = useState('');
  const [changingCommentId, setChangingCommentId] = useState(null);
  const commentPending = useRef(false); // 버튼과 Enter가 연속 실행되어도 한 번만 요청합니다.
  const detailRequest = useRef(null); // 같은 진입의 StrictMode 재실행은 동일한 요청을 공유합니다.
  const pageVersion = useRef(0); // 이전 게시글의 늦은 응답을 구분합니다.

  // 게시글 단위 별점
  const [myStar, setMyStar] = useState(0);       // 내가 선택한 별점
  const [hoverStar, setHoverStar] = useState(0); // 마우스 오버 미리보기

  // 👍 좋아요 (Post_like 테이블: 유저당 1회, 다시 누르면 취소되는 토글)
  const [liked, setLiked] = useState(false);
  const [isLiking, setIsLiking] = useState(false); // 연타 방지
  const [isRating, setIsRating] = useState(false);

  // 🗑 본인 글 삭제 (수정은 /community/:id/edit 화면에서 한다)
  const [isDeletingPost, setIsDeletingPost] = useState(false);

  // 🥕 로그인 상태면 식재료함을 불러와 재료 목록에 보유 여부를 표시한다.
  const [pantry, setPantry] = useState([]);
  const isLoggedIn = Boolean(getCurrentUser());
  useEffect(() => {
    if (!isLoggedIn) return;
    getInventoryList().then((data) => setPantry(data.items), () => {});
  }, [isLoggedIn]);
  const pantryNames = useMemo(() => buildPantryNames(pantry), [pantry]);

  // 💡 GET /posts/{id} (조회수 증가 포함)
  useEffect(() => {
    const version = ++pageVersion.current;
    window.scrollTo(0, 0);
    const loadPost = async () => {
      setIsLoading(true);
      setLoadError('');
      setCommentError('');
      setInputText('');
      setPost(null);
      setCommentList([]);
      setIsCommenting(false);
      setIsLiking(false);
      setIsRating(false);
      commentPending.current = false;
      try {
        // cleanup에서 요청을 지우지 않습니다. StrictMode의 재실행도 같은 응답을
        // 구독하되, 아래 pageVersion 검사로 현재 화면만 갱신합니다.
        // 실제 재진입은 새 ref를 사용하고, 게시글 변경/재시도는 새 요청을 만듭니다.
        if (detailRequest.current?.id !== id || detailRequest.current?.retryCount !== retryCount) {
          detailRequest.current = { id, retryCount, promise: getPost(id) };
        }
        const data = await detailRequest.current.promise;
        if (pageVersion.current !== version) return;
        setPost(data);
        setCommentList([...(data?.comments ?? [])]);
        setLiked(data?.liked ?? false);   // 서버가 알려주는 내 좋아요 여부
        setMyStar(data?.my_star ?? 0);    // 서버가 알려주는 내 별점 (없으면 0)
      } catch (err) {
        if (pageVersion.current === version) setLoadError(err.message);
      } finally {
        if (pageVersion.current === version) setIsLoading(false);
      }
    };
    loadPost();
    return () => { pageVersion.current += 1; };
  }, [id, retryCount]);

  // 댓글 작성: POST /posts/{id}/comments
  const handleAddComment = async () => {
    if (commentPending.current) return;
    if (!requireLogin()) return; // 💬 댓글은 로그인 필수
    const content = inputText.trim();
    if (!content) return;
    const version = pageVersion.current;
    commentPending.current = true;
    setIsCommenting(true);
    setCommentError('');
    try {
      const newComment = await createComment(id, content);
      if (pageVersion.current !== version) return;
      // DB가 발급한 댓글 ID로 확인하고 화면에는 한 번만 추가합니다.
      setCommentList((prev) => prev.some((comment) => comment.comment_id === newComment.comment_id)
        ? prev : [...prev, newComment]);
      setInputText('');
    } catch (err) {
      if (pageVersion.current === version) setCommentError(err.message);
    } finally {
      if (pageVersion.current === version) {
        commentPending.current = false;
        setIsCommenting(false);
      }
    }
  };

  const handleEditComment = async (commentId) => {
    const content = editCommentText.trim();
    if (!content || changingCommentId !== null) return;
    setChangingCommentId(commentId);
    setCommentError('');
    try {
      const updatedComment = await updateComment(commentId, content);
      setCommentList((prev) => prev.map((comment) =>
        comment.comment_id === commentId ? updatedComment : comment));
      setEditingCommentId(null);
      setEditCommentText('');
    } catch (err) {
      setCommentError(err.message);
    } finally {
      setChangingCommentId(null);
    }
  };

  const handleDeleteComment = async (commentId) => {
    if (changingCommentId !== null) return;
    if (!(await confirm('댓글을 삭제할까요?'))) return;
    setChangingCommentId(commentId);
    setCommentError('');
    try {
      await deleteComment(commentId);
      setCommentList((prev) => prev.filter((comment) => comment.comment_id !== commentId));
    } catch (err) {
      setCommentError(err.message);
    } finally {
      setChangingCommentId(null);
    }
  };

  // 👍 좋아요 토글: POST /posts/{id}/like
  //    Post_like는 (user_id, post_id) 복합 PK → 중복 좋아요가 원천 차단되고,
  //    이미 눌렀으면 취소(DELETE) 처리됩니다.
  const handleToggleLike = async () => {
    if (!requireLogin()) return; // 👍 좋아요는 로그인 필수 (Post_like에 user_id 필요)
    if (isLiking) return;
    const version = pageVersion.current;
    setIsLiking(true);
    try {
      const result = await toggleLike(id);
      if (pageVersion.current !== version) return;
      setLiked(result.liked);
      setPost((prev) => ({ ...prev, like_count: result.like_count }));
    } catch (err) {
      if (pageVersion.current === version) notify(err.message);
    } finally {
      if (pageVersion.current === version) setIsLiking(false);
    }
  };

  // ⭐ 별점 등록/변경/취소
  //    - 새 별 클릭        → PUT /posts/{id}/rating (등록 또는 UPSERT 갱신)
  //    - 이미 준 별 재클릭 → DELETE /posts/{id}/rating (취소)
  const handleRate = async (star) => {
    if (!requireLogin()) return; // ⭐ 별점은 로그인 필수 (Post_rating에 user_id 필요)
    if (isRating) return;
    const version = pageVersion.current;
    setIsRating(true);
    try {
      const result = star === myStar
        ? await unratePost(id)   // 같은 별을 다시 누르면 취소
        : await ratePost(id, star);
      if (pageVersion.current !== version) return;
      setMyStar(result.my_star);
      setPost((prev) => ({ ...prev, avg_star: result.avg_star, rating_count: result.rating_count }));
    } catch (err) {
      if (pageVersion.current === version) notify(err.message);
    } finally {
      if (pageVersion.current === version) setIsRating(false);
    }
  };

  // 🗑 게시글 삭제: DELETE /posts/{id}
  //    Post를 지우면 댓글·좋아요·별점은 FK의 ON DELETE CASCADE로 함께 사라진다.
  const handleDeletePost = async () => {
    if (isDeletingPost) return;
    const accepted = await confirm('게시글을 삭제할까요? 댓글과 좋아요도 함께 사라지며 되돌릴 수 없습니다.');
    if (!accepted) return;
    setIsDeletingPost(true);
    try {
      await deletePost(id);
      navigate('/community', { replace: true });
    } catch (err) {
      notify(err.message);
      setIsDeletingPost(false); // 목록으로 못 넘어갔으니 버튼을 다시 살린다.
    }
  };

  const handleKeyDown = (e) => {
    // 한글 조합을 확정하는 Enter는 댓글 등록으로 처리하지 않습니다.
    if (e.nativeEvent.isComposing || e.keyCode === 229) return;
    if (e.key === 'Enter') {
      e.preventDefault();
      handleAddComment();
    }
  };

  if (isLoading) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center text-muted" role="status">
        <Loader2 size={30} className="mb-3 animate-spin" />
        <p className="text-sm">게시글을 불러오는 중...</p>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4">
        <p role="alert" className="text-muted">{loadError}</p>
        <button onClick={() => setRetryCount((count) => count + 1)} className="btn btn-primary">다시 시도</button>
      </div>
    );
  }

  if (!post) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4">
        <h2 className="text-xl font-bold">게시글을 찾을 수 없습니다.</h2>
        <button onClick={() => navigate(-1)} className="btn btn-primary">뒤로 가기</button>
      </div>
    );
  }

  // 작성자 본인인지 판정한다. user_id는 GET /posts/{id} 응답에 들어 있다.
  const me = getCurrentUser();
  const isMyPost = post.user_id != null && post.user_id === me?.user_id;
  const isRecipe = post.category_name !== FREE_BOARD;
  const detail = post.recipe_detail;
  // 재료: 새 글은 분량이 있는 recipe_detail, 예전 글은 재료 태그만 쓴다.
  const ingredientRows = detail?.ingredients?.length
    ? detail.ingredients
    : (post.ingredients ?? []).map((name) => ({ name, amount: '' }));
  const steps = detail?.steps ?? [];
  const tools = detail?.tools ?? [];
  const hasPantry = pantryNames.length > 0;
  const ownedCount = hasPantry ? ingredientRows.filter((item) => hasIngredient(pantryNames, item.name)).length : 0;

  const ownerActions = isMyPost && (
    <div className="flex shrink-0 items-center gap-2">
      <button onClick={() => navigate(`/community/${id}/edit`, { state: { post } })} disabled={isDeletingPost} className="btn btn-secondary">
        <Pencil size={15} /> 수정
      </button>
      <button onClick={handleDeletePost} disabled={isDeletingPost} className="btn btn-secondary text-danger hover:text-danger">
        {isDeletingPost ? <Loader2 size={15} className="animate-spin" /> : <Trash2 size={15} />}
        {isDeletingPost ? '삭제 중...' : '삭제'}
      </button>
    </div>
  );

  const reactions = (
    <div className="flex flex-col gap-4 rounded-3xl bg-cream-deep/60 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
      <div>
        <p className="font-semibold text-ink">이 글이 도움이 되었나요?</p>
        <p className="mt-0.5 text-sm text-muted">
          {myStar > 0 ? '같은 별을 다시 누르면 취소, 다른 별을 누르면 변경돼요.' : '별점과 좋아요로 마음을 전해 주세요.'}
        </p>
      </div>
      <div className="flex items-center gap-4">
        <div className="flex" onMouseLeave={() => setHoverStar(0)}>
          {[1, 2, 3, 4, 5].map((star) => (
            <button
              key={star}
              onClick={() => handleRate(star)}
              disabled={isRating}
              onMouseEnter={() => setHoverStar(star)}
              className="p-0.5 transition-transform hover:scale-110"
              aria-label={`별점 ${star}점`}
            >
              <Star
                size={24}
                className={(hoverStar || myStar) >= star ? 'text-amber-400' : 'text-muted/30'}
                fill={(hoverStar || myStar) >= star ? 'currentColor' : 'none'}
              />
            </button>
          ))}
        </div>
        {/* 👍 Post_like 토글 - 누르면 +1, 다시 누르면 취소 */}
        <button onClick={handleToggleLike} disabled={isLiking} aria-pressed={liked} className={`btn ${liked ? 'btn-accent' : 'btn-secondary'}`}>
          <ThumbsUp size={16} className={liked ? 'fill-white' : ''} />
          {post.like_count}
        </button>
      </div>
    </div>
  );

  const comments = (
    <section>
      <h2 className="flex items-center gap-2 text-xl font-bold">
        <MessageCircle size={20} /> 댓글 <span className="font-normal text-muted">{commentList.length}</span>
      </h2>

      <div className="relative mt-5 flex items-center">
        <input
          type="text"
          placeholder={isLoggedIn ? '따뜻한 한마디를 남겨주세요' : '로그인하고 댓글을 남겨보세요'}
          aria-label="댓글 입력"
          value={inputText}
          disabled={isCommenting}
          onChange={(e) => setInputText(e.target.value)}
          onKeyDown={handleKeyDown}
          maxLength={500}
          className="input py-3.5 pr-14"
        />
        {/* 💡 maxLength 500: Comment.content VARCHAR(500) 제약과 맞춤 */}
        <button
          onClick={handleAddComment}
          disabled={isCommenting || !inputText.trim()}
          aria-label={isCommenting ? '댓글 저장 중' : '댓글 등록'}
          className="absolute right-2 flex h-10 w-10 items-center justify-center rounded-xl bg-espresso text-white transition-colors hover:bg-caramel-dark hover:text-on-accent disabled:opacity-30"
        >
          {isCommenting ? <Loader2 size={17} className="animate-spin" /> : <Send size={17} />}
        </button>
      </div>
      {commentError && <p role="alert" className="mt-2 text-sm text-danger">{commentError}</p>}

      <ul className="mt-6 divide-y divide-line">
        {commentList.map((comment) => (
          <li key={comment.comment_id} className="flex gap-3 py-4">
            <LevelAvatar level={comment.user_level} className="h-9 w-9 shrink-0" />
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <p className="flex flex-wrap items-center gap-x-1.5 text-sm">
                  <span className="font-semibold text-ink">{comment.user_name}</span>
                  <LevelBadge level={comment.user_level} />
                  <span className="ml-0.5 text-xs text-muted">{formatRelativeTime(comment.created_at)}</span>
                </p>
                {comment.user_id === me?.user_id && editingCommentId !== comment.comment_id && (
                  <div className="flex">
                    <button
                      onClick={() => { setEditingCommentId(comment.comment_id); setEditCommentText(comment.content); }}
                      disabled={changingCommentId !== null}
                      aria-label="댓글 수정"
                      className="icon-btn h-8 w-8"
                    >
                      <Pencil size={14} />
                    </button>
                    <button
                      onClick={() => handleDeleteComment(comment.comment_id)}
                      disabled={changingCommentId !== null}
                      aria-label="댓글 삭제"
                      className="icon-btn h-8 w-8 hover:text-danger"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                )}
              </div>
              {editingCommentId === comment.comment_id ? (
                <div className="mt-2 flex items-center gap-1.5">
                  <input
                    type="text"
                    value={editCommentText}
                    disabled={changingCommentId === comment.comment_id}
                    onChange={(e) => setEditCommentText(e.target.value)}
                    maxLength={500}
                    aria-label="댓글 수정 내용"
                    className="input py-2 text-sm"
                  />
                  <button onClick={() => handleEditComment(comment.comment_id)} aria-label="댓글 수정 완료" className="icon-btn text-caramel"><Check size={17} /></button>
                  <button onClick={() => { setEditingCommentId(null); setEditCommentText(''); }} aria-label="댓글 수정 취소" className="icon-btn"><X size={17} /></button>
                </div>
              ) : (
                <p className="mt-1 break-words text-[15px] leading-relaxed text-body">{comment.content}</p>
              )}
            </div>
          </li>
        ))}
      </ul>
      {commentList.length === 0 && (
        <p className="py-8 text-center text-sm text-muted">아직 댓글이 없어요. 첫 댓글을 남겨보세요!</p>
      )}
    </section>
  );

  const byline = (
    <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted">
      <span className="flex items-center gap-2">
        <LevelAvatar level={post.author_level} className="h-8 w-8" />
        <span>By <b className="font-semibold text-ink">{post.author_name}</b></span>
        <LevelBadge level={post.author_level} />
      </span>
      <span>{formatPostDate(post.created_at)}</span>
      <span className="flex items-center gap-1"><Eye size={15} /> {post.view_count}</span>
    </div>
  );

  // 🗒 자유게시판: 제목 · 사진 · 본문만 있는 단정한 글
  if (!isRecipe) {
    return (
      <article className="mx-auto max-w-3xl animate-fade-up px-5 pb-8 pt-8 sm:px-8">
        <div className="mb-8 flex items-center justify-between gap-3">
          <button onClick={() => navigate(-1)} className="btn btn-ghost -ml-3 px-3"><ArrowLeft size={18} /> 목록으로</button>
          {ownerActions}
        </div>
        <span className={`inline-block rounded-full px-3 py-1 text-xs font-semibold ${getPostCategoryStyle(post.category_name)}`}>{post.category_name}</span>
        <h1 className="mt-4 text-3xl font-extrabold leading-tight sm:text-4xl">{post.title}</h1>
        {byline}
        {post.image_url && <img src={post.image_url} alt={post.title} className="mt-8 w-full rounded-[28px] object-cover" />}
        <div className="mt-8 whitespace-pre-line text-[16px] leading-[1.85] text-body">{post.content}</div>
        <div className="mt-12">{reactions}</div>
        <div className="mt-12">{comments}</div>
      </article>
    );
  }

  // 🍳 레시피: 왼쪽 제목·정보·도구·조리 순서 / 오른쪽 사진·재료
  const meta = [
    { label: '조리 시간', value: detail?.cook_time != null ? `${detail.cook_time}분` : null },
    { label: '분량', value: detail?.servings != null ? `${detail.servings}인분` : null },
    { label: '예상 비용', value: post.recipe_price != null ? `${post.recipe_price.toLocaleString()}원` : null },
    { label: '칼로리', value: post.calories != null ? `${post.calories.toLocaleString()}kcal` : null },
  ].filter((m) => m.value);

  return (
    <article className="mx-auto max-w-6xl animate-fade-up px-5 pb-8 pt-8 sm:px-8">
      <div className="mb-6 flex items-center justify-between gap-3">
        <button onClick={() => navigate(-1)} className="btn btn-ghost -ml-3 px-3"><ArrowLeft size={18} /> 목록으로</button>
        {ownerActions}
      </div>

      <div className="grid gap-10 lg:grid-cols-[1fr_400px] lg:gap-14">
        <div className="min-w-0 space-y-12">
          <header>
            <span className={`inline-block rounded-full px-3 py-1 text-xs font-semibold ${getPostCategoryStyle(post.category_name)}`}>{post.category_name}</span>
            <h1 className="mt-4 text-4xl font-extrabold leading-[1.15] sm:text-5xl">{post.title}</h1>
            {byline}

            {/* 요약 정보 줄 (조리 시간 · 분량 · 비용 · 칼로리 · 별점) */}
            <dl className="mt-7 flex flex-wrap gap-x-8 gap-y-4">
              {meta.map((m) => (
                <div key={m.label}>
                  <dt className="text-xs text-muted">{m.label}</dt>
                  <dd className="mt-0.5 text-lg font-bold text-ink">{m.value}</dd>
                </div>
              ))}
              {/* 💡 rating → avg_star (Post_rating AVG), 참여 수(rating_count)도 함께 표시 */}
              <div>
                <dt className="text-xs text-muted">{post.rating_count}개 평가</dt>
                <dd className="mt-1 flex items-center gap-0.5" aria-label={`평균 별점 ${post.avg_star}점`}>
                  {[1, 2, 3, 4, 5].map((star) => (
                    <Star key={star} size={16} className={post.avg_star >= star - 0.25 ? 'fill-amber-400 text-amber-400' : 'text-muted/30'} />
                  ))}
                  <span className="ml-1 text-sm font-semibold text-ink">{post.avg_star}</span>
                </dd>
              </div>
            </dl>

            <p className="mt-7 whitespace-pre-line text-[17px] leading-[1.8] text-body">{post.content}</p>
          </header>

          {tools.length > 0 && (
            <section>
              <h2 className="text-2xl font-bold">필요한 도구</h2>
              <ul className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
                {tools.map((tool) => (
                  <li key={tool} className="card flex flex-col items-center gap-2 px-3 py-5 text-center">
                    <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-cream text-caramel"><ToolIcon name={tool} size={22} /></span>
                    <span className="text-sm font-medium text-ink">{tool}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {steps.length > 0 && (
            <section>
              <CookWave key={id} title={post.title} steps={steps} ingredients={ingredientRows} />
              <h2 className="text-2xl font-bold">이렇게 만들어요</h2>
              <ol className="mt-5 space-y-5">
                {steps.map((step, index) => (
                  <li key={index} className="flex gap-4">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-cream-deep text-base font-bold text-ink">{index + 1}</span>
                    <p className="whitespace-pre-line pt-1.5 text-[16px] leading-relaxed text-body">{step}</p>
                  </li>
                ))}
              </ol>
            </section>
          )}

          {reactions}
          {comments}
        </div>

        {/* 오른쪽: 사진 · 재료 */}
        <aside className="order-first space-y-6 lg:order-none lg:sticky lg:top-28 lg:self-start">
          {post.image_url ? (
            <img src={post.image_url} alt={post.title} className="aspect-square w-full rounded-[28px] object-cover shadow-soft" />
          ) : (
            <div className="flex aspect-[4/3] w-full items-center justify-center rounded-[28px] bg-butter lg:aspect-square">
              <UtensilsCrossed size={42} strokeWidth={1.4} className="text-caramel/40" />
            </div>
          )}

          {ingredientRows.length > 0 && (
            <section className="rounded-3xl bg-cream-deep/70 p-6">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-2xl font-bold">재료</h2>
                {detail?.servings != null && <span className="rounded-full bg-paper px-3 py-1 text-xs font-semibold text-ink">{detail.servings}인분 기준</span>}
              </div>
              {hasPantry && (
                <p className="mt-2 text-sm text-caramel">식재료함에 {ingredientRows.length}개 중 <b>{ownedCount}개</b>가 있어요</p>
              )}
              <ul className="mt-4 space-y-2.5">
                {ingredientRows.map((item, index) => {
                  const owned = hasPantry && hasIngredient(pantryNames, item.name);
                  return (
                    <li key={`${item.name}-${index}`} className="flex items-center gap-3 text-[15px]">
                      {owned
                        ? <CircleCheck size={20} className="shrink-0 fill-caramel text-white" aria-label="보유" />
                        : <CircleCheck size={20} className="shrink-0 text-muted/40" aria-hidden="true" />}
                      <span className={owned ? 'font-medium text-ink' : 'text-body'}>
                        {item.amount && <b className="mr-1.5 font-semibold text-ink">{item.amount}</b>}
                        {item.name}
                      </span>
                    </li>
                  );
                })}
              </ul>
              {isLoggedIn && (
                <Link to="/inventory" className="btn mt-6 rounded-xl border-2 border-caramel bg-paper text-caramel hover:bg-butter">
                  <Boxes size={16} /> 내 식재료함 보기
                </Link>
              )}
            </section>
          )}
        </aside>
      </div>
    </article>
  );
};

export default RecipeDetail;
