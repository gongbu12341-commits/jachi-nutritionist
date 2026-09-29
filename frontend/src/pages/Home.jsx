import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, ChefHat, ChevronRight, Loader2, ReceiptText } from 'lucide-react';

import { addInventoryItems, getInventoryList, getOcrHistory, getPosts } from '../api/api';
import Landing from '../components/Landing';
import RecipeCard from '../components/RecipeCard';
import LevelBadge from '../components/LevelBadge';
import { CardGridSkeleton } from '../components/PopularPosts';
import UploadCard from '../components/UploadCard';
import ReceiptDetail from '../components/ReceiptDetail';
import { useNotice } from '../context/NoticeContext';
import { recommendRecipes } from '../utils/recipeMatch';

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

  const loadInventory = async () => {
    const data = await getInventoryList();
    setIngredients(data.items);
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
      const [inventoryResult, historyResult, postsResult] = await Promise.allSettled([
        getInventoryList(),
        getOcrHistory(),
        getPosts(),
      ]);
      if (cancelled) return;
      if (inventoryResult.status === 'fulfilled') setIngredients(inventoryResult.value.items);
      else console.error('식재료 목록 로딩 실패:', inventoryResult.reason);
      if (historyResult.status === 'fulfilled') setReceiptHistory(historyResult.value.items);
      else console.error('영수증 분석 내역 로딩 실패:', historyResult.reason);
      if (postsResult.status === 'fulfilled') setPosts(postsResult.value);
      else console.error('게시글 로딩 실패:', postsResult.reason);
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
      await loadInventory();
      await loadReceiptHistory();
      notify({
        title: '식재료 저장 완료',
        message: '새 식재료를 인벤토리에 저장했어요.',
        onClose: () => navigate('/inventory'),
      });
    } catch (error) {
      notify(error.message);
    }
  };

  const totals = ingredients.reduce(
    (sum, item) => ({
      calories: sum.calories + (Number(item.calories) || 0),
      protein: sum.protein + (Number(item.protein) || 0),
      fat: sum.fat + (Number(item.fat) || 0),
      carbs: sum.carbs + (Number(item.carbs) || 0),
      price: sum.price + (Number(item.total_price ?? item.price) || 0),
    }),
    { calories: 0, protein: 0, fat: 0, carbs: 0, price: 0 },
  );

  const recommendations = useMemo(() => recommendRecipes(posts, ingredients, 4), [posts, ingredients]);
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
        <UploadCard onSaveIngredients={handleSaveIngredients} onAnalyzed={loadReceiptHistory} />
        <PantrySummary isLoading={isLoading} count={ingredients.length} totals={totals} />
      </section>

      <section>
        <div className="mb-5 flex items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold">내 재료로 만들 수 있는 레시피</h2>
            <p className="mt-1 text-sm text-muted">식재료함과 레시피 재료를 비교해 겹치는 게 많은 순서로 골랐어요.</p>
          </div>
          <Link to="/community?mine=1" className="btn btn-ghost hidden shrink-0 sm:inline-flex">더 찾아보기 <ChevronRight size={16} /></Link>
        </div>
        {isLoading ? (
          <CardGridSkeleton count={4} />
        ) : recommendations.length > 0 ? (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {recommendations.map(({ post, match }) => <RecipeCard key={post.post_id} post={post} match={match} />)}
          </div>
        ) : (
          <div className="card flex flex-col items-center gap-3 px-6 py-12 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-butter text-caramel"><ChefHat size={22} /></span>
            <p className="font-semibold text-ink">{ingredients.length ? '겹치는 재료가 있는 레시피가 아직 없어요' : '식재료함이 비어 있어요'}</p>
            <p className="text-sm text-muted">
              {ingredients.length ? '커뮤니티에서 다른 레시피를 둘러보거나 직접 공유해 보세요.' : '영수증을 올리면 가진 재료로 만들 수 있는 레시피를 추천해 드려요.'}
            </p>
          </div>
        )}
      </section>

      <section className="grid gap-5 lg:grid-cols-[1fr_1.15fr]">
        <ReceiptHistory items={receiptHistory} onOpen={setSelectedReceipt} isLoading={isHistoryLoading} />
        <PopularList posts={popular} isLoading={isLoading} />
      </section>
    </div>
  );
};

