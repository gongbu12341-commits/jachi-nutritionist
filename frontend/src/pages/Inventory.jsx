import { useEffect, useMemo, useState } from 'react';
import { Boxes, Loader2, Package, Pencil, Save, Search, Sparkles, Trash2, X } from 'lucide-react';

import { deleteInventoryItems, getInventoryList, updateInventoryItem } from '../api/api';
import CategoryIcon from '../components/CategoryIcon';
import { useNotice } from '../context/NoticeContext';
import { CATEGORY_STYLE, FOOD_CATEGORIES, getFoodCategory } from '../utils/foodCategories';
import { getInventoryItemName } from '../utils/utils';

const Inventory = () => {
  const { notify, confirm } = useNotice();
  const [items, setItems] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const [sort, setSort] = useState('latest');
  const [openedId, setOpenedId] = useState(null);
  const [editing, setEditing] = useState(null);
  const [isSaving, setIsSaving] = useState(false);
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState(() => new Set());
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

  const visibleItems = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return items
      .filter((item) => {
        const name = `${getInventoryItemName(item)} ${item.food_name ?? ''}`.toLowerCase();
        const matchesQuery = !normalizedQuery || name.includes(normalizedQuery);
        const matchesCategory = category === 'all' || category === getFoodCategory(item);
        return matchesQuery && matchesCategory;
      })
      .sort((a, b) => {
        if (sort === 'name') return getInventoryItemName(a).localeCompare(getInventoryItemName(b), 'ko');
        if (sort === 'price') return (b.total_price ?? b.price ?? 0) - (a.total_price ?? a.price ?? 0);
        return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      });
  }, [items, query, category, sort]);

  const totalValue = items.reduce((sum, item) => sum + Number(item.total_price ?? item.price ?? 0), 0);

  const visibleIds = visibleItems.map((item) => item.id);
  const allVisibleSelected = visibleIds.length > 0 && visibleIds.every((id) => selectedIds.has(id));

  const toggleSelection = (itemId) => {
    setSelectedIds((current) => {
      const next = new Set(current);
      if (next.has(itemId)) next.delete(itemId);
      else next.add(itemId);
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

  const handleDeleteSelected = async () => {
    const count = selectedIds.size;
    if (!count) return;
    const accepted = await confirm(`선택한 식재료 ${count}개를 삭제할까요? 삭제 후에는 되돌릴 수 없습니다.`);
    if (!accepted) return;
    setIsDeleting(true);
    try {
      const ids = [...selectedIds];
      await deleteInventoryItems(ids);
      setItems((current) => current.filter((entry) => !selectedIds.has(entry.id)));
      setOpenedId(null);
      closeSelectionMode();
    } catch (error) {
      notify(error.message);
    } finally {
      setIsDeleting(false);
    }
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
    <div className="w-full max-w-[1280px] mx-auto px-4 py-8 md:px-10 md:py-12">
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-5 mb-8">
        <div>
          <div className="flex items-center gap-2 text-orange-500 font-black text-sm mb-2">
            <Sparkles size={16} /> MY FOOD INVENTORY
          </div>
          <h1 className="text-3xl md:text-5xl font-black text-[#4E342E] flex items-center gap-3">
            <Boxes className="text-orange-500" size={42} /> 나의 식재료함
          </h1>
          <p className="text-gray-500 font-semibold mt-3">카드에 마우스를 올리거나 터치하면 상세정보를 볼 수 있어요.</p>
        </div>
        <div className="flex gap-3">
          <Summary label="보유 식재료" value={`${items.length}종`} />
          <Summary label="총 구매금액" value={`${totalValue.toLocaleString()}원`} />
        </div>
      </header>

      <section className="bg-white/80 border border-orange-100 rounded-[28px] p-4 md:p-5 shadow-sm mb-7 space-y-4">
        <div className="flex flex-col md:flex-row gap-3">
          <label className="flex-1 flex items-center gap-2 bg-white border border-orange-100 rounded-2xl px-4 py-3 focus-within:ring-2 focus-within:ring-orange-200">
            <Search size={19} className="text-orange-400" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="식재료 이름 검색"
              className="w-full outline-none text-sm font-semibold bg-transparent"
            />
          </label>
          <select
            value={sort}
            onChange={(event) => setSort(event.target.value)}
            className="bg-white border border-orange-100 rounded-2xl px-4 py-3 text-sm font-bold outline-none"
          >
            <option value="latest">최근 등록순</option>
            <option value="name">이름순</option>
            <option value="price">구매금액순</option>
          </select>
        </div>
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-hide">
            {FOOD_CATEGORIES.map((item) => (
              <button
                type="button"
                key={item.key}
                onClick={() => setCategory(item.key)}
                className={`px-4 py-2 rounded-xl text-sm font-black whitespace-nowrap transition-colors ${category === item.key ? 'bg-[#5D4037] text-white' : 'bg-orange-50 text-[#795548] hover:bg-orange-100'}`}
              >
                {item.label}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {selectionMode ? (
              <>
                <button type="button" onClick={toggleAllVisible} disabled={!visibleIds.length} className="px-3 py-2 rounded-xl bg-orange-50 text-[#795548] disabled:opacity-40 text-sm font-black whitespace-nowrap">
                  {allVisibleSelected ? '전체 해제' : '전체 선택'}
                </button>
                <button type="button" onClick={handleDeleteSelected} disabled={!selectedIds.size || isDeleting} className="px-3 py-2 rounded-xl bg-red-500 hover:bg-red-600 disabled:bg-red-200 text-white text-sm font-black flex items-center gap-1.5 whitespace-nowrap">
                  {isDeleting ? <Loader2 size={15} className="animate-spin" /> : <Trash2 size={15} />}
                  {selectedIds.size}개 삭제
                </button>
                <button type="button" onClick={closeSelectionMode} className="px-3 py-2 rounded-xl border border-gray-200 text-gray-500 text-sm font-black">취소</button>
              </>
            ) : (
              <button type="button" onClick={() => { setSelectionMode(true); setOpenedId(null); }} className="px-4 py-2 rounded-xl border border-red-200 bg-red-50 text-red-500 hover:bg-red-100 text-sm font-black flex items-center gap-1.5 whitespace-nowrap">
                <Trash2 size={15} /> 선택 삭제
              </button>
            )}
          </div>
        </div>
      </section>

      {isLoading ? (
        <div className="h-80 flex items-center justify-center text-orange-400">
          <Loader2 size={36} className="animate-spin" />
        </div>
      ) : visibleItems.length === 0 ? (
        <div className="h-80 bg-white/70 border-2 border-dashed border-orange-200 rounded-[32px] flex flex-col items-center justify-center text-gray-400">
          <Package size={54} className="text-orange-200 mb-3" />
          <p className="font-black">조건에 맞는 식재료가 없어요.</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4 md:gap-5">
          {visibleItems.map((item) => (
            <InventoryCard
              key={item.id}
              item={item}
              opened={!selectionMode && openedId === item.id}
              selectionMode={selectionMode}
              selected={selectedIds.has(item.id)}
              onSelect={() => toggleSelection(item.id)}
              onToggle={() => setOpenedId((current) => current === item.id ? null : item.id)}
              onEdit={() => beginEdit(item)}
            />
          ))}
        </div>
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

const Summary = ({ label, value }) => (
  <div className="bg-white border border-orange-100 shadow-sm rounded-2xl px-4 py-3 min-w-28">
    <p className="text-[11px] text-gray-400 font-bold">{label}</p>
    <p className="text-base font-black text-[#5D4037] mt-0.5">{value}</p>
  </div>
);

const InventoryCard = ({ item, opened, selectionMode, selected, onSelect, onToggle, onEdit }) => {
  const category = getFoodCategory(item);
  const style = CATEGORY_STYLE[category];
  const name = getInventoryItemName(item);
  const totalPrice = Number(item.total_price ?? item.price ?? 0);

  return (
    <article
      tabIndex={0}
      onClick={selectionMode ? onSelect : onToggle}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          if (selectionMode) onSelect();
          else onToggle();
        }
      }}
      className={`group relative aspect-square rounded-[26px] border-2 ${selected ? 'border-red-400 ring-4 ring-red-100' : style.ring} bg-gradient-to-br ${style.shell} p-4 shadow-sm hover:-translate-y-1 hover:shadow-xl focus:outline-none focus:ring-4 focus:ring-orange-200 transition-all cursor-pointer`}
      aria-label={selectionMode ? `${name} ${selected ? '선택 해제' : '선택'}` : `${name} 상세정보`}
      aria-pressed={selectionMode ? selected : undefined}
    >
      {selectionMode && (
        <span className={`absolute right-3 top-3 z-20 flex h-7 w-7 items-center justify-center rounded-full border-2 text-sm font-black transition-colors ${selected ? 'border-red-500 bg-red-500 text-white' : 'border-gray-300 bg-white text-transparent'}`} aria-hidden="true">
          ✓
        </span>
      )}
      <div className="h-full flex flex-col items-center justify-center text-center">
        <div className="w-16 h-16 rounded-2xl bg-white/80 shadow-inner flex items-center justify-center mb-3">
          <CategoryIcon category={category} />
        </div>
        <h2 className="w-full text-sm font-black text-[#4E342E] line-clamp-2 leading-tight">{name}</h2>
        <span className="mt-2 px-2.5 py-1 bg-white/80 rounded-full text-xs font-black text-[#795548]">
          × {item.quantity ?? 1}{item.unit ?? '개'}
        </span>
      </div>

      <div className={`absolute z-30 left-1/2 -translate-x-1/2 bottom-[calc(100%+10px)] w-64 bg-[#3E2723] text-white rounded-2xl p-4 shadow-2xl transition-all ${selectionMode ? 'hidden' : opened ? 'opacity-100 visible translate-y-0' : 'opacity-0 invisible translate-y-2 group-hover:opacity-100 group-hover:visible group-hover:translate-y-0 group-focus:opacity-100 group-focus:visible group-focus:translate-y-0'}`}>
        <div className="absolute left-1/2 -bottom-2 -translate-x-1/2 w-4 h-4 bg-[#3E2723] rotate-45" />
        <p className="text-sm font-black pr-2">{name}</p>
        <p className="text-[11px] text-orange-200 mt-1">분류: {style.label}</p>
        <dl className="grid grid-cols-2 gap-x-3 gap-y-2 mt-4 text-xs">
          <Detail label="영양 기준" value={item.food_name ?? '미등록'} wide />
          <Detail label="칼로리" value={`${Number(item.calories ?? 0).toLocaleString()} kcal`} />
          <Detail label="단가" value={`${Number(item.price ?? 0).toLocaleString()}원`} />
          <Detail label="수량" value={`${item.quantity ?? 1}${item.unit ?? '개'}`} />
          <Detail label="총액" value={`${totalPrice.toLocaleString()}원`} />
        </dl>
        <div className="mt-4 relative z-10">
          <button type="button" onClick={(event) => { event.stopPropagation(); onEdit(); }} className="w-full bg-white/15 hover:bg-white/25 rounded-lg py-2 flex items-center justify-center gap-1 font-bold text-xs">
            <Pencil size={13} /> 수정
          </button>
        </div>
      </div>
    </article>
  );
};

const Detail = ({ label, value, wide = false }) => (
  <div className={wide ? 'col-span-2' : ''}>
    <dt className="text-white/50">{label}</dt>
    <dd className="font-bold truncate mt-0.5">{value}</dd>
  </div>
);

const EditModal = ({ value, onChange, onClose, onSubmit, isSaving }) => (
  <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4" onMouseDown={onClose}>
    <form onSubmit={onSubmit} onMouseDown={(event) => event.stopPropagation()} className="w-full max-w-md bg-white rounded-[28px] p-6 shadow-2xl">
      <div className="flex items-center justify-between mb-5">
        <h2 className="text-xl font-black text-[#4E342E]">식재료 정보 수정</h2>
        <button type="button" onClick={onClose} aria-label="닫기" className="p-2 text-gray-400"><X size={20} /></button>
      </div>
      <label className="block text-xs font-black text-gray-500 mb-1">실제 상품명</label>
      <input required value={value.original_name} onChange={(event) => onChange({ ...value, original_name: event.target.value })} className="w-full border border-orange-200 rounded-xl px-3 py-2.5 outline-none focus:ring-2 focus:ring-orange-200 mb-4" />
      <div className="grid grid-cols-2 gap-3">
        <label className="col-span-2 block text-xs font-black text-gray-500">
          식재료 분류
          <select
            value={value.food_category}
            onChange={(event) => onChange({ ...value, food_category: event.target.value })}
            className="w-full mt-1 border border-orange-200 rounded-xl px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-orange-200"
          >
            {FOOD_CATEGORIES.filter((item) => item.key !== 'all').map((item) => (
              <option key={item.key} value={item.key}>{item.label}</option>
            ))}
          </select>
        </label>
        <EditField label="단가" type="number" value={value.price} onChange={(price) => onChange({ ...value, price })} />
        <EditField label="총액" type="number" value={value.total_price} onChange={(total_price) => onChange({ ...value, total_price })} />
        <EditField label="수량" type="number" value={value.quantity} onChange={(quantity) => onChange({ ...value, quantity })} />
        <EditField label="단위" value={value.unit} onChange={(unit) => onChange({ ...value, unit })} />
      </div>
      <button disabled={isSaving} className="w-full mt-5 py-3 rounded-xl bg-orange-500 hover:bg-orange-600 disabled:bg-gray-300 text-white font-black flex items-center justify-center gap-2">
        {isSaving ? <Loader2 size={18} className="animate-spin" /> : <Save size={18} />} 저장
      </button>
    </form>
  </div>
);

const EditField = ({ label, value, onChange, type = 'text' }) => (
  <label className="block text-xs font-black text-gray-500">
    {label}
    <input
      required
      min={type === 'number' ? 0 : undefined}
      type={type}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      className="w-full mt-1 border border-orange-200 rounded-xl px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-orange-200"
    />
  </label>
);

export default Inventory;
