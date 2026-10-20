import { useMemo, useState } from 'react';
import { Wallet } from 'lucide-react';

import RecipeCard from './RecipeCard';

const PRESETS = [3000, 5000, 10000, 20000];
const SHOW_COUNT = 4;

// 하루 권장 식비를 두 끼로 나눈 값을 1,000원 단위로 맞춘 '내 한 끼 예산'
const mealBudgetFrom = (dailyAllowance) => {
  if (!dailyAllowance) return null;
  return Math.min(Math.max(Math.round(dailyAllowance / 2 / 1000) * 1000, 1000), 100000);
};

// 홈 화면 섹션: 한 끼 예산 안에서 만들 수 있는 레시피 (예전 '예산 레시피' 팝업)
const BudgetRecipes = ({ posts, dailyAllowance }) => {
  const myMealBudget = mealBudgetFrom(dailyAllowance);
  const [budget, setBudget] = useState(myMealBudget ?? 8000);

  const recipes = useMemo(
    () =>
      posts
        .filter((post) => post.recipe_price != null && post.recipe_price <= budget)
        .sort((a, b) => b.like_count - a.like_count || b.avg_star - a.avg_star || a.recipe_price - b.recipe_price),
    [posts, budget],
  );

  const chipClass = (active) =>
    `rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${active ? 'bg-espresso text-white' : 'bg-paper text-muted hover:text-ink'}`;

  return (
    <section>
      <div className="mb-5">
        <h2 className="text-2xl font-bold">예산 레시피</h2>
        <p className="mt-1 text-sm text-muted">한 끼 예산 안에서 만들 수 있는 레시피를 좋아요 많은 순으로 골랐어요.</p>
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
          {recipes.slice(0, SHOW_COUNT).map((post) => <RecipeCard key={post.post_id} post={post} />)}
        </div>
      ) : (
        <p className="card flex min-h-[140px] items-center justify-center text-sm text-muted">
          {budget.toLocaleString()}원으로 만들 수 있는 레시피가 아직 없어요. 예산을 조금 올려 보세요.
        </p>
      )}
    </section>
  );
};

export default BudgetRecipes;
