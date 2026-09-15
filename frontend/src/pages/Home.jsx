import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CalendarDays, ChevronRight, Flame, Loader2, LogIn, PieChart, ReceiptText } from 'lucide-react';

import { addInventoryItems, getInventoryList, getOcrHistory } from '../api/api';
import PopularPosts from '../components/PopularPosts';
import UploadCard from '../components/UploadCard';
import ReceiptDetail from '../components/ReceiptDetail';
import { useNotice } from '../context/NoticeContext';

const Home = ({ user }) => {
  const navigate = useNavigate();
  const { notify } = useNotice();
  const [ingredients, setIngredients] = useState([]);
  const [selectedReceipt, setSelectedReceipt] = useState(null);
  const [receiptHistory, setReceiptHistory] = useState([]);
  const [isLoading, setIsLoading] = useState(Boolean(user));
  const [isHistoryLoading, setIsHistoryLoading] = useState(Boolean(user));

  const loadInventory = async () => {
    const data = await getInventoryList();
    setIngredients(data.items);
  };

  const loadReceiptHistory = async () => {
    if (!user) return;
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
    if (!user) return undefined;

    const load = async () => {
      const [inventoryResult, historyResult] = await Promise.allSettled([
          getInventoryList(),
          getOcrHistory(),
      ]);
      if (cancelled) return;
      if (inventoryResult.status === 'fulfilled') setIngredients(inventoryResult.value.items);
      else console.error('식재료 목록 로딩 실패:', inventoryResult.reason);
      if (historyResult.status === 'fulfilled') setReceiptHistory(historyResult.value.items);
      else console.error('영수증 분석 내역 로딩 실패:', historyResult.reason);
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
    }),
    { calories: 0, protein: 0, fat: 0, carbs: 0 },
  );

  return (
    <div className="w-full max-w-[1180px] mx-auto p-4 md:p-10 flex flex-col gap-8 animate-in fade-in duration-500">
      {selectedReceipt && <ReceiptDetail key={selectedReceipt.ocr_id} receipt={selectedReceipt} onDeleted={(id) => {
        setReceiptHistory((current) => current.filter((entry) => entry.ocr_id !== id));
        setSelectedReceipt(null);
        loadReceiptHistory();
      }} onClose={() => setSelectedReceipt(null)} />}
      <section className="grid lg:grid-cols-[0.9fr_1.1fr] gap-6">
        <div className="flex flex-col gap-6">
          <UploadCard onSaveIngredients={handleSaveIngredients} onAnalyzed={loadReceiptHistory} />
          <ReceiptHistory
            user={user}
            items={receiptHistory}
            onOpen={setSelectedReceipt}
            isLoading={isHistoryLoading}
            navigate={navigate}
          />
        </div>

        <div className="bg-white p-7 md:p-9 rounded-[36px] shadow-sm border border-orange-100 min-h-[260px]">
          <div className="flex items-center justify-between gap-4 mb-7">
            <h2 className="text-2xl font-extrabold text-[#5D4037] flex items-center gap-2">
              <PieChart className="text-orange-400" size={27} /> 누적 영양소 분석
            </h2>
            {user && (
              <button
                type="button"
                onClick={() => navigate('/inventory')}
                className="text-sm font-black text-orange-600 hover:text-orange-700"
              >
                식재료함 보기 →
              </button>
            )}
          </div>

          {!user ? (
            <LoginPrompt navigate={navigate} />
          ) : isLoading ? (
            <div className="h-36 flex items-center justify-center text-orange-300">
              <Loader2 className="animate-spin" size={30} />
            </div>
          ) : ingredients.length === 0 ? (
            <div className="h-36 flex flex-col items-center justify-center text-gray-400 gap-2">
              <PieChart size={38} className="text-gray-200" />
              <p className="font-bold text-sm">영수증을 등록하면 영양소가 분석됩니다.</p>
            </div>
          ) : (
            <div className="space-y-5">
              <div className="bg-orange-50 p-5 rounded-3xl flex justify-between items-center border border-orange-100">
                <span className="flex items-center gap-2 text-[#5D4037] font-black">
                  <Flame className="text-orange-500" /> 총 칼로리
                </span>
                <strong className="text-3xl text-orange-600">{Math.round(totals.calories).toLocaleString()} kcal</strong>
              </div>
              <div className="grid grid-cols-3 gap-3 text-center">
                <Nutrient label="단백질" value={totals.protein} color="blue" />
                <Nutrient label="지방" value={totals.fat} color="red" />
                <Nutrient label="탄수화물" value={totals.carbs} color="yellow" />
              </div>
            </div>
          )}
        </div>
      </section>

      <section className="bg-[#FFEBB7] p-6 md:p-10 rounded-[40px] shadow-sm border border-orange-100">
        <div className="flex justify-between items-end mb-7 px-2">
          <h2 className="text-2xl md:text-4xl font-black text-[#5D4037]">인기 게시판 🔥</h2>
          <button
            type="button"
            onClick={() => navigate('/community')}
            className="flex items-center gap-1 font-bold text-orange-600 hover:text-orange-700"
          >
            더보기 <ChevronRight size={18} strokeWidth={3} />
          </button>
        </div>
        <PopularPosts />
      </section>
    </div>
  );
};

