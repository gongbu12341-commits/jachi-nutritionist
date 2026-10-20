import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, CircleCheck, Lightbulb, Loader2, Pencil, TriangleAlert } from 'lucide-react';

import { setMonthlyBudget } from '../api/api';
import { useNotice } from '../context/NoticeContext';
import FoodIcon from './FoodIcon';

const BUDGET_PRESETS = [200000, 300000, 400000];

const BAR_COLOR = { good: 'bg-caramel', warn: 'bg-honey', over: 'bg-danger', none: 'bg-caramel' };

const TONE = {
  good: { Icon: CircleCheck, className: 'text-caramel' },
  warn: { Icon: TriangleAlert, className: 'text-terra' },
  info: { Icon: Lightbulb, className: 'text-muted' },
};

const MACROS = [
  { key: 'carbs', label: '탄수화물', color: 'bg-honey' },
  { key: 'protein', label: '단백질', color: 'bg-caramel' },
  { key: 'fat', label: '지방', color: 'bg-peach' },
];

const won = (value) => `${Math.round(value).toLocaleString()}원`;

// 홈 화면 오른쪽 카드: 한 달 식비 예산 관리 + 영양 균형 + 상황별 조언
const MonthlySummary = ({ summary, isLoading, onChanged }) => {
  const [isEditing, setIsEditing] = useState(false);
  const month = summary ? Number(summary.month.split('-')[1]) : new Date().getMonth() + 1;

  return (
    <div className="card flex flex-col p-6 md:p-7">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold">{month}월 식비 · 영양</h2>
        <Link to="/inventory" className="text-sm font-medium text-muted hover:text-ink">식재료함 <ChevronRight size={14} className="inline" /></Link>
      </div>

      {isLoading || !summary ? (
        <div className="flex flex-1 items-center justify-center py-12 text-muted"><Loader2 className="animate-spin" /></div>
      ) : (
        <>
          {isEditing || !summary.budget ? (
            <BudgetForm
              initial={summary.budget}
              spent={summary.spent}
              onCancel={summary.budget ? () => setIsEditing(false) : null}
              onSaved={() => { setIsEditing(false); onChanged(); }}
            />
          ) : (
            <BudgetStatus summary={summary} onEdit={() => setIsEditing(true)} />
          )}
          <MacroBar ratio={summary.macro_ratio} />
          <AdviceList advice={summary.advice.filter((a) => summary.budget || a.kind !== 'budget')} />
          <FoodChips foods={summary.recommended_foods} />
        </>
      )}
    </div>
  );
};

const BudgetStatus = ({ summary, onEdit }) => {
  const { budget, spent, remaining, daily_allowance: daily, projected, status } = summary;
  const percent = Math.min(spent / budget, 1) * 100;

  return (
    <div className="mt-5">
      <div className="flex items-end justify-between gap-3">
        <p className="text-sm text-muted">
          이번 달 <b className="text-2xl font-bold text-ink">{won(spent)}</b>
          <span className="ml-1">/ {won(budget)}</span>
        </p>
        <button type="button" onClick={onEdit} className="btn btn-ghost -mr-2 px-3 py-1.5 text-xs"><Pencil size={13} /> 예산 수정</button>
      </div>
      <div className="mt-2 h-3 overflow-hidden rounded-full bg-cream-deep" role="progressbar" aria-valuenow={Math.round(percent)} aria-valuemin={0} aria-valuemax={100} aria-label="예산 사용률">
        <span className={`block h-full rounded-full ${BAR_COLOR[status]}`} style={{ width: `${percent}%` }} />
      </div>
      <dl className="mt-4 grid grid-cols-3 gap-3">
        <Stat label={remaining < 0 ? '초과 금액' : '남은 예산'} value={won(Math.abs(remaining))} danger={remaining < 0} />
        <Stat label="하루 권장 식비" value={won(daily)} />
        <Stat label="월말 예상" value={won(projected)} danger={projected > budget} />
      </dl>
    </div>
  );
};

