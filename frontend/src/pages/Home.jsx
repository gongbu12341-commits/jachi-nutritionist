import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, ChevronRight, Loader2, ReceiptText, X } from 'lucide-react';

import { addInventoryItems, getBudgetSummary, getInventoryList, getOcrHistory, getPosts } from '../api/api';
import Landing from '../components/Landing';
import RecipeCard from '../components/RecipeCard';
import PantryOverview from '../components/PantryOverview';
import { CardGridSkeleton } from '../components/PopularPosts';
import UploadCard from '../components/UploadCard';
import ReceiptDetail from '../components/ReceiptDetail';
import RecommendedRecipes from '../components/RecommendedRecipes';
import { useNotice } from '../context/NoticeContext';

// 비로그인: 소개 랜딩 / 로그인: 개인 대시보드
const Home = ({ user }) => (user ? <Dashboard user={user} /> : <Landing />);

const Dashboard = ({ user }) => {
  const navigate = useNavigate();
  const { notify } = useNotice();
  const [ingredients, setIngredients] = useState([]);
  const [posts, setPosts] = useState([]);
  const [selectedReceipt, setSelectedReceipt] = useState(null);
  const [receiptHistory, setReceiptHistory] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isHistoryLoading, setIsHistoryLoading] = useState(true);
  const [summary, setSummary] = useState(null);

  const loadInventory = async () => {
    const data = await getInventoryList();
    setIngredients(data.items);
  };

  const loadSummary = async () => {
    try {
      setSummary(await getBudgetSummary());
    } catch (error) {
      console.error('식비 요약 로딩 실패:', error);
    }
  };

  const loadReceiptHistory = async () => {
    setIsHistoryLoading(true);
    try {
      const data = await getOcrHistory();
      setReceiptHistory(data.items);
    } catch (error) {
      console.error('영수증 분석 내역 로딩 실패:', error);
    } finally {
      setIsHistoryLoading(false);
    }
  };

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      const [inventoryResult, historyResult, postsResult, summaryResult] = await Promise.allSettled([
        getInventoryList(),
        getOcrHistory(),
        getPosts(),
        getBudgetSummary(),
      ]);
      if (cancelled) return;
      if (inventoryResult.status === 'fulfilled') setIngredients(inventoryResult.value.items);
      else console.error('식재료 목록 로딩 실패:', inventoryResult.reason);
      if (historyResult.status === 'fulfilled') setReceiptHistory(historyResult.value.items);
      else console.error('영수증 분석 내역 로딩 실패:', historyResult.reason);
      if (postsResult.status === 'fulfilled') setPosts(postsResult.value);
      else console.error('게시글 로딩 실패:', postsResult.reason);
      if (summaryResult.status === 'fulfilled') setSummary(summaryResult.value);
      else console.error('식비 요약 로딩 실패:', summaryResult.reason);
      setIsLoading(false);
      setIsHistoryLoading(false);
    };
    load();
    return () => { cancelled = true; };
  }, [user]);

  const handleSaveIngredients = async (newItems, ocrId) => {
    try {
      await addInventoryItems(
        newItems.map((item) => ({
          food_id: item.food_id ?? null,
          custom_name: item.custom_name ?? null,
          original_name: item.original_name ?? item.custom_name ?? item.food_name ?? null,
          price: item.price ?? null,
          total_price: item.total_price ?? item.price ?? null,
          quantity: item.quantity ?? 1,
          unit: item.unit ?? '개',
          food_category: item.food_category ?? null,
        })),
        ocrId ?? null,
      );
      await Promise.all([loadInventory(), loadReceiptHistory(), loadSummary()]);
      notify({
        title: '식재료 저장 완료',
        message: '새 식재료를 인벤토리에 저장했어요.',
        onClose: () => navigate('/inventory'),
      });
    } catch (error) {
      notify(error.message);
    }
  };

  const popular = useMemo(
    () => [...posts].sort((a, b) => b.like_count - a.like_count || b.avg_star - a.avg_star).slice(0, 5),
    [posts],
  );

  const today = new Intl.DateTimeFormat('ko-KR', { month: 'long', day: 'numeric', weekday: 'long' }).format(new Date());

  return (
    <div className="mx-auto flex max-w-6xl animate-fade-up flex-col gap-10 px-5 pb-8 pt-10 sm:px-8">
      {selectedReceipt && <ReceiptDetail key={selectedReceipt.ocr_id} receipt={selectedReceipt} onDeleted={(id) => {
        setReceiptHistory((current) => current.filter((entry) => entry.ocr_id !== id));
        setSelectedReceipt(null);
        loadReceiptHistory();
      }} onClose={() => setSelectedReceipt(null)} />}

      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-sm font-medium text-muted">{today}</p>
          <h1 className="mt-1 text-3xl font-bold sm:text-4xl">{user.user_name}님, 오늘은 뭐 해먹을까요?</h1>
        </div>
        <Link to="/inventory" className="btn btn-secondary self-start sm:self-auto">내 식재료함 <ArrowRight size={16} /></Link>
      </header>

      <section className="grid gap-5 lg:grid-cols-[1.15fr_1fr]">
        <UploadCard onSaveIngredients={handleSaveIngredients} onAnalyzed={loadReceiptHistory}>
          <ReceiptHistory items={receiptHistory} onOpen={setSelectedReceipt} isLoading={isHistoryLoading} />
        </UploadCard>
        <PantryOverview summary={summary} isLoading={isLoading} />
      </section>

      {isLoading ? (
        <CardGridSkeleton count={4} />
      ) : (
        <RecommendedRecipes posts={posts} ingredients={ingredients} dailyAllowance={summary?.daily_allowance} />
      )}

      <PopularFeed posts={popular} isLoading={isLoading} />
    </div>
  );
};

