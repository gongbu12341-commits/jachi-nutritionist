import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChefHat, ChevronRight, Wallet } from 'lucide-react';

import { recommendRecipes } from '../utils/recipeMatch';
import RecipeCard from './RecipeCard';

const PRESETS = [3000, 5000, 10000, 20000];
const SHOW_COUNT = 4;

// 하루 사용 가능 금액을 두 끼로 나눈 값을 1,000원 단위로 맞춘 '내 한 끼 예산'
const mealBudgetFrom = (dailyAllowance) => {
  if (!dailyAllowance) return null;
  return Math.min(Math.max(Math.round(dailyAllowance / 2 / 1000) * 1000, 1000), 100000);
};

// 홈 화면 섹션: 한 끼 예산 안에서, 내 식재료함 재료가 많이 겹치는 레시피부터 추천한다.
const RecommendedRecipes = ({ posts, ingredients, dailyAllowance }) => {
  const myMealBudget = mealBudgetFrom(dailyAllowance);
  const [budget, setBudget] = useState(myMealBudget ?? 8000);

  const recipes = useMemo(() => recommendRecipes(posts, ingredients, budget), [posts, ingredients, budget]);

  const chipClass = (active) =>
    `rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${active ? 'bg-espresso text-white' : 'bg-paper text-muted hover:text-ink'}`;

  return (
    <section>
      <div className="mb-5 flex items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold">추천 레시피</h2>
          <p className="mt-1 text-sm text-muted">한 끼 예산 안에서 내 식재료가 많이 들어가는 레시피부터 골랐어요.</p>
        </div>
        <Link to="/community?mine=1" className="btn btn-ghost hidden shrink-0 sm:inline-flex">더 찾아보기 <ChevronRight size={16} /></Link>
      </div>

      <div className="card mb-5 flex flex-col gap-4 p-5 sm:flex-row sm:items-center">
        <div className="flex items-center gap-3 sm:w-52 sm:shrink-0">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-peach text-ink"><Wallet size={20} /></span>
          <div>
            <p className="text-xs text-muted">한 끼 예산</p>
            <p className="text-2xl font-bold text-ink">{budget.toLocaleString()}<span className="ml-0.5 text-sm font-medium text-muted">원</span></p>
          </div>
        </div>
        <div className="min-w-0 flex-1">
          <input
            type="range" min="1000" max="50000" step="1000"
            value={budget}
            aria-label="한 끼 예산"
            onChange={(e) => setBudget(Number(e.target.value))}
            className="w-full accent-caramel"
          />
          <div className="mt-2 flex flex-wrap gap-2">
            {myMealBudget && (
              <button type="button" onClick={() => setBudget(myMealBudget)} className={chipClass(budget === myMealBudget)}>
                내 식비 기준 {myMealBudget.toLocaleString()}원
              </button>
            )}
            {PRESETS.map((value) => (
              <button key={value} type="button" onClick={() => setBudget(value)} className={chipClass(budget === value)}>
                {value.toLocaleString()}원
              </button>
            ))}
          </div>
        </div>
        <p className="shrink-0 text-sm text-muted sm:text-right">
          <b className="text-lg font-bold text-ink">{recipes.length}</b>개 찾았어요
        </p>
      </div>

      {recipes.length > 0 ? (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {recipes.slice(0, SHOW_COUNT).map(({ post, match }) => <RecipeCard key={post.post_id} post={post} match={match} />)}
        </div>
      ) : (
        <div className="card flex flex-col items-center gap-3 px-6 py-12 text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-butter text-caramel"><ChefHat size={22} /></span>
          <p className="font-semibold text-ink">{budget.toLocaleString()}원으로 만들 수 있는 레시피가 아직 없어요</p>
          <p className="text-sm text-muted">예산을 조금 올리거나 커뮤니티에 직접 레시피를 공유해 보세요.</p>
        </div>
      )}
    </section>
  );
};

export default RecommendedRecipes;
