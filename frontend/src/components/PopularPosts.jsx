import { useState, useEffect } from 'react';
import { MessageCircle, Star, ThumbsUp, Loader2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { getPopularPosts } from '../api/api';

const PopularPosts = () => {
  const navigate = useNavigate();
  const [posts, setPosts] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [retryCount, setRetryCount] = useState(0);

  // 💡 서버에서 받은 게시글 중 인기글 5개를 불러옵니다.
  useEffect(() => {
    let cancelled = false;
    const loadPopular = async () => {
      setIsLoading(true);
      setError('');
      try {
        const data = await getPopularPosts(5);
        if (!cancelled) setPosts(data);
      } catch (err) {
        if (!cancelled) setError(err.message || '인기 게시글을 불러오지 못했습니다.');
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };
    loadPopular();
    // 화면을 떠난 뒤 도착한 응답은 반영하지 않습니다.
    return () => { cancelled = true; };
  }, [retryCount]);

  const handlePostClick = (postId) => {
    navigate(`/community/${postId}`);
    window.scrollTo(0, 0);
  };

  if (isLoading) {
    return (
      <div className="py-16 flex flex-col items-center text-[#A1887F]">
        <Loader2 size={32} className="animate-spin mb-3" />
        <p className="font-bold text-sm">인기 게시글을 불러오는 중...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="py-16 flex flex-col items-center text-[#A1887F]" role="alert">
        <p className="font-bold text-sm text-red-600 text-center">{error}</p>
        <button
          onClick={() => setRetryCount((count) => count + 1)}
          className="mt-3 font-bold text-sm underline underline-offset-4 hover:text-[#5D4037]"
        >
          다시 불러오기
        </button>
      </div>
    );
  }

  return (
    <div className="w-full">
      {/* 헤더 부분 */}
      <div className="flex justify-end gap-8 mb-4 px-6 text-[#A1887F] font-bold">
        <div className="flex items-center gap-1"><MessageCircle size={18}/> 댓글</div>
        <div className="flex items-center gap-1"><Star size={18}/> 리뷰</div>
        <div className="flex items-center gap-1"><ThumbsUp size={18}/> 추천</div>
      </div>

      {/* 게시물 목록 렌더링 부분 */}
      <div className="flex flex-col gap-3">
        {posts.length === 0 && (
          <p className="py-8 text-center text-sm font-bold text-gray-500">아직 등록된 게시글이 없어요.</p>
        )}
        {posts.map((post, index) => (
          <div
            key={post.post_id}
            onClick={() => handlePostClick(post.post_id)}
            className="group flex items-center justify-between bg-white p-4 rounded-2xl shadow-sm border border-orange-50 gap-4 cursor-pointer hover:bg-[#FFF9E7] hover:border-orange-200 hover:shadow-md transition-all duration-200"
          >
            {/* 왼쪽: 순위와 제목 */}
            <div className="flex items-center gap-4 flex-1 min-w-0">
               <span className={`text-xl font-black w-6 shrink-0 text-center ${index < 3 ? 'text-orange-500' : 'text-orange-300'}`}>
                {index + 1}
              </span>
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-gray-400 font-bold text-xs shrink-0">[{post.category_name}]</span>
                <span className="text-gray-800 font-semibold text-base truncate group-hover:text-orange-600 transition-colors">
                  {post.title}
                </span>
              </div>
            </div>

            {/* 오른쪽: 아이콘들 (comments 배열 → comment_count, rating → avg_star, likes → like_count) */}
            <div className="flex items-center gap-4 text-gray-500 text-sm shrink-0 font-medium">
              <div className="flex items-center gap-1"><MessageCircle size={16} /> {post.comment_count}</div>
              <div className="flex items-center gap-1"><Star size={16} className="text-orange-400 fill-orange-400" /> {post.avg_star}</div>
              <div className="flex items-center gap-1"><ThumbsUp size={16} /> {post.like_count}</div>
            </div>
          </div>
        ))}
      </div>

      {/* 전체 보기 버튼 */}
      <div className="mt-8 flex justify-center">
        <button
          onClick={() => {
            navigate('/community');
            window.scrollTo(0, 0);
          }}
          className="text-[#A1887F] font-bold text-sm hover:text-[#5D4037] underline underline-offset-4 decoration-2 transition-colors"
        >
          전체 게시글 보러 가기
        </button>
      </div>
    </div>
  );
};

export default PopularPosts;
