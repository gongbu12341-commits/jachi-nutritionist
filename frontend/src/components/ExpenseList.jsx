import { useEffect, useState } from 'react';
import { Check, Loader2, Pencil, Trash2, X } from 'lucide-react';

import { deleteExpense, getExpenses, updateExpense } from '../api/api';
import { useNotice } from '../context/NoticeContext';
import { FOOD_CATEGORIES } from '../utils/foodCategories';
import { getCategoryEmoji } from '../utils/foodIcon';

const CATEGORIES = FOOD_CATEGORIES.filter((c) => c.key !== 'all');
const CATEGORY_LABEL = Object.fromEntries(CATEGORIES.map((c) => [c.key, c.label]));

const won = (value) => `${Math.round(value).toLocaleString()}원`;

const formatDay = (value) => {
  const date = new Date(String(value).replace(' ', 'T'));
  if (Number.isNaN(date.getTime())) return '-';
  return `${date.getMonth() + 1}/${date.getDate()}`;
};

// 내 리포트: 이번 달 지출 기록을 한 건씩 보고 이름·금액·분류를 고치거나 지운다.
// 바뀌면 onChanged()로 리포트 숫자를 다시 불러온다.
const ExpenseList = ({ onChanged }) => {
  const { notify, confirm } = useNotice();
  const [items, setItems] = useState(null);
  const [editing, setEditing] = useState(null); // { expense_id, item_name, amount, food_category }
  const [busyId, setBusyId] = useState(null);

  useEffect(() => {
    let cancelled = false;
    getExpenses()
      .then((data) => { if (!cancelled) setItems(data.items); })
      .catch((error) => { if (!cancelled) { setItems([]); notify(error.message); } });
    return () => { cancelled = true; };
  }, [notify]);

  const save = async () => {
    const amount = Number(editing.amount);
    if (!Number.isInteger(amount) || amount < 0) {
      notify('금액을 0 이상의 원 단위 숫자로 입력해 주세요.');
      return;
    }
    setBusyId(editing.expense_id);
    try {
      const fields = { item_name: editing.item_name.trim() || null, amount, food_category: editing.food_category };
      await updateExpense(editing.expense_id, fields);
      setItems((current) => current.map((it) => (it.expense_id === editing.expense_id ? { ...it, ...fields, item_name: fields.item_name ?? it.item_name } : it)));
      setEditing(null);
      onChanged();
    } catch (error) {
      notify(error.message);
    } finally {
      setBusyId(null);
    }
  };

  const remove = async (item) => {
    const ok = await confirm({ title: '지출 기록 삭제', message: `${item.item_name || '이름 없는 상품'} ${won(item.amount)}을 이번 달 식비에서 뺄까요?\n식재료함의 재료는 그대로 남아요.`, confirmText: '삭제' });
    if (!ok) return;
    setBusyId(item.expense_id);
    try {
      await deleteExpense(item.expense_id);
      setItems((current) => current.filter((it) => it.expense_id !== item.expense_id));
      onChanged();
    } catch (error) {
      notify(error.message);
    } finally {
      setBusyId(null);
    }
  };

  const total = items?.reduce((sum, it) => sum + it.amount, 0) ?? 0;

  return (
    <section className="card p-6 md:p-7">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold">이번 달 지출 내역</h2>
          <p className="mt-1 text-sm text-muted">잘못 들어간 금액은 고치고, 식비가 아닌 기록은 지울 수 있어요.</p>
        </div>
        {items?.length > 0 && <p className="text-sm text-muted">{items.length}건 · 합계 <b className="text-ink">{won(total)}</b></p>}
      </div>

      {items === null ? (
        <div className="flex h-32 items-center justify-center text-muted"><Loader2 className="animate-spin" /></div>
      ) : items.length === 0 ? (
        <p className="py-12 text-center text-sm text-muted">이번 달 지출 기록이 없어요.</p>
      ) : (
        <ul className="mt-4 max-h-[460px] divide-y divide-line overflow-y-auto overscroll-contain pr-1">
          {items.map((item) => (
            <li key={item.expense_id} className="py-2.5">
              {editing?.expense_id === item.expense_id ? (
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    aria-label="상품명"
                    value={editing.item_name}
                    onChange={(e) => setEditing({ ...editing, item_name: e.target.value })}
                    className="input min-w-0 flex-1 py-2 text-sm"
                    maxLength={150}
                  />
                  <select
                    aria-label="분류"
                    value={editing.food_category}
                    onChange={(e) => setEditing({ ...editing, food_category: e.target.value })}
                    className="input w-auto py-2 text-sm"
                  >
                    {CATEGORIES.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}
                  </select>
                  <input
                    aria-label="금액(원)"
                    type="number"
                    inputMode="numeric"
                    min={0}
                    value={editing.amount}
                    onChange={(e) => setEditing({ ...editing, amount: e.target.value })}
                    className="input w-32 py-2 text-right text-sm"
                  />
                  <button type="button" onClick={save} disabled={busyId === item.expense_id} aria-label="저장" className="icon-btn text-caramel">
                    {busyId === item.expense_id ? <Loader2 size={18} className="animate-spin" /> : <Check size={18} />}
                  </button>
                  <button type="button" onClick={() => setEditing(null)} aria-label="취소" className="icon-btn"><X size={18} /></button>
                </div>
              ) : (
                <div className="flex items-center gap-3 text-sm">
                  <span className="w-11 shrink-0 text-xs text-muted">{formatDay(item.spent_at)}</span>
                  <span aria-hidden="true" className="w-5 text-center">{getCategoryEmoji(item.food_category)}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium text-ink">{item.item_name || '이름 없는 상품'}</span>
                    <span className="block text-xs text-muted">{CATEGORY_LABEL[item.food_category] ?? '양념·기타'}</span>
                  </span>
                  <b className="shrink-0 font-semibold text-ink">{won(item.amount)}</b>
                  <button
                    type="button"
                    onClick={() => setEditing({ expense_id: item.expense_id, item_name: item.item_name ?? '', amount: String(item.amount), food_category: item.food_category in CATEGORY_LABEL ? item.food_category : 'other' })}
                    aria-label={`${item.item_name || '지출'} 수정`}
                    className="icon-btn"
                  >
                    <Pencil size={16} />
                  </button>
                  <button type="button" onClick={() => remove(item)} disabled={busyId === item.expense_id} aria-label={`${item.item_name || '지출'} 삭제`} className="icon-btn text-danger">
                    <Trash2 size={16} />
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};

export default ExpenseList;
