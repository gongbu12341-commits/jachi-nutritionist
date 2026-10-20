import { useState } from 'react';
import { CircleCheck, Lightbulb, Loader2, Pencil, TriangleAlert } from 'lucide-react';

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

const won = (value) => `${Math.round(value).toLocaleString()}원`;

// 내 리포트: 한 달 식비 예산 카드. 예산이 없거나 '예산 수정'을 누르면 입력 폼을 보여 준다.
export const BudgetPanel = ({ summary, onChanged }) => {
  const [isEditing, setIsEditing] = useState(false);

  return (
    <div className="card p-6 md:p-7">
      <h2 className="text-lg font-bold">한 달 식비 예산</h2>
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
    </div>
  );
};

// 예산 사용 현황. 막대 위 세로선은 '오늘까지 지난 기간'.
const BudgetStatus = ({ summary, onEdit }) => {
  const { budget, spent, remaining, daily_allowance: daily, status } = summary;
  const percent = Math.min(spent / budget, 1) * 100;
  const largest = summary.largest_expense;

  return (
    <div className="mt-5">
      <div className="flex items-end justify-between gap-3">
        <p className="text-sm text-muted">
          이번 달 예산 <b className="text-2xl font-bold text-ink">{won(budget)}</b>
          <span className="ml-1.5">중 {summary.spent_percent}% 사용</span>
        </p>
        <button type="button" onClick={onEdit} className="btn btn-ghost -mr-2 px-3 py-1.5 text-xs"><Pencil size={13} /> 예산 수정</button>
      </div>
      <div className="relative mt-2">
        <div className="h-3 overflow-hidden rounded-full bg-cream-deep" role="progressbar" aria-valuenow={Math.round(percent)} aria-valuemin={0} aria-valuemax={100} aria-label="예산 사용률">
          <span className={`block h-full rounded-full ${BAR_COLOR[status]}`} style={{ width: `${percent}%` }} />
        </div>
        <span className="absolute -top-1 h-5 w-0.5 rounded-full bg-ink/60" style={{ left: `${summary.elapsed_percent}%` }} aria-hidden="true" />
        {/* 글자가 카드 밖으로 나가지 않도록 위치를 12~88% 안으로 제한한다. */}
        <span className="absolute top-full mt-1.5 -translate-x-1/2 whitespace-nowrap text-[11px] text-muted" style={{ left: `${Math.min(Math.max(summary.elapsed_percent, 12), 88)}%` }}>
          오늘 · 한 달의 {summary.elapsed_percent}%
        </span>
      </div>
      <dl className="mt-8 grid grid-cols-1 gap-2 sm:grid-cols-3 sm:gap-3">
        <Stat label="사용한 금액" value={won(spent)} />
        <Stat label={remaining < 0 ? '초과 금액' : '남은 예산'} value={won(Math.abs(remaining))} danger={remaining < 0} />
        <Stat label="하루 권장 한도" value={won(daily)} />
      </dl>
      <SavingTip summary={summary} />
      <ul className="mt-3 space-y-1 text-xs text-muted">
        <li>· 이번 달 장 본 날 {summary.shopping_days}일 · 구매 {summary.purchase_count}건</li>
        {largest && <li>· 가장 큰 지출: {formatDate(largest.date)} {largest.name || '이름 없는 상품'} {won(largest.amount)}</li>}
      </ul>
      <p className="mt-3 text-[11px] text-muted">
        식재료함에 저장한 금액 기준이에요. 하루 권장 한도는 남은 예산을 남은 {summary.days_left}일로 나눈 금액이에요.
      </p>
    </div>
  );
};

// 하루 평균보다 조금 아끼면 월말에 얼마를 더 남길 수 있는지 계산해 보여 준다.
// 아끼는 금액은 하루 평균의 약 25%를 500원 단위로 맞춘다. (500원~5,000원)
const SavingTip = ({ summary }) => {
  const { spent, remaining, days_left: daysLeft } = summary;
  const elapsed = summary.days_in_month - daysLeft + 1;
  const average = Math.round(spent / elapsed);
  const b = (text) => <b className="font-semibold text-ink">{text}</b>;

  let lines;
  if (remaining < 0) {
    lines = [<>이번 달이 {b(`${daysLeft}일`)} 남았는데 예산을 {b(won(-remaining))} 넘었어요.</>, '남은 기간은 식재료함에 있는 재료로 먼저 만들어 드세요.'];
  } else if (spent === 0) {
    lines = [<>이번 달이 {b(`${daysLeft}일`)} 남았어요. 아직 지출 기록이 없어요.</>];
  } else {
    const save = Math.min(Math.max(Math.round((average * 0.25) / 500) * 500, 500), 5000);
    const leftover = remaining - average * daysLeft;
    lines = [
      <>이번 달이 {b(`${daysLeft}일`)} 남았고, 지금까지 하루 평균 {b(won(average))}을 썼어요.</>,
      leftover >= 0
        ? <>지금처럼 쓰면 월말에 {b(won(leftover))}이 남아요.</>
        : <>지금처럼 쓰면 월말에 예산을 {b(won(-leftover))} 넘어요.</>,
      <>하루 {b(won(save))}만 아껴도 {b(won(save * daysLeft))}을 더 남길 수 있어요.</>,
    ];
  }

  return (
    <div className="mt-4 space-y-1 rounded-2xl bg-butter/60 px-4 py-3 text-sm text-body">
      {lines.map((line, i) => <p key={i}>{line}</p>)}
    </div>
  );
};

const formatDate = (iso) => {
  const [, month, day] = iso.split('-').map(Number);
  return `${month}월 ${day}일`;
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
        예산을 정하면 남은 금액과 하루에 쓸 수 있는 금액을 계산해 드려요. 이번 달 지금까지 {won(spent)} 썼어요.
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

export const AdviceList = ({ advice }) => (
  <ul className="space-y-3">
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

export const FoodChips = ({ foods }) => (
  <div>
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

// 폰에서는 칸이 좁아 금액이 잘리므로 한 줄에 하나씩(이름 왼쪽 · 금액 오른쪽) 보여 준다.
const Stat = ({ label, value, danger = false }) => (
  <div className="flex items-center justify-between gap-3 rounded-2xl bg-cream/70 px-4 py-2.5 sm:block sm:px-3 sm:py-3">
    <dt className="text-xs text-muted">{label}</dt>
    <dd className={`text-[15px] font-bold sm:mt-1 sm:truncate ${danger ? 'text-danger' : 'text-ink'}`}>{value}</dd>
  </div>
);
