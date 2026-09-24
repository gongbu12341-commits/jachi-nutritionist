import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Star, MessageCircle, User, ArrowLeft, Send, Eye, Loader2, ThumbsUp, Pencil, Trash2, Check, X } from 'lucide-react';

import { getPost, createComment, updateComment, deleteComment, getCurrentUser, ratePost, unratePost, toggleLike, updatePost, deletePost } from '../api/api';
import { formatRelativeTime } from '../utils/utils';
import { useAuthGuard } from '../hooks/useAuthGuard';
import { useNotice } from '../context/NoticeContext';
import WritePostModal from '../components/WritePostModal';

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

  // ✏️ 본인 글 수정 / 🗑 삭제
  const [showEditModal, setShowEditModal] = useState(false);
  const [isDeletingPost, setIsDeletingPost] = useState(false);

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

  // ✏️ 게시글 수정: PATCH /posts/{id}
  //    실패하면 예외를 그대로 올려 모달이 열린 채로 오류 문구를 보여주게 한다.
  const handleUpdatePost = async (form) => {
    const updated = await updatePost(id, {
      category_name: form.category,
      title: form.title,
      content: form.content,
      ingredients: form.ingredients,
      recipe_price: form.recipe_price,
      calories: form.calories,
      image_url: form.image_url,
    });
    setPost(updated);
    setCommentList([...(updated.comments ?? [])]);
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
      <div className="flex flex-col items-center justify-center min-h-[60vh] text-gray-400">
        <Loader2 size={40} className="animate-spin mb-4 text-orange-300" />
        <p className="font-bold">게시글을 불러오는 중...</p>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh]">
        <p role="alert" className="font-bold text-gray-500 mb-4">{loadError}</p>
        <button onClick={() => setRetryCount((count) => count + 1)} className="px-6 py-2 bg-orange-400 text-white rounded-full font-bold">다시 시도</button>
      </div>
    );
  }

  if (!post) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh]">
        <h2 className="text-2xl font-bold text-gray-500 mb-4">게시글을 찾을 수 없습니다. 🤔</h2>
        <button onClick={() => navigate(-1)} className="px-6 py-2 bg-orange-400 text-white rounded-full font-bold">뒤로 가기</button>
      </div>
    );
  }

  // 작성자 본인인지 판정한다. user_id는 GET /posts/{id} 응답에 들어 있다.
  const isMyPost = post.user_id != null && post.user_id === getCurrentUser()?.user_id;

  return (
    <div className="max-w-4xl mx-auto p-4 sm:p-6 pt-10 animate-in fade-in duration-300">

      <div className="flex items-center justify-between gap-3 mb-6">
        <button onClick={() => navigate(-1)} className="flex items-center gap-2 text-gray-500 hover:text-orange-600 transition-colors font-bold">
          <ArrowLeft size={20} /> <span>목록으로 돌아가기</span>
        </button>

        {/* 내 글에만 노출한다. 서버도 소유권을 다시 확인하므로 화면 조작만으로는 남의 글을 못 건드린다. */}
        {isMyPost && (
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => setShowEditModal(true)}
              disabled={isDeletingPost}
              className="flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-bold text-gray-600 bg-gray-100 hover:bg-gray-200 disabled:opacity-50 transition-colors"
            >
              <Pencil size={15} /> 수정
            </button>
            <button
              onClick={handleDeletePost}
              disabled={isDeletingPost}
              className="flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-bold text-red-500 bg-red-50 hover:bg-red-100 disabled:opacity-50 transition-colors"
            >
              {isDeletingPost ? <Loader2 size={15} className="animate-spin" /> : <Trash2 size={15} />}
              {isDeletingPost ? '삭제 중...' : '삭제'}
            </button>
          </div>
        )}
      </div>

      <div className="bg-white rounded-[30px] sm:rounded-[40px] shadow-sm border border-orange-50 overflow-hidden">

        {/* 💡 img → image_url */}
        {post.image_url && post.image_url.length > 0 ? (
          <img src={post.image_url} alt={post.title} className="w-full h-64 sm:h-80 object-cover" />
        ) : (
          <div className="w-full h-64 sm:h-80 bg-gray-100 flex items-center justify-center text-gray-400 font-bold">
            이미지가 없는 게시글입니다.
          </div>
        )}

        <div className="p-6 sm:p-10">
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-4 gap-4">
            <div>
              <h1 className="text-2xl sm:text-3xl font-black text-gray-800 mb-2">{post.title}</h1>
              <div className="flex items-center gap-3 text-sm sm:text-base text-gray-500 font-medium flex-wrap">
                {/* 💡 rating → avg_star (Post_rating AVG), 참여 수(rating_count)도 함께 표시 */}
                <span className="flex items-center gap-1 text-orange-400 font-bold">
                  <Star size={18} fill="currentColor" /> {post.avg_star} ({post.rating_count})
                </span>
                <span>|</span>
                <span className="flex items-center gap-1"><User size={16} /> {post.author_name}</span>
                <span>|</span>
                <span className="flex items-center gap-1"><Eye size={16} /> {post.view_count}</span>
                <span className="text-gray-400">{formatRelativeTime(post.created_at)}</span>
              </div>
            </div>

            {/* 자유게시판이 아니면 예상 비용/칼로리 표시 */}
            {post.category_name !== '자유게시판' && (post.recipe_price != null || post.calories != null) && (
              <div className="flex flex-col gap-2 items-end">
                {post.recipe_price != null && (
                  <div className="text-xl sm:text-2xl font-bold text-orange-600 bg-orange-50 px-4 py-2 rounded-xl">
                    예상 비용: {post.recipe_price.toLocaleString()}원
                  </div>
                )}
                {post.calories != null && (
                  <div className="text-base sm:text-lg font-bold text-green-600 bg-green-50 px-4 py-2 rounded-xl">
                    예상 칼로리: {post.calories.toLocaleString()} kcal
                  </div>
                )}
              </div>
            )}
          </div>

          {/* 재료 태그 */}
          {post.ingredients && post.ingredients.length > 0 && (
            <div className="mt-6">
              <h3 className="text-sm font-bold text-gray-500 mb-2">재료</h3>
              <div className="flex flex-wrap gap-2">
                {post.ingredients.map((item) => (
                  <span key={item} className="px-3 py-1.5 bg-orange-100 text-orange-700 rounded-full text-sm font-bold">
                    {item}
                  </span>
                ))}
              </div>
            </div>
          )}

          <hr className="my-8 border-gray-100" />

          <div className="text-gray-700 leading-relaxed text-base sm:text-lg mb-10 break-keep">
            {post.content}
          </div>

          {/* 👍 좋아요 버튼 (신규): Post_like 토글 - 누르면 +1, 다시 누르면 취소 */}
          <div className="flex justify-center mb-6">
            <button
              onClick={handleToggleLike}
              disabled={isLiking}
              className={`flex items-center gap-2 px-8 py-3 rounded-full font-black text-base border-2 transition-all shadow-sm hover:scale-105 active:scale-95 ${
                liked
                  ? 'bg-orange-500 border-orange-500 text-white'
                  : 'bg-white border-orange-200 text-orange-500 hover:bg-orange-50'
              }`}
            >
              <ThumbsUp size={20} className={liked ? 'fill-white' : ''} />
              좋아요 {post.like_count}
            </button>
          </div>

          {/* ⭐ 별점 남기기 (신규): 댓글 별점이 사라지고 게시글 단위 별점으로 변경 */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-orange-50/60 border border-orange-100 rounded-2xl px-6 py-4 mb-10">
            <span className="font-bold text-[#5D4037] text-sm sm:text-base">
              {myStar > 0
                ? '별점이 등록되었어요! 같은 별을 다시 누르면 취소, 다른 별을 누르면 변경돼요.'
                : '이 글이 도움이 되었다면 별점을 남겨주세요!'}
            </span>
            <div className="flex gap-1" onMouseLeave={() => setHoverStar(0)}>
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  onClick={() => handleRate(star)}
                  disabled={isRating}
                  onMouseEnter={() => setHoverStar(star)}
                  className="transition-transform hover:scale-110"
                  aria-label={`별점 ${star}점`}
                >
                  <Star
                    size={26}
                    className={(hoverStar || myStar) >= star ? 'text-yellow-400' : 'text-gray-300'}
                    fill={(hoverStar || myStar) >= star ? 'currentColor' : 'none'}
                  />
                </button>
              ))}
            </div>
          </div>

          <div className="bg-[#FFF9E7]/50 rounded-3xl p-6 sm:p-8">
            <h3 className="text-xl font-bold text-gray-800 mb-6 flex items-center gap-2">
              <MessageCircle size={22} /> 댓글 ({commentList.length})
            </h3>

            <div className="space-y-4 sm:space-y-6 mb-8 max-h-[400px] overflow-y-auto pr-2 scrollbar-hide">
              {/* 댓글 작성자, 내용, 작성 시각을 표시한다. */}
              {commentList.map(comment => (
                <div key={comment.comment_id} className="bg-white p-4 sm:p-5 rounded-2xl shadow-sm border border-orange-50">
                  <div className="flex justify-between items-center mb-2">
                    <span className="font-bold text-gray-800 text-sm sm:text-base">{comment.user_name}</span>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-gray-400 font-medium">{formatRelativeTime(comment.created_at)}</span>
                      {comment.user_id === getCurrentUser()?.user_id && (
                        <>
                          <button
                            onClick={() => { setEditingCommentId(comment.comment_id); setEditCommentText(comment.content); }}
                            disabled={changingCommentId !== null}
                            aria-label="댓글 수정"
                            className="text-gray-400 hover:text-orange-500"
                          >
                            <Pencil size={14} />
                          </button>
                          <button
                            onClick={() => handleDeleteComment(comment.comment_id)}
                            disabled={changingCommentId !== null}
                            aria-label="댓글 삭제"
                            className="text-gray-400 hover:text-red-500"
                          >
                            <Trash2 size={14} />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                  {editingCommentId === comment.comment_id ? (
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={editCommentText}
                        disabled={changingCommentId === comment.comment_id}
                        onChange={(e) => setEditCommentText(e.target.value)}
                        maxLength={500}
                        className="flex-1 p-2 rounded-xl border border-orange-100 focus:outline-none focus:border-orange-300 text-sm"
                      />
                      <button onClick={() => handleEditComment(comment.comment_id)} aria-label="댓글 수정 완료" className="text-green-500"><Check size={17} /></button>
                      <button onClick={() => { setEditingCommentId(null); setEditCommentText(''); }} aria-label="댓글 수정 취소" className="text-gray-400"><X size={17} /></button>
                    </div>
                  ) : (
                    <p className="text-gray-600 text-sm">{comment.content}</p>
                  )}
                </div>
              ))}
              {commentList.length === 0 && (
                <p className="text-center text-sm text-gray-400 font-bold py-6">아직 댓글이 없어요. 첫 댓글을 남겨보세요!</p>
              )}
            </div>

            <div className="relative flex items-center">
              <input
                type="text"
                placeholder="칭찬 한마디를 남겨주세요!"
                value={inputText}
                disabled={isCommenting}
                onChange={(e) => setInputText(e.target.value)}
                onKeyDown={handleKeyDown}
                maxLength={500}
                className="w-full p-4 pr-16 rounded-2xl border border-orange-100 focus:outline-none focus:border-orange-300 focus:ring-2 focus:ring-orange-100 transition-all text-sm sm:text-base"
              />
              {/* 💡 maxLength 500: Comment.content VARCHAR(500) 제약과 맞춤 */}
              <button
                onClick={handleAddComment}
                disabled={isCommenting || !inputText.trim()}
                aria-label={isCommenting ? '댓글 저장 중' : '댓글 등록'}
                className="absolute right-2 p-2.5 bg-[#FBC02D] text-white rounded-xl hover:bg-[#F9A825] transition-colors"
              >
                {isCommenting ? <Loader2 size={18} className="animate-spin" /> : <Send size={18} />}
              </button>
            </div>
            {commentError && <p role="alert" className="text-sm text-red-500 mt-2">{commentError}</p>}
          </div>
        </div>
      </div>

      {/* 글쓰기 모달을 그대로 재사용한다. initialValue가 있으면 수정 모드로 열린다. */}
      {showEditModal && (
        <WritePostModal
          initialValue={post}
          onClose={() => setShowEditModal(false)}
          onSave={handleUpdatePost}
        />
      )}
    </div>
  );
};

export default RecipeDetail;
