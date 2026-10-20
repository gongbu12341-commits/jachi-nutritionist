import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Flame, MessageCircle, MessagesSquare, Star, ThumbsUp, UtensilsCrossed } from 'lucide-react';

import { FREE_BOARD, getPostCategoryStyle } from '../utils/postCategories';
import LevelBadge from './LevelBadge';

// 게시글 카드 (커뮤니티 그리드 · 홈 인기글 · 추천 레시피 공용)
//   match가 있으면 "보유 재료 n/m" 배지를, rank가 있으면 "n위" 배지를 이미지 위에 띄운다.
const RecipeCard = ({ post, match = null, rank = null, compact = false }) => {
  const isFree = post.category_name === FREE_BOARD;

  return (
    <Link
      to={`/community/${post.post_id}`}
      onClick={() => window.scrollTo(0, 0)}
      className="group card flex flex-col overflow-hidden p-0 transition duration-200 hover:-translate-y-0.5 hover:shadow-lift focus-visible:ring-4 focus-visible:ring-caramel/20 outline-none"
    >
      <div className={`relative ${compact ? 'aspect-[16/10]' : 'aspect-[16/9] sm:aspect-[4/3]'} overflow-hidden bg-cream-deep`}>
        <PostThumb post={post} isFree={isFree} />
        <span className={`absolute left-3 top-3 rounded-full px-2.5 py-1 text-[11px] font-semibold shadow-sm ${getPostCategoryStyle(post.category_name)}`}>
          {post.category_name}
        </span>
        {post.is_hot && (
          <span className="absolute right-3 top-3 flex h-7 w-7 items-center justify-center rounded-full bg-paper text-terra shadow-sm" aria-label="인기글">
            <Flame size={15} className="fill-terra" />
          </span>
        )}
        {rank && (
          <span className={`absolute bottom-3 left-3 rounded-full px-3 py-1 text-xs font-bold shadow-sm ${rank <= 3 ? 'bg-honey text-on-honey' : 'bg-espresso/85 text-white backdrop-blur'}`}>
            {rank}위
          </span>
        )}
        {match && (
          <span className="absolute bottom-3 left-3 rounded-full bg-espresso/85 px-3 py-1 text-[11px] font-semibold text-white backdrop-blur">
            보유 재료 {match.owned.length}/{match.owned.length + match.missing.length}
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col p-4">
        <h3 className="line-clamp-2 text-[15px] font-bold leading-snug text-ink group-hover:text-caramel">{post.title}</h3>
        <p className="mt-1 flex items-center gap-1.5 text-xs text-muted">
          <span className="truncate">By {post.author_name}</span>
          <LevelBadge level={post.author_level} />
        </p>

        {!compact && !isFree && (
          <dl className="mt-4 grid grid-cols-3 gap-2 border-t border-line pt-3 text-xs">
            <Meta label="조리 시간" value={post.recipe_detail?.cook_time != null ? `${post.recipe_detail.cook_time}분` : '—'} />
            <Meta label="예상 비용" value={post.recipe_price != null ? `${post.recipe_price.toLocaleString()}원` : '—'} />
            <Meta label="칼로리" value={post.calories != null ? `${post.calories.toLocaleString()}kcal` : '—'} />
          </dl>
        )}

        <div className="mt-auto flex items-center gap-3 pt-3 text-xs text-muted">
          <span className="flex items-center gap-1"><Star size={13} className="fill-amber-400 text-amber-400" />{Number(post.avg_star ?? 0).toFixed(1)}</span>
          <span className="flex items-center gap-1"><ThumbsUp size={13} />{post.like_count ?? 0}</span>
          <span className="flex items-center gap-1"><MessageCircle size={13} />{post.comment_count ?? 0}</span>
        </div>
      </div>
    </Link>
  );
};

const Meta = ({ label, value }) => (
  <div>
    <dt className="text-[10px] font-semibold uppercase tracking-wide text-muted">{label}</dt>
    <dd className="mt-0.5 font-semibold text-ink">{value}</dd>
  </div>
);

// 이미지가 없거나 깨지면 분류에 맞는 아이콘 자리표시를 보여준다.
const PostThumb = ({ post, isFree }) => {
  const [broken, setBroken] = useState(false);
  if (post.image_url && !broken) {
    return (
      <img
        src={post.image_url}
        alt=""
        loading="lazy"
        onError={() => setBroken(true)}
        className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]"
      />
    );
  }
  const Icon = isFree ? MessagesSquare : UtensilsCrossed;
  return (
    <div className={`flex h-full w-full items-center justify-center ${isFree ? 'bg-cream-deep' : 'bg-butter'}`}>
      <Icon size={34} strokeWidth={1.5} className={isFree ? 'text-muted/60' : 'text-caramel/50'} />
    </div>
  );
};

export default RecipeCard;