const PantrySummary = ({ isLoading, count, totals }) => {
  const macroTotal = totals.protein + totals.fat + totals.carbs;
  const macros = [
    { label: '탄수화물', value: totals.carbs, color: 'bg-honey' },
    { label: '단백질', value: totals.protein, color: 'bg-caramel' },
    { label: '지방', value: totals.fat, color: 'bg-peach' },
  ];

  return (
    <div className="card flex flex-col p-6 md:p-7">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold">식재료함 한눈에 보기</h2>
        <Link to="/inventory" className="text-sm font-medium text-muted hover:text-ink">전체 <ChevronRight size={14} className="inline" /></Link>
      </div>
      {isLoading ? (
        <div className="flex flex-1 items-center justify-center py-12 text-muted"><Loader2 className="animate-spin" /></div>
      ) : (
        <>
          <dl className="mt-5 grid grid-cols-3 gap-3">
            <Stat label="보유 식재료" value={count} unit="종" />
            <Stat label="총 구매금액" value={Math.round(totals.price).toLocaleString()} unit="원" />
            <Stat label="누적 칼로리" value={Math.round(totals.calories).toLocaleString()} unit="kcal" />
          </dl>
          <div className="mt-6">
            <p className="text-[13px] font-semibold text-muted">영양소 비율</p>
            {macroTotal > 0 ? (
              <>
                <div className="mt-2 flex h-3 overflow-hidden rounded-full bg-cream-deep">
                  {macros.map((m) => <span key={m.label} className={m.color} style={{ width: `${(m.value / macroTotal) * 100}%` }} />)}
                </div>
                <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm">
                  {macros.map((m) => (
                    <li key={m.label} className="flex items-center gap-1.5">
                      <span className={`h-2.5 w-2.5 rounded-full ${m.color}`} />
                      <span className="text-muted">{m.label}</span>
                      <b className="font-semibold text-ink">{Math.round(m.value)}g</b>
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <p className="mt-2 text-sm text-muted">영수증을 등록하면 영양소가 분석됩니다.</p>
            )}
          </div>
        </>
      )}
    </div>
  );
};

const Stat = ({ label, value, unit }) => (
  <div className="rounded-2xl bg-cream/70 px-3 py-3.5">
    <dt className="text-xs text-muted">{label}</dt>
    <dd className="mt-1 truncate text-lg font-bold text-ink">
      {value}<span className="ml-0.5 text-xs font-medium text-muted">{unit}</span>
    </dd>
  </div>
);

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

const ReceiptHistory = ({ items, isLoading, onOpen }) => (
  <section className="card p-6">
    <div className="mb-4 flex items-center justify-between">
      <h2 className="text-lg font-bold">영수증 분석 내역</h2>
      {items.length > 0 && <span className="text-xs text-muted">최근 {items.length}건</span>}
    </div>

    {isLoading ? (
      <div className="flex h-40 items-center justify-center text-muted"><Loader2 className="animate-spin" /></div>
    ) : items.length === 0 ? (
      <div className="flex h-40 flex-col items-center justify-center gap-2 text-muted">
        <ReceiptText size={30} className="text-line" />
        <p className="text-sm">아직 분석한 영수증이 없어요.</p>
      </div>
    ) : (
      <ul className="max-h-[276px] space-y-1 overflow-y-auto overscroll-contain pr-1">
        {items.map((item) => (
          <li key={item.ocr_id}>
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
          </li>
        ))}
      </ul>
    )}
  </section>
);

const PopularList = ({ posts, isLoading }) => (
  <section className="card p-6">
    <div className="mb-4 flex items-center justify-between">
      <h2 className="text-lg font-bold">커뮤니티 인기글</h2>
      <Link to="/community" className="text-sm font-medium text-muted hover:text-ink">더보기 <ChevronRight size={14} className="inline" /></Link>
    </div>
    {isLoading ? (
      <div className="flex h-40 items-center justify-center text-muted"><Loader2 className="animate-spin" /></div>
    ) : posts.length === 0 ? (
      <p className="py-14 text-center text-sm text-muted">아직 게시글이 없어요.</p>
    ) : (
      <ol className="divide-y divide-line">
        {posts.map((post, index) => (
          <li key={post.post_id}>
            <Link to={`/community/${post.post_id}`} className="group flex items-center gap-4 py-3">
              <span className={`w-5 text-center text-lg font-bold ${index < 3 ? 'text-caramel' : 'text-muted/50'}`}>{index + 1}</span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium text-ink group-hover:text-caramel">{post.title}</p>
                <p className="flex items-center gap-1.5 text-xs text-muted"><span className="truncate">{post.category_name} · {post.author_name}</span><LevelBadge level={post.author_level} /></p>
              </div>
              <span className="shrink-0 text-xs text-muted">좋아요 {post.like_count}</span>
            </Link>
          </li>
        ))}
      </ol>
    )}
  </section>
);

export default Home;