const BudgetForm = ({ initial, spent, onCancel, onSaved }) => {
  const { notify } = useNotice();
  const [value, setValue] = useState(initial ? String(initial) : '');
  const [isSaving, setIsSaving] = useState(false);

  const save = async (event) => {
    event.preventDefault();
    const amount = Number(value);
    if (!Number.isInteger(amount) || amount <= 0) {
      notify('한 달 식비 예산을 원 단위 숫자로 입력해 주세요.');
      return;
    }
    setIsSaving(true);
    try {
      await setMonthlyBudget(amount);
      onSaved();
    } catch (error) {
      notify(error.message);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <form onSubmit={save} className="mt-5 rounded-2xl bg-cream/70 p-4">
      <label htmlFor="monthly-budget" className="field-label">한 달 식비 예산</label>
      <p className="-mt-1 mb-3 text-xs text-muted">
        예산을 정하면 남은 금액과 하루 권장 식비를 계산해 드려요. 이번 달 지금까지 {won(spent)} 썼어요.
      </p>
      <div className="flex gap-2">
        <input
          id="monthly-budget"
          type="number"
          inputMode="numeric"
          min={1000}
          step={1000}
          placeholder="예: 300000"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          className="input py-2.5"
        />
        <button type="submit" disabled={isSaving} className="btn btn-accent shrink-0">
          {isSaving ? <Loader2 size={16} className="animate-spin" /> : '저장'}
        </button>
        {onCancel && <button type="button" onClick={onCancel} className="btn btn-ghost shrink-0 px-3">취소</button>}
      </div>
      <div className="mt-2 flex flex-wrap gap-2">
        {BUDGET_PRESETS.map((preset) => (
          <button key={preset} type="button" onClick={() => setValue(String(preset))} className="rounded-full border border-line bg-paper px-3 py-1 text-xs font-medium text-muted hover:text-ink">
            {preset / 10000}만 원
          </button>
        ))}
      </div>
    </form>
  );
};

const MacroBar = ({ ratio }) => (
  <div className="mt-5">
    <p className="text-[13px] font-semibold text-muted">영양소 비율 <span className="font-normal">(에너지 기준)</span></p>
    {ratio ? (
      <>
        <div className="mt-2 flex h-2.5 overflow-hidden rounded-full bg-cream-deep">
          {MACROS.map((m) => <span key={m.key} className={m.color} style={{ width: `${ratio[m.key]}%` }} />)}
        </div>
        <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm">
          {MACROS.map((m) => (
            <li key={m.key} className="flex items-center gap-1.5">
              <span className={`h-2.5 w-2.5 rounded-full ${m.color}`} />
              <span className="text-muted">{m.label}</span>
              <b className="font-semibold text-ink">{ratio[m.key]}%</b>
            </li>
          ))}
        </ul>
      </>
    ) : (
      <p className="mt-2 text-sm text-muted">영수증을 등록하면 영양소가 분석됩니다.</p>
    )}
  </div>
);

const AdviceList = ({ advice }) => (
  <ul className="mt-5 space-y-2.5 border-t border-line pt-4">
    {advice.map((item) => {
      const { Icon, className } = TONE[item.tone] ?? TONE.info;
      return (
        <li key={item.kind} className="flex gap-2.5">
          <Icon size={17} className={`mt-0.5 shrink-0 ${className}`} aria-hidden="true" />
          <div className="min-w-0">
            <p className="text-sm font-semibold text-ink">{item.title}</p>
            <p className="text-xs leading-relaxed text-muted">{item.message}</p>
          </div>
        </li>
      );
    })}
  </ul>
);

const FoodChips = ({ foods }) => (
  <div className="mt-4">
    <p className="text-[13px] font-semibold text-muted">이런 재료 어때요?</p>
    <ul className="mt-2 flex flex-wrap gap-1.5">
      {foods.map((food) => (
        <li key={food} className="flex items-center gap-1 rounded-full bg-cream/70 px-2.5 py-1 text-xs font-medium text-ink">
          <FoodIcon names={food} size={14} />
          {food}
        </li>
      ))}
    </ul>
  </div>
);

const Stat = ({ label, value, danger = false }) => (
  <div className="rounded-2xl bg-cream/70 px-3 py-3">
    <dt className="text-xs text-muted">{label}</dt>
    <dd className={`mt-1 truncate text-[15px] font-bold ${danger ? 'text-danger' : 'text-ink'}`}>{value}</dd>
  </div>
);

export default MonthlySummary;
