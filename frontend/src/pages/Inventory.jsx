import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, ListChecks, Loader2, Package, Pencil, Save, Search, Trash2, X } from 'lucide-react';

import { deleteInventoryItems, getInventoryList, updateInventoryItem } from '../api/api';
import DeleteReasonModal from '../components/DeleteReasonModal';
import FoodIcon from '../components/FoodIcon';
import { useNotice } from '../context/NoticeContext';
import { CATEGORY_STYLE, FOOD_CATEGORIES, getFoodCategory } from '../utils/foodCategories';
import { groupInventoryItems } from '../utils/inventoryGroups';
import { getInventoryItemName } from '../utils/utils';

const Inventory = () => {
  const { notify } = useNotice();
  const [items, setItems] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const [sort, setSort] = useState('latest');
  const [openedId, setOpenedId] = useState(null); // 상세보기로 연 묶음에 들어 있는 식재료 id
  const [editing, setEditing] = useState(null);
  const [isSaving, setIsSaving] = useState(false);
  const [pendingDelete, setPendingDelete] = useState(null); // { ids, label, keepOpenId } — 삭제 이유를 고르는 중
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState(() => new Set()); // 선택한 묶음 id
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const data = await getInventoryList();
        if (!cancelled) setItems(data.items);
      } catch (error) {
        if (!cancelled) notify(error.message);
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };
    load();
    return () => { cancelled = true; };
  }, [notify]);

  // 같은 재료(우유·서울우유)는 한 카드로 묶어 보여 준다.
  const groups = useMemo(() => groupInventoryItems(items), [items]);

  const visibleGroups = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return groups
      .filter((group) => {
        const names = [group.name, ...group.items.flatMap((item) => [getInventoryItemName(item), item.food_name ?? ''])];
        const matchesQuery = !normalizedQuery || names.join(' ').toLowerCase().includes(normalizedQuery);
        const matchesCategory = category === 'all' || category === group.category;
        return matchesQuery && matchesCategory;
      })
      .sort((a, b) => {
        if (sort === 'name') return a.name.localeCompare(b.name, 'ko');
        if (sort === 'price') return b.totalPrice - a.totalPrice;
        return b.latestAt - a.latestAt;
      });
  }, [groups, query, category, sort]);

  const totalValue = items.reduce((sum, item) => sum + Number(item.total_price ?? item.price ?? 0), 0);

  const categoryCounts = groups.reduce((counts, group) => {
    counts[group.category] = (counts[group.category] ?? 0) + 1;
    return counts;
  }, {});

  const visibleIds = visibleGroups.map((group) => group.id);
  const allVisibleSelected = visibleIds.length > 0 && visibleIds.every((id) => selectedIds.has(id));

  const toggleSelection = (groupId) => {
    setSelectedIds((current) => {
      const next = new Set(current);
      if (next.has(groupId)) next.delete(groupId);
      else next.add(groupId);
      return next;
    });
  };

  const toggleAllVisible = () => {
    setSelectedIds((current) => {
      const next = new Set(current);
      if (allVisibleSelected) visibleIds.forEach((id) => next.delete(id));
      else visibleIds.forEach((id) => next.add(id));
      return next;
    });
  };

  const closeSelectionMode = () => {
    setSelectionMode(false);
    setSelectedIds(new Set());
  };

  const handleDeleteSelected = () => {
    const count = selectedIds.size;
    if (!count) return;
    const ids = groups.filter((group) => selectedIds.has(group.id)).flatMap((group) => group.items.map((item) => item.id));
    setPendingDelete({ ids, label: `선택한 식재료 ${count}개` });
  };

  // 삭제 이유에 따라 식비 지출 기록을 남기거나(다 먹음) 함께 지운다(잘못 등록).
  const runDelete = async (reason) => {
    const { ids, keepOpenId = null } = pendingDelete;
    setPendingDelete(null);
    setIsDeleting(true);
    try {
      await deleteInventoryItems(ids, { removeExpense: reason === 'mistake' });
      const removed = new Set(ids);
      setItems((current) => current.filter((entry) => !removed.has(entry.id)));
      setOpenedId(keepOpenId);
      closeSelectionMode();
    } catch (error) {
      notify(error.message);
    } finally {
      setIsDeleting(false);
    }
  };

  const detailGroup = openedId == null ? null : groups.find((group) => group.items.some((item) => item.id === openedId));
  const closeDetail = useCallback(() => setOpenedId(null), []);

  // 묶음 전체를 지운다.
  const handleDeleteGroup = (group) => {
    setPendingDelete({ ids: group.items.map((item) => item.id), label: `'${group.name}'` });
  };

  // 묶음 안의 구매 기록 하나만 지운다. 남은 기록이 있으면 상세보기를 그대로 열어 둔다.
  const handleDeleteOne = (group, item) => {
    const rest = group.items.find((entry) => entry.id !== item.id);
    setPendingDelete({ ids: [item.id], label: `'${getInventoryItemName(item)}'`, keepOpenId: rest?.id ?? null });
  };

  const beginEdit = (item) => {
    setEditing({
      id: item.id,
      original_name: getInventoryItemName(item),
      price: item.price ?? '',
      total_price: item.total_price ?? item.price ?? '',
      quantity: item.quantity ?? 1,
      unit: item.unit ?? '개',
      food_category: getFoodCategory(item),
    });
    setOpenedId(null);
  };

  const handleSave = async (event) => {
    event.preventDefault();
    setIsSaving(true);
    const fields = {
      original_name: editing.original_name.trim(),
      price: Number(editing.price),
      total_price: Number(editing.total_price),
      quantity: Number(editing.quantity),
      unit: editing.unit.trim() || '개',
      food_category: editing.food_category,
    };
    try {
      await updateInventoryItem(editing.id, fields);
      setItems((current) => current.map((item) => (
        item.id === editing.id ? { ...item, ...fields } : item
      )));
      setEditing(null);
    } catch (error) {
      notify(error.message);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl animate-fade-up px-5 pb-8 pt-10 sm:px-8">
      <header className="mb-8 flex flex-col justify-between gap-6 md:flex-row md:items-end">
        <div>
          <p className="text-xs font-semibold tracking-[0.18em] text-caramel">MY PANTRY</p>
          <h1 className="mt-2 text-3xl font-bold sm:text-4xl">나의 식재료함</h1>
          <p className="mt-2 text-sm text-muted">카드를 누르면 상세 정보를 보고 고칠 수 있어요.</p>
        </div>
        <div className="flex gap-3">
          <Summary label="보유 식재료" value={groups.length} unit="종" />
          <Summary label="총 구매금액" value={totalValue.toLocaleString()} unit="원" />
        </div>
      </header>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[220px_1fr]">
        {/* 왼쪽: 분류 필터 (모바일에서는 가로 스크롤 칩)
            min-w-0이 없으면 칩 줄 전체 너비만큼 화면이 넓어져 폰에서 옆으로 밀린다. */}
        <aside className="min-w-0 lg:sticky lg:top-28 lg:self-start">
          <nav aria-label="식재료 분류" className="flex gap-2 overflow-x-auto pb-1 scrollbar-hide lg:flex-col lg:gap-0.5 lg:rounded-3xl lg:border lg:border-line lg:bg-paper lg:p-2 lg:shadow-soft">
            {FOOD_CATEGORIES.map((item) => {
              const count = item.key === 'all' ? groups.length : categoryCounts[item.key] ?? 0;
              const active = category === item.key;
              return (
                <button
                  type="button"
                  key={item.key}
                  onClick={() => setCategory(item.key)}
                  aria-pressed={active}
                  className={`flex shrink-0 items-center justify-between gap-3 rounded-full px-4 py-2 text-sm font-medium transition-colors lg:rounded-xl lg:px-3 lg:py-2.5 ${active ? 'bg-espresso text-white' : 'border border-line bg-paper text-muted hover:text-ink lg:border-0 lg:bg-transparent lg:hover:bg-cream'}`}
                >
                  <span className="flex items-center gap-2.5">
                    {item.key !== 'all' && <span className={`hidden h-2.5 w-2.5 rounded-full ring-1 ring-inset ring-black/10 lg:block ${CATEGORY_STYLE[item.key].tile}`} />}
                    {item.label}
                  </span>
                  <span className={`text-xs ${active ? 'text-white/60' : 'text-muted/70'}`}>{count}</span>
                </button>
              );
            })}
          </nav>
        </aside>

        <div className="min-w-0">
          {/* 검색 · 정렬 · 선택 삭제 */}
          <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center">
            <label className="relative flex-1">
              <Search size={17} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted" />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="식재료 이름 검색"
                aria-label="식재료 이름 검색"
                className="input pl-11"
              />
            </label>
            <div className="flex gap-2">
              <select
                value={sort}
                onChange={(event) => setSort(event.target.value)}
                aria-label="정렬"
                className="input w-auto flex-1 text-sm sm:flex-none"
              >
                <option value="latest">최근 등록순</option>
                <option value="name">이름순</option>
                <option value="price">구매금액순</option>
              </select>
              {!selectionMode && (
                <button type="button" onClick={() => { setSelectionMode(true); setOpenedId(null); }} className="btn btn-secondary rounded-2xl">
                  <ListChecks size={16} /> 선택 삭제
                </button>
              )}
            </div>
          </div>

          {selectionMode && (
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-espresso px-4 py-3 text-white">
              <span className="text-sm">{selectedIds.size}개 선택됨</span>
              <div className="flex gap-2">
                <button type="button" onClick={toggleAllVisible} disabled={!visibleIds.length} className="btn px-3 py-2 text-white/80 hover:bg-white/10 hover:text-white">
                  {allVisibleSelected ? '전체 해제' : '전체 선택'}
                </button>
                <button type="button" onClick={handleDeleteSelected} disabled={!selectedIds.size || isDeleting} className="btn btn-danger px-3 py-2">
                  {isDeleting ? <Loader2 size={15} className="animate-spin" /> : <Trash2 size={15} />}
                  {selectedIds.size}개 삭제
                </button>
                <button type="button" onClick={closeSelectionMode} className="btn bg-white/10 px-3 py-2 text-white hover:bg-white/20">취소</button>
              </div>
            </div>
          )}

          {isLoading ? (
            <div className="flex h-80 items-center justify-center text-muted">
              <Loader2 size={30} className="animate-spin" />
            </div>
          ) : visibleGroups.length === 0 ? (
            <div className="flex h-80 flex-col items-center justify-center gap-3 rounded-3xl border border-dashed border-line text-center">
              <Package size={36} strokeWidth={1.5} className="text-muted/50" />
              {items.length === 0 ? (
                <>
                  <p className="font-semibold text-ink">식재료함이 비어 있어요</p>
                  <Link to="/" className="btn btn-accent">영수증 올리러 가기</Link>
                </>
              ) : (
                <p className="text-sm text-muted">조건에 맞는 식재료가 없어요.</p>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-4">
              {visibleGroups.map((group) => (
                <InventoryCard
                  key={group.id}
                  group={group}
                  selectionMode={selectionMode}
                  selected={selectedIds.has(group.id)}
                  onSelect={() => toggleSelection(group.id)}
                  onOpen={() => setOpenedId(group.items[0].id)}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      {detailGroup && !editing && (
        <DetailModal
          group={detailGroup}
          onClose={closeDetail}
          onEdit={beginEdit}
          onDelete={() => handleDeleteGroup(detailGroup)}
          onDeleteOne={(item) => handleDeleteOne(detailGroup, item)}
          isDeleting={isDeleting}
        />
      )}

      {pendingDelete && (
        <DeleteReasonModal label={pendingDelete.label} onChoose={runDelete} onCancel={() => setPendingDelete(null)} />
      )}

      {editing && (
        <EditModal
          value={editing}
          onChange={setEditing}
          onClose={() => setEditing(null)}
          onSubmit={handleSave}
          isSaving={isSaving}
        />
      )}
    </div>
  );
};

const Summary = ({ label, value, unit }) => (
  <div className="card min-w-32 px-5 py-3.5">
    <p className="text-xs text-muted">{label}</p>
    <p className="mt-0.5 text-xl font-bold text-ink">{value}<span className="ml-0.5 text-xs font-medium text-muted">{unit}</span></p>
  </div>
);

const InventoryCard = ({ group, selectionMode, selected, onSelect, onOpen }) => {
  const { category, main, name } = group;
  const style = CATEGORY_STYLE[category];

  return (
    <article
      tabIndex={0}
      onClick={selectionMode ? onSelect : onOpen}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          if (selectionMode) onSelect();
          else onOpen();
        }
      }}
      className={`group card relative flex cursor-pointer flex-col p-3 outline-none transition duration-200 hover:-translate-y-0.5 hover:shadow-lift focus-visible:ring-4 focus-visible:ring-caramel/20 ${selected ? 'border-caramel ring-2 ring-caramel' : ''}`}
      aria-label={selectionMode ? `${name} ${selected ? '선택 해제' : '선택'}` : `${name} 상세정보 보기`}
      aria-pressed={selectionMode ? selected : undefined}
      aria-haspopup={selectionMode ? undefined : 'dialog'}
    >
      {selectionMode && (
        <span className={`absolute right-5 top-5 z-10 flex h-6 w-6 items-center justify-center rounded-full border-2 transition-colors ${selected ? 'border-caramel bg-caramel text-on-accent' : 'border-line bg-paper text-transparent'}`} aria-hidden="true">
          <Check size={14} strokeWidth={3} />
        </span>
      )}
      <div className={`flex aspect-[5/4] items-center justify-center rounded-2xl ${style.tile}`}>
        <FoodIcon names={[name, main.original_name, main.custom_name, main.food_name]} category={category} size={46} className="drop-shadow-sm transition-transform duration-200 group-hover:scale-110" />
      </div>
      <div className="px-1 pb-1 pt-3">
        <h2 className="line-clamp-2 min-h-[2.5em] text-sm font-semibold leading-tight text-ink">{name}</h2>
        <div className="mt-2 flex items-center justify-between gap-2 text-xs">
          <span className="shrink-0 rounded-full bg-cream px-2 py-0.5 font-medium text-muted">{group.quantity}</span>
          <span className="truncate font-semibold text-ink">{group.totalPrice.toLocaleString()}원</span>
        </div>
      </div>
    </article>
  );
};

// 카드를 누르면 뜨는 상세보기. 구매 정보와 영양 정보만 보여 주고, 여기서 바로 수정·삭제한다.
// 여러 번 산 재료는 구매 기록을 한 줄씩 보여 주고 기록마다 고치거나 지울 수 있다.
const DetailModal = ({ group, onClose, onEdit, onDelete, onDeleteOne, isDeleting }) => {
  const { category, main: item, name } = group;
  const style = CATEGORY_STYLE[category];
  const isGroup = group.items.length > 1;
  const hasNutrition = item.calories != null;
  const formatWon = (value) => `${Number(value ?? 0).toLocaleString()}원`;
  const formatGram = (value) => `${Number(value ?? 0).toLocaleString()}g`;

  useEffect(() => {
    const closeOnEscape = (event) => { if (event.key === 'Escape') onClose(); };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [onClose]);

  return (
    <div className="overlay" onMouseDown={onClose}>
      <div role="dialog" aria-modal="true" aria-labelledby="detail-title" onMouseDown={(event) => event.stopPropagation()} className="modal max-w-sm p-6">
        <div className="flex items-start gap-4">
          <div className={`flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl ${style.tile}`}>
            <FoodIcon names={[name, item.original_name, item.custom_name, item.food_name]} category={category} size={32} />
          </div>
          <div className="min-w-0 flex-1 pt-1">
            <h2 id="detail-title" className="break-words text-lg font-bold leading-snug text-ink">{name}</h2>
            <span className="mt-1.5 inline-block rounded-full bg-cream px-2.5 py-0.5 text-xs font-medium text-muted">{style.label}</span>
          </div>
          <button type="button" onClick={onClose} aria-label="닫기" className="icon-btn -mr-2 -mt-2" autoFocus><X size={20} /></button>
        </div>

        <section className="mt-6">
          <h3 className="text-xs font-semibold text-muted">구매 정보</h3>
          {isGroup ? (
            <>
              <dl className="mt-2 grid grid-cols-3 gap-2">
                <Stat label="수량" value={group.quantity} />
                <Stat label="구매" value={`${group.items.length}번`} />
                <Stat label="총액" value={formatWon(group.totalPrice)} />
              </dl>
              <ul className="mt-2 divide-y divide-line/60 rounded-2xl border border-line">
                {group.items.map((entry) => (
                  <li key={entry.id} className="flex items-center gap-1 py-2 pl-3.5 pr-1.5">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-ink">{getInventoryItemName(entry)}</p>
                      <p className="text-xs text-muted">
                        {formatShortDate(entry.created_at)} · {entry.quantity ?? 1}{entry.unit ?? '개'} · {formatWon(entry.total_price ?? entry.price)}
                      </p>
                    </div>
                    <button type="button" onClick={() => onEdit(entry)} aria-label={`${getInventoryItemName(entry)} 수정`} className="icon-btn"><Pencil size={15} /></button>
                    <button type="button" onClick={() => onDeleteOne(entry)} disabled={isDeleting} aria-label={`${getInventoryItemName(entry)} 삭제`} className="icon-btn text-danger"><Trash2 size={15} /></button>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <dl className="mt-2 grid grid-cols-3 gap-2">
              <Stat label="수량" value={`${item.quantity ?? 1}${item.unit ?? '개'}`} />
              <Stat label="단가" value={formatWon(item.price)} />
              <Stat label="총액" value={formatWon(item.total_price ?? item.price)} />
            </dl>
          )}
        </section>

        <section className="mt-5">
          <h3 className="text-xs font-semibold text-muted">영양 정보 <span className="font-normal">(100g 기준)</span></h3>
          {hasNutrition ? (
            <dl className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
              <Stat label="칼로리" value={`${Number(item.calories).toLocaleString()}kcal`} accent />
              <Stat label="탄수화물" value={formatGram(item.carbs)} />
              <Stat label="단백질" value={formatGram(item.protein)} />
              <Stat label="지방" value={formatGram(item.fat)} />
            </dl>
          ) : (
            <p className="mt-2 rounded-2xl bg-cream px-4 py-3 text-sm text-muted">음식 사전에 없는 재료라 영양 정보가 없어요.</p>
          )}
        </section>

        <div className="mt-6 flex gap-2">
          <button type="button" onClick={onDelete} disabled={isDeleting} className="btn btn-secondary flex-1 py-3 text-danger">
            {isDeleting ? <Loader2 size={16} className="animate-spin" /> : <Trash2 size={16} />} {isGroup ? '모두 삭제' : '삭제'}
          </button>
          {!isGroup && (
            <button type="button" onClick={() => onEdit(item)} className="btn btn-primary flex-[2] py-3">
              <Pencil size={16} /> 수정
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

const formatShortDate = (iso) => {
  const date = new Date(iso);
  return `${date.getMonth() + 1}월 ${date.getDate()}일`;
};

const Stat = ({ label, value, accent = false }) => (
  <div className={`min-w-0 rounded-2xl px-3 py-2.5 ${accent ? 'bg-peach-soft' : 'bg-cream'}`}>
    <dt className="text-xs text-muted">{label}</dt>
    <dd className={`mt-0.5 truncate text-sm font-semibold ${accent ? 'text-terra' : 'text-ink'}`} title={value}>{value}</dd>
  </div>
);

const EditModal = ({ value, onChange, onClose, onSubmit, isSaving }) => (
  <div className="overlay" onMouseDown={onClose}>
    <form onSubmit={onSubmit} onMouseDown={(event) => event.stopPropagation()} className="modal max-w-md p-6" aria-labelledby="edit-title">
      <div className="mb-5 flex items-center justify-between">
        <h2 id="edit-title" className="text-lg font-bold">식재료 정보 수정</h2>
        <button type="button" onClick={onClose} aria-label="닫기" className="icon-btn"><X size={20} /></button>
      </div>
      <div className="space-y-4">
        <label className="block">
          <span className="field-label">실제 상품명</span>
          <input required value={value.original_name} onChange={(event) => onChange({ ...value, original_name: event.target.value })} className="input" />
        </label>
        <label className="block">
          <span className="field-label">식재료 분류</span>
          <select
            value={value.food_category}
            onChange={(event) => onChange({ ...value, food_category: event.target.value })}
            className="input"
          >
            {FOOD_CATEGORIES.filter((item) => item.key !== 'all').map((item) => (
              <option key={item.key} value={item.key}>{item.label}</option>
            ))}
          </select>
        </label>
        <div className="grid grid-cols-2 gap-3">
          <EditField label="단가" type="number" value={value.price} onChange={(price) => onChange({ ...value, price })} />
          <EditField label="총액" type="number" value={value.total_price} onChange={(total_price) => onChange({ ...value, total_price })} />
          <EditField label="수량" type="number" value={value.quantity} onChange={(quantity) => onChange({ ...value, quantity })} />
          <EditField label="단위" value={value.unit} onChange={(unit) => onChange({ ...value, unit })} />
        </div>
      </div>
      <button disabled={isSaving} className="btn btn-primary mt-6 w-full py-3">
        {isSaving ? <Loader2 size={17} className="animate-spin" /> : <Save size={17} />} 저장
      </button>
    </form>
  </div>
);

const EditField = ({ label, value, onChange, type = 'text' }) => (
  <label className="block">
    <span className="field-label">{label}</span>
    <input
      required
      min={type === 'number' ? 0 : undefined}
      type={type}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      className="input"
    />
  </label>
);

export default Inventory;