const nutrientColors = {
  blue: 'bg-blue-50 text-blue-700',
  red: 'bg-red-50 text-red-700',
  yellow: 'bg-yellow-50 text-yellow-700',
};

const Nutrient = ({ label, value, color }) => (
  <div className={`p-4 rounded-2xl ${nutrientColors[color]}`}>
    <p className="text-xs font-bold opacity-70 mb-1">{label}</p>
    <p className="text-xl font-black">{Math.round(value)}g</p>
  </div>
);

const LoginPrompt = ({ navigate }) => (
  <div className="h-36 flex flex-col items-center justify-center text-gray-400 gap-3">
    <p className="font-bold text-sm">로그인하면 영양 분석을 확인할 수 있어요.</p>
    <button
      type="button"
      onClick={() => navigate('/login')}
      className="flex items-center gap-1.5 text-sm font-bold text-orange-500"
    >
      <LogIn size={16} /> 로그인하러 가기
    </button>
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

const ReceiptHistory = ({ user, items, isLoading, navigate, onOpen }) => (
  <section className="bg-white p-5 md:p-6 rounded-[30px] shadow-sm border border-orange-100 min-h-[230px]">
    <div className="flex items-center justify-between mb-4">
      <h2 className="text-xl font-extrabold text-[#5D4037] flex items-center gap-2">
        <ReceiptText className="text-orange-400" size={23} /> 영수증 분석 내역
      </h2>
      {user && items.length > 0 && (
        <span className="text-xs font-bold text-gray-400">최근 {items.length}건</span>
      )}
    </div>

    {!user ? (
      <LoginPrompt navigate={navigate} />
    ) : isLoading ? (
      <div className="h-32 flex items-center justify-center text-orange-300">
        <Loader2 className="animate-spin" size={28} />
      </div>
    ) : items.length === 0 ? (
      <div className="h-32 flex flex-col items-center justify-center text-gray-400 gap-2">
        <ReceiptText size={35} className="text-gray-200" />
        <p className="font-bold text-sm">아직 분석한 영수증이 없어요.</p>
      </div>
    ) : (
      <div className="h-[158px] space-y-2 overflow-y-auto overscroll-contain pr-2">
        {items.map((item) => (
          <button type="button" onClick={() => onOpen(item)} aria-label={`${item.store_name || '마트'} 영수증 상세 보기`} key={item.ocr_id} className="w-full text-left hover:bg-orange-100 focus-visible:ring-2 focus-visible:ring-orange-400 outline-none flex items-center gap-3 rounded-2xl border border-orange-100 bg-orange-50/50 px-4 py-3">
            <div className="h-10 w-10 shrink-0 rounded-xl bg-white text-orange-500 shadow-sm flex items-center justify-center">
              <ReceiptText size={20} />
            </div>
            <div className="min-w-0 flex-1">
              <p className="font-black text-sm text-[#5D4037] truncate" title={item.store_name}>
                {item.store_name || '마트'} 영수증
              </p>
              <p className="mt-0.5 flex items-center gap-1 text-[11px] font-semibold text-gray-400">
                <CalendarDays size={12} /> {formatReceiptDate(item.created_at)}
              </p>
            </div>
            <div className="shrink-0 text-right">
              <p className="text-sm font-black text-orange-600">{Number(item.total_price).toLocaleString()}원</p>
              <p className="text-[11px] font-bold text-gray-400">
                {item.item_count}개 인식 · {item.saved_item_count > 0 ? `${item.saved_item_count}개 저장` : '저장 전'}
              </p>
            </div>
          </button>
        ))}
      </div>
    )}
  </section>
);

export default Home;