const formatReceiptDate = (value) => {
  const date = new Date(String(value).replace(' ', 'T'));
  if (Number.isNaN(date.getTime())) return '-';
  return new Intl.DateTimeFormat('ko-KR', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
};

// 영수증이 많아져도 홈 화면이 길어지지 않도록 카드에는 최근 몇 건만 보여 준다.
const RECENT_RECEIPT_COUNT = 3;

// 영수증 카드 안에 들어가는 최근 분석 내역. 나머지는 '더보기' 창에서 본다.
const ReceiptHistory = ({ items, isLoading, onOpen }) => {
  const [isAllOpen, setIsAllOpen] = useState(false);
  const hiddenCount = items.length - RECENT_RECEIPT_COUNT;

  return (
    <div className="border-t border-line pt-4">
      <div className="mb-2 flex items-center justify-between">
        <h3 className="text-sm font-bold text-ink">영수증 분석 내역</h3>
        {items.length > 0 && <span className="text-xs text-muted">전체 {items.length}건</span>}
      </div>

      {isLoading ? (
        <div className="flex h-32 items-center justify-center text-muted"><Loader2 className="animate-spin" /></div>
      ) : items.length === 0 ? (
        <div className="flex h-32 flex-col items-center justify-center gap-2 text-muted">
          <ReceiptText size={28} className="text-line" />
          <p className="text-sm">아직 분석한 영수증이 없어요.</p>
        </div>
      ) : (
        <>
          <ul className="-mx-3 space-y-0.5">
            {items.slice(0, RECENT_RECEIPT_COUNT).map((item) => (
              <li key={item.ocr_id}><ReceiptRow item={item} onOpen={onOpen} /></li>
            ))}
          </ul>
          {hiddenCount > 0 && (
            <button type="button" onClick={() => setIsAllOpen(true)} className="btn btn-ghost mt-1 w-full py-2 text-sm">
              더보기 ({hiddenCount}건) <ChevronRight size={16} />
            </button>
          )}
        </>
      )}

      {isAllOpen && (
        <ReceiptHistoryModal
          items={items}
          onClose={() => setIsAllOpen(false)}
          onOpen={(item) => { setIsAllOpen(false); onOpen(item); }}
        />
      )}
    </div>
  );
};

const ReceiptRow = ({ item, onOpen }) => (
  <button type="button" onClick={() => onOpen(item)} aria-label={`${item.store_name || '마트'} 영수증 상세 보기`} className="flex w-full items-center gap-3 rounded-2xl px-3 py-3 text-left outline-none transition-colors hover:bg-cream focus-visible:ring-2 focus-visible:ring-caramel/30">
    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-peach-soft text-terra"><ReceiptText size={18} /></span>
    <div className="min-w-0 flex-1">
      <p className="truncate text-sm font-semibold text-ink" title={item.store_name}>{item.store_name || '마트'} 영수증</p>
      <p className="mt-0.5 text-xs text-muted">{formatReceiptDate(item.created_at)}</p>
    </div>
    <div className="shrink-0 text-right">
      <p className="text-sm font-bold text-ink">{Number(item.total_price).toLocaleString()}원</p>
      <p className="text-[11px] text-muted">
        {item.item_count}개 인식 · {item.saved_item_count > 0 ? `${item.saved_item_count}개 저장` : '저장 전'}
      </p>
    </div>
  </button>
);

// 전체 분석 내역 창. 항목을 누르면 이 창을 닫고 영수증 상세를 연다.
const ReceiptHistoryModal = ({ items, onClose, onOpen }) => {
  useEffect(() => {
    const closeOnEscape = (event) => { if (event.key === 'Escape') onClose(); };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [onClose]);

  return (
    <div className="overlay" onMouseDown={onClose}>
      <div role="dialog" aria-modal="true" aria-labelledby="receipt-history-title" onMouseDown={(event) => event.stopPropagation()} className="modal flex max-h-[80vh] max-w-md flex-col p-6">
        <div className="mb-3 flex items-center justify-between">
          <h2 id="receipt-history-title" className="text-lg font-bold">영수증 분석 내역 <span className="text-sm font-medium text-muted">{items.length}건</span></h2>
          <button type="button" onClick={onClose} aria-label="닫기" className="icon-btn -mr-2" autoFocus><X size={20} /></button>
        </div>
        <ul className="-mx-3 min-h-0 flex-1 space-y-0.5 overflow-y-auto overscroll-contain">
          {items.map((item) => (
            <li key={item.ocr_id}><ReceiptRow item={item} onOpen={onOpen} /></li>
          ))}
        </ul>
      </div>
    </div>
  );
};

// 커뮤니티 인기글 TOP 5 (좋아요 → 별점 순). 폰에서는 옆으로 넘겨 본다.
const PopularFeed = ({ posts, isLoading }) => (
  <section>
    <div className="mb-5 flex items-end justify-between gap-4">
      <div>
        <h2 className="text-2xl font-bold">커뮤니티 인기글 TOP 5</h2>
        <p className="mt-1 text-sm text-muted">좋아요를 많이 받은 글이에요.</p>
      </div>
      <Link to="/community" className="btn btn-ghost shrink-0">더보기 <ChevronRight size={16} /></Link>
    </div>
    {isLoading ? (
      <CardGridSkeleton count={4} />
    ) : posts.length === 0 ? (
      <p className="card py-14 text-center text-sm text-muted">아직 게시글이 없어요.</p>
    ) : (
      <ol className="-mx-5 flex snap-x snap-mandatory gap-4 overflow-x-auto px-5 pb-2 sm:-mx-8 sm:px-8 lg:mx-0 lg:grid lg:grid-cols-5 lg:overflow-visible lg:px-0 lg:pb-0">
        {posts.map((post, index) => (
          <li key={post.post_id} className="grid w-[68%] shrink-0 snap-start sm:w-[40%] lg:w-auto">
            <RecipeCard post={post} rank={index + 1} compact />
          </li>
        ))}
      </ol>
    )}
  </section>
);

export default Home;
