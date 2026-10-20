import { Link } from 'react-router-dom';
import { ArrowRight, ChevronRight, Loader2 } from 'lucide-react';

import { FOOD_CATEGORIES } from '../utils/foodCategories';
import { getCategoryEmoji } from '../utils/foodIcon';
import MacroDonut, { MacroLegend } from './MacroDonut';

const CATEGORIES = FOOD_CATEGORIES.filter((c) => c.key !== 'all');

// 홈 화면 오른쪽 카드: 식재료함의 영양소 비율(원형 그래프)과 분류별 보유 개수만 간단히.
// 식비 관리·자세한 영양 분석은 '내 리포트'에서 본다.
const PantryOverview = ({ summary, isLoading }) => {
  const counts = summary?.category_counts ?? {};
  const max = Math.max(1, ...Object.values(counts));
  const stocked = CATEGORIES.filter((c) => counts[c.key] > 0);

  return (
    <div className="card flex flex-col p-6 md:p-7">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold">식재료함 한눈에 보기</h2>
        <Link to="/inventory" className="text-sm font-medium text-muted hover:text-ink">식재료함 <ChevronRight size={14} className="inline" /></Link>
      </div>

      {isLoading || !summary ? (
        <div className="flex flex-1 items-center justify-center py-12 text-muted"><Loader2 className="animate-spin" /></div>
      ) : (
        <>
          <div className="mt-5 flex items-center gap-6">
            <MacroDonut ratio={summary.macro_ratio} centerValue={`${summary.item_count}개`} centerLabel="보유 식재료" />
            <div className="min-w-0 flex-1">
              <p className="mb-3 text-[13px] font-semibold text-muted">영양소 비율 <span className="font-normal">(에너지 기준)</span></p>
              {summary.macro_ratio ? (
                <MacroLegend ratio={summary.macro_ratio} />
              ) : (
                <p className="text-sm text-muted">영수증을 등록하면 영양소를 분석해 드려요.</p>
              )}
            </div>
          </div>

          <div className="mt-6 border-t border-line pt-5">
            <p className="text-[13px] font-semibold text-muted">분류별 보유 개수</p>
            {stocked.length > 0 ? (
              <ul className="mt-3 grid grid-cols-2 gap-x-5 gap-y-2.5">
                {stocked.map((c) => (
                  <li key={c.key} className="flex items-center gap-2 text-sm">
                    <span aria-hidden="true" className="w-5 text-center">{getCategoryEmoji(c.key)}</span>
                    <span className="w-[5.5rem] shrink-0 truncate text-muted">{c.label}</span>
                    <span className="h-2 flex-1 overflow-hidden rounded-full bg-cream-deep">
                      <span className="block h-full rounded-full bg-caramel" style={{ width: `${(counts[c.key] / max) * 100}%` }} />
                    </span>
                    <b className="w-8 text-right font-semibold text-ink">{counts[c.key]}개</b>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-sm text-muted">아직 저장한 식재료가 없어요.</p>
            )}
          </div>

          <div className="mt-auto pt-6">
            <Link to="/report" className="btn btn-secondary w-full">
              식비·영양 리포트 보기 <ArrowRight size={16} />
            </Link>
          </div>
        </>
      )}
    </div>
  );
};

export default PantryOverview;
