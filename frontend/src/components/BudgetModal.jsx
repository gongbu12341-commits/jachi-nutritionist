import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Loader2, UtensilsCrossed, Wallet, X } from 'lucide-react';
import { getRecipesUnderBudget } from '../api/api';
import LevelBadge from './LevelBadge';

const PRESETS = [3000, 5000, 10000, 20000];

const BudgetModal = ({ onClose }) => {
  const [budget, setBudget] = useState(8000);
  const [recommendations, setRecommendations] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const navigate = useNavigate();

  // 게시글을 불러온 뒤 예산 이하 레시피만 고른다. 연속 입력은 300ms 디바운스한다.
  useEffect(() => {
    const timer = setTimeout(async () => {
      try {
        const data = await getRecipesUnderBudget(budget);
        setRecommendations(data);
      } catch (err) {
        console.error('추천 레시피 로딩 실패:', err);
      } finally {
        setIsLoading(false);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [budget]);

  const changeBudget = (value) => {
    setBudget(value);
    setIsLoading(true);
  };

  const handleRecipeClick = (post) => {
    onClose();
    navigate(`/community/${post.post_id}`);
    window.scrollTo(0, 0);
  };

  return (
    <div className="overlay" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="budget-title"
        className="modal flex max-h-[90vh] max-w-xl flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="flex items-start justify-between gap-3 p-6 pb-0">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-peach text-ink"><Wallet size={20} /></span>
            <div>
              <h2 id="budget-title" className="text-lg font-bold">예산 레시피</h2>
              <p className="text-sm text-muted">정한 금액 안에서 만들 수 있는 레시피를 찾아요.</p>
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label="닫기" className="icon-btn"><X size={20} /></button>
        </header>

        <div className="p-6">
          <div className="rounded-2xl bg-cream/70 p-5">
            <div className="flex items-baseline justify-between">
              <span className="text-sm text-muted">한 끼 예산</span>
              <span className="text-2xl font-bold text-ink">{budget.toLocaleString()}<span className="ml-0.5 text-sm font-medium text-muted">원</span></span>
            </div>
            <input
              type="range" min="0" max="100000" step="1000"
              value={budget}
              aria-label="예산 금액"
              onChange={(e) => changeBudget(Number(e.target.value))}
              className="mt-4 w-full accent-caramel"
            />
            <div className="mt-3 flex flex-wrap gap-2">
              {PRESETS.map((value) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => changeBudget(value)}
                  className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${budget === value ? 'bg-espresso text-white' : 'bg-paper text-muted hover:text-ink'}`}
                >
                  {value.toLocaleString()}원
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-6 pb-6">
          <p className="mb-3 text-sm font-semibold text-ink">
            추천 메뉴 {!isLoading && <span className="font-normal text-muted">{recommendations.length}개</span>}
          </p>
          {isLoading ? (
            <div className="flex min-h-[160px] flex-col items-center justify-center gap-2 text-muted">
              <Loader2 size={24} className="animate-spin" />
              <p className="text-sm">레시피를 찾는 중...</p>
            </div>
          ) : recommendations.length > 0 ? (
            <ul className="space-y-2">
              {recommendations.map((post) => (
                <li key={post.post_id}>
                  <button
                    type="button"
                    onClick={() => handleRecipeClick(post)}
                    className="flex w-full items-center gap-4 rounded-2xl border border-line p-2.5 text-left transition-colors hover:bg-cream"
                  >
                    {/* 이미지가 없는 게시글은 아이콘 자리표시를 쓴다. */}
                    {post.image_url ? (
                      <img src={post.image_url} alt="" className="h-16 w-16 shrink-0 rounded-xl object-cover" />
                    ) : (
                      <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-butter text-caramel/60"><UtensilsCrossed size={20} /></span>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold text-ink">{post.title}</p>
                      <p className="mt-0.5 flex items-center gap-1.5 text-xs text-muted"><span className="truncate">by {post.author_name}</span><LevelBadge level={post.author_level} /></p>
                    </div>
                    <span className="shrink-0 pr-2 text-sm font-bold text-caramel">{post.recipe_price?.toLocaleString()}원</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="flex min-h-[160px] items-center justify-center rounded-2xl border border-dashed border-line text-sm text-muted">
              해당 금액으로 만들 수 있는 레시피가 없어요.
            </p>
          )}
        </div>
      </div>
    </div>
  );
};

export default BudgetModal;
