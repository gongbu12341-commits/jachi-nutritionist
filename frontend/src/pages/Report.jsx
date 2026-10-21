import { useEffect, useState } from 'react';
import { Loader2, RotateCcw } from 'lucide-react';
import { Area, CartesianGrid, ComposedChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

import { getBudgetSummary, resetReport } from '../api/api';
import { useNotice } from '../context/NoticeContext';
import { AdviceList, BudgetPanel, FoodChips } from '../components/BudgetPanel';
import ResetReportModal from '../components/ResetReportModal';
import MacroDonut from '../components/MacroDonut';
import { FOOD_CATEGORIES } from '../utils/foodCategories';
import { getCategoryEmoji } from '../utils/foodIcon';
import { MACROS } from '../utils/macros';

const won = (value) => `${Math.round(value).toLocaleString()}원`;
const shortWon = (value) => (value >= 10000 ? `${Math.round(value / 1000) / 10}만` : value.toLocaleString());

const CATEGORY_LABEL = Object.fromEntries(FOOD_CATEGORIES.map((c) => [c.key, c.label]));

// 한국인 영양소 섭취기준(KDRI) 성인 에너지 비율. 단백질은 자취 식단 조언 기준(15%~)에 맞춘다.
const MACRO_RANGE = { carbs: [55, 65], protein: [15, 20], fat: [15, 30] };
const KCAL_PER_GRAM = { carbs: 4, protein: 4, fat: 9 };

// 내 리포트: 한 달 식비 관리 + 식재료함 영양 분석
const Report = () => {
  const [summary, setSummary] = useState(null);
  const [error, setError] = useState(null);
  const [isResetOpen, setIsResetOpen] = useState(false);
  const [isResetting, setIsResetting] = useState(false);
  const { notify } = useNotice();

  const load = async () => {
    try {
      setSummary(await getBudgetSummary());
      setError(null);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleReset = async (scope) => {
    setIsResetOpen(false);
    setIsResetting(true);
    try {
      const result = await resetReport({ includeBudget: scope === 'all' });
      await load();
      notify({
        title: '리포트를 초기화했어요',
        message: result.budget_cleared
          ? `지출 기록 ${result.removed_expense_count}건과 예산을 지웠어요. 예산을 다시 정해 주세요.`
          : `지출 기록 ${result.removed_expense_count}건을 지웠어요.`,
      });
    } catch (err) {
      notify(err.message);
    } finally {
      setIsResetting(false);
    }
  };

  useEffect(() => {
    let cancelled = false;
    getBudgetSummary()
      .then((data) => { if (!cancelled) setSummary(data); })
      .catch((err) => { if (!cancelled) setError(err.message); });
    return () => { cancelled = true; };
  }, []);

  if (!summary) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3 text-muted">
        {error ? <p className="text-sm">{error}</p> : <Loader2 className="animate-spin" />}
      </div>
    );
  }

  const month = Number(summary.month.split('-')[1]);

  return (
    <div className="mx-auto flex max-w-6xl animate-fade-up flex-col gap-6 px-5 pb-10 pt-10 sm:px-8">
      {isResetOpen && <ResetReportModal month={month} onChoose={handleReset} onCancel={() => setIsResetOpen(false)} />}

      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-sm font-medium text-muted">{month}월 식비·영양</p>
          <h1 className="mt-1 text-3xl font-bold sm:text-4xl">내 리포트</h1>
          <p className="mt-2 text-sm text-muted">이번 달 식비와 식재료함의 영양을 정리하고, 상황에 맞는 조언을 드려요.</p>
        </div>
        <button type="button" onClick={() => setIsResetOpen(true)} disabled={isResetting} className="btn btn-secondary self-start sm:self-auto">
          {isResetting ? <Loader2 size={16} className="animate-spin" /> : <RotateCcw size={16} />} 리포트 초기화
        </button>
      </header>

      <section className="grid gap-5 lg:grid-cols-[1.1fr_1fr]">
        <BudgetPanel summary={summary} onChanged={load} />
        <div className="card p-6 md:p-7">
          <h2 className="mb-5 text-lg font-bold">이번 달 조언</h2>
          <AdviceList advice={summary.advice.filter((a) => summary.budget || a.kind !== 'budget')} />
          <div className="mt-6 border-t border-line pt-5">
            <FoodChips foods={summary.recommended_foods} />
          </div>
        </div>
      </section>

      <SpendingTrend summary={summary} month={month} />

      <section className="grid gap-5 lg:grid-cols-2">
        <CategorySpending categorySpent={summary.category_spent} />
        <NutrientDetail summary={summary} />
      </section>
    </div>
  );
};

// 날짜별 누적 지출. 예산이 있으면 세로축 끝을 이번 달 예산으로 맞추고 예산선을 그린다.
// 예산을 넘겨 쓰면 그래프가 잘리지 않도록 세로축을 지출만큼 늘린다.
const SpendingTrend = ({ summary, month }) => {
  const { budget, daily_spent: daily, days_in_month: days, days_left: daysLeft } = summary;
  const today = days - daysLeft + 1;
  const cumulative = daily.reduce((sums, spent) => [...sums, (sums.at(-1) ?? 0) + spent], []);
  const data = daily.map((spent, i) => {
    const day = i + 1;
    return {
      day,
      spent,
      cumulative: day <= today ? cumulative[i] : null,
    };
  });
  const yMax = budget ? Math.max(budget, cumulative.at(-1) ?? 0) : undefined;
  const yTicks = budget && yMax === budget ? [0, 0.25, 0.5, 0.75, 1].map((r) => budget * r) : undefined;

  return (
    <section className="card p-6 md:p-7">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold">날짜별 지출</h2>
          <p className="mt-1 text-sm text-muted">{month}월 1일부터 오늘까지 쌓인 식비예요.</p>
        </div>
      </div>
      <div className="mt-5 h-64">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
            <CartesianGrid vertical={false} stroke="var(--color-line)" />
            <XAxis
              dataKey="day"
              tickLine={false}
              axisLine={{ stroke: 'var(--color-line)' }}
              ticks={[1, 5, 10, 15, 20, 25, days]}
              tickFormatter={(d) => `${d}일`}
              tick={{ fontSize: 12, fill: 'var(--color-muted)' }}
            />
            <YAxis
              width={44}
              tickLine={false}
              axisLine={false}
              domain={yMax ? [0, yMax] : undefined}
              ticks={yTicks}
              tickFormatter={shortWon}
              tick={{ fontSize: 12, fill: 'var(--color-muted)' }}
            />
            {budget > 0 && (
              <ReferenceLine
                y={budget}
                stroke="var(--color-terra)"
                strokeDasharray="4 4"
                label={{ value: `예산 ${won(budget)}`, position: 'insideTopRight', fontSize: 11, fill: 'var(--color-terra)' }}
              />
            )}
            <Tooltip content={<TrendTooltip month={month} />} cursor={{ stroke: 'var(--color-muted)', strokeWidth: 1 }} />
            <Area
              type="monotone"
              dataKey="cumulative"
              stroke="var(--color-caramel)"
              strokeWidth={2}
              fill="var(--color-caramel)"
              fillOpacity={0.12}
              connectNulls={false}
              isAnimationActive={false}
              dot={false}
              activeDot={{ r: 4, strokeWidth: 2, stroke: 'var(--color-paper)' }}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
};

const TrendTooltip = ({ active, payload, month }) => {
  if (!active || !payload?.length) return null;
  const point = payload[0].payload;
  return (
    <div className="rounded-xl border border-line bg-paper px-3 py-2 text-xs shadow-lift">
      <p className="mb-1 font-semibold text-ink">{month}월 {point.day}일</p>
      {point.cumulative != null && (
        <>
          <p className="flex justify-between gap-4"><span className="text-muted">이날 지출</span><b className="text-ink">{won(point.spent)}</b></p>
          <p className="flex justify-between gap-4"><span className="text-muted">누적 지출</span><b className="text-ink">{won(point.cumulative)}</b></p>
        </>
      )}
    </div>
  );
};

// 분류별 이번 달 지출. 한 가지 색의 가로 막대로 크기만 비교한다.
const CategorySpending = ({ categorySpent }) => {
  const rows = Object.entries(categorySpent)
    .filter(([, amount]) => amount > 0)
    .sort((a, b) => b[1] - a[1]);
  const total = rows.reduce((sum, [, amount]) => sum + amount, 0);
  const max = rows[0]?.[1] ?? 1;

  return (
    <section className="card p-6 md:p-7">
      <div className="flex items-end justify-between gap-3">
        <h2 className="text-lg font-bold">분류별 지출</h2>
        {total > 0 && <p className="text-sm text-muted">합계 <b className="text-ink">{won(total)}</b></p>}
      </div>
      {rows.length === 0 ? (
        <p className="py-14 text-center text-sm text-muted">이번 달 지출 기록이 아직 없어요.</p>
      ) : (
        <ul className="mt-5 space-y-3.5">
          {rows.map(([key, amount]) => (
            <li key={key} className="grid grid-cols-[6.5rem_1fr_auto] items-center gap-3 text-sm" title={`${CATEGORY_LABEL[key] ?? key} ${won(amount)}`}>
              <span className="flex items-center gap-1.5 truncate text-muted">
                <span aria-hidden="true">{getCategoryEmoji(key)}</span>{CATEGORY_LABEL[key] ?? key}
              </span>
              <span className="h-2.5 overflow-hidden rounded-full bg-cream-deep">
                <span className="block h-full rounded-full bg-caramel" style={{ width: `${(amount / max) * 100}%` }} />
              </span>
              <span className="w-28 text-right">
                <b className="font-semibold text-ink">{won(amount)}</b>
                <span className="ml-1 text-xs text-muted">{Math.round((amount / total) * 100)}%</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};

// 영양소 상세: 원형 그래프 + g·kcal·비율·권장 범위 표
const NutrientDetail = ({ summary }) => {
  const { nutrients, macro_ratio: ratio } = summary;

  return (
    <section className="card p-6 md:p-7">
      <h2 className="text-lg font-bold">영양소 분석</h2>
      <p className="mt-1 text-sm text-muted">지금 식재료함에 있는 재료 기준이에요.</p>
      {ratio ? (
        <>
          <div className="mt-5 flex justify-center">
            <MacroDonut ratio={ratio} size={176} thickness={22} centerValue={nutrients.calories.toLocaleString()} centerLabel="총 kcal" />
          </div>
          <table className="mt-6 w-full text-sm">
            <thead>
              <tr className="border-b border-line text-left text-xs text-muted">
                <th className="pb-2 font-medium">영양소</th>
                <th className="pb-2 text-right font-medium">양</th>
                <th className="pb-2 text-right font-medium">열량</th>
                <th className="pb-2 text-right font-medium">비율</th>
                <th className="pb-2 text-right font-medium">권장</th>
              </tr>
            </thead>
            <tbody>
              {MACROS.map((m) => {
                const [min, max] = MACRO_RANGE[m.key];
                const value = ratio[m.key];
                const state = value < min ? '부족' : value > max ? '많음' : '적정';
                return (
                  <tr key={m.key} className="border-b border-line/60 last:border-0">
                    <td className="py-2.5">
                      <span className="flex items-center gap-2 text-ink">
                        <span className="h-2.5 w-2.5 rounded-full" style={{ background: m.color }} />{m.label}
                      </span>
                    </td>
                    <td className="py-2.5 text-right text-ink">{nutrients[m.key].toLocaleString()}g</td>
                    <td className="py-2.5 text-right text-muted">{(nutrients[m.key] * KCAL_PER_GRAM[m.key]).toLocaleString()}kcal</td>
                    <td className="py-2.5 text-right font-semibold text-ink">{value}%</td>
                    <td className="py-2.5 text-right text-xs">
                      <span className="text-muted">{min}~{max}% </span>
                      <span className={state === '적정' ? 'font-semibold text-caramel' : 'font-semibold text-terra'}>{state}</span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <p className="mt-4 text-xs leading-relaxed text-muted">
            식품 사전의 100g당 영양값을 더한 참고치예요. 권장 비율은 한국인 영양소 섭취기준(성인)을 따랐어요.
          </p>
        </>
      ) : (
        <p className="py-14 text-center text-sm text-muted">영수증을 등록하면 영양소를 분석해 드려요.</p>
      )}
    </section>
  );
};

export default Report;
