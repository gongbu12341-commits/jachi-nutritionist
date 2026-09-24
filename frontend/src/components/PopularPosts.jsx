import { useState, useEffect } from 'react';
import { getPopularPosts } from '../api/api';
import RecipeCard from './RecipeCard';

// 추천 수와 별점 순으로 정렬한 상위 게시글을 카드 그리드로 보여준다.
const PopularPosts = ({ limit = 4 }) => {
  const [posts, setPosts] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const loadPopular = async () => {
      try {
        const data = await getPopularPosts(limit);
        setPosts(data);
      } catch (err) {
        console.error('인기글 로딩 실패:', err);
      } finally {
        setIsLoading(false);
      }
    };
    loadPopular();
  }, [limit]);

  if (isLoading) return <CardGridSkeleton count={limit} />;

  if (posts.length === 0) {
    return <p className="card py-14 text-center text-sm text-muted">아직 게시글이 없어요. 첫 레시피를 공유해 보세요!</p>;
  }

  return (
    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
      {posts.map((post) => <RecipeCard key={post.post_id} post={post} />)}
    </div>
  );
};

export const CardGridSkeleton = ({ count = 4 }) => (
  <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4" role="status" aria-label="불러오는 중">
    {Array.from({ length: count }, (_, i) => (
      <div key={i} className="card overflow-hidden p-0">
        <div className="aspect-[4/3] animate-pulse bg-cream-deep" />
        <div className="space-y-2 p-4">
          <div className="h-4 w-3/4 animate-pulse rounded bg-cream-deep" />
          <div className="h-3 w-1/3 animate-pulse rounded bg-cream-deep" />
        </div>
      </div>
    ))}
  </div>
);

export default PopularPosts;
