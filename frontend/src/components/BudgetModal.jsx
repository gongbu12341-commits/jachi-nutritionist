import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { getRecipesUnderBudget } from '../api/api';

const BudgetModal = ({ onClose }) => {
  const [budget, setBudget] = useState(8000);
  const [recommendations, setRecommendations] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [retryCount, setRetryCount] = useState(0);
  const navigate = useNavigate();

  // 💡 슬라이더 조작을 멈춘 뒤 300ms 기다렸다가 예산에 맞는 게시글을 불러옵니다.
  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const data = await getRecipesUnderBudget(budget);
        if (!cancelled) setRecommendations(data);
      } catch (err) {
        if (!cancelled) setError(err.message || '추천 레시피를 불러오지 못했습니다.');
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }, 300);

    // 예산을 바꾸거나 창을 닫으면 이전 요청의 늦은 응답은 무시합니다.
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [budget, retryCount]);

  const handleRecipeClick = (post) => {
    onClose();
    navigate(`/community/${post.post_id}`);
    window.scrollTo(0, 0);
  };

  const handleModalClick = (e) => e.stopPropagation();

  return (
    <div
      className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex justify-center items-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-[#FFF9E7] w-full max-w-2xl rounded-[40px] p-8 shadow-2xl animate-in zoom-in duration-200"
        onClick={handleModalClick}
      >
        <h2 className="text-3xl font-black text-center text-[#5D4037] mb-8">[적정가 한도 설정]</h2>

        <div className="mb-8 px-4">
          <input
            type="range" min="0" max="100000" step="1000"
            value={budget}
            onChange={(e) => {
              const nextBudget = Number(e.target.value);
              if (nextBudget === budget) return;
              setIsLoading(true);
              setError('');
              setBudget(nextBudget);
            }}
            className="w-full h-3 bg-gray-200 rounded-lg cursor-pointer accent-[#8D6E63]"
          />
          <div className="flex justify-between text-gray-800 font-bold mt-2 px-1 text-sm">
            <span>0</span>
            <span>100,000</span>
          </div>
        </div>

        <div className="flex justify-center mb-10">
          <div className="bg-white px-8 py-3 rounded-full shadow-[0_0_20px_rgba(251,192,45,0.4)] border border-orange-100">
            <span className="text-xl font-bold text-gray-800">
              내가 설정한 금액: <span className="text-[#A1887F] text-2xl ml-1">{budget.toLocaleString()}원</span>
            </span>
          </div>
        </div>

        <div className="mb-10">
          <h3 className="font-bold text-gray-800 mb-4">이 한도 내에서 추천하는 메뉴들:</h3>

          {isLoading ? (
            <div className="min-h-[180px] bg-white rounded-2xl border border-orange-50 flex flex-col items-center justify-center text-gray-400">
              <Loader2 size={28} className="animate-spin mb-2 text-orange-300" />
              <p className="font-bold text-sm">레시피를 찾는 중...</p>
            </div>
          ) : error ? (
            <div className="min-h-[180px] bg-white rounded-2xl border border-orange-50 flex flex-col items-center justify-center text-gray-500 p-4" role="alert">
              <p className="font-bold text-sm text-red-600 text-center">{error}</p>
              <button
                onClick={() => {
                  setIsLoading(true);
                  setError('');
                  setRetryCount((count) => count + 1);
                }}
                className="mt-3 text-sm font-bold text-[#5D4037] underline underline-offset-4"
              >
                다시 불러오기
              </button>
            </div>
          ) : recommendations.length > 0 ? (
            <div className="flex flex-col gap-3 max-h-[300px] overflow-y-auto pr-2 scrollbar-hide">
              {recommendations.map((post) => (
                <div
                  key={post.post_id}
                  onClick={() => handleRecipeClick(post)}
                  className="bg-white p-3 rounded-2xl shadow-sm border border-orange-50 flex items-center gap-4 cursor-pointer hover:bg-orange-50 transition-all group"
                >
                  {/* 💡 img → image_url 필드명 변경 */}
                  {post.image_url ? (
                    <img src={post.image_url} alt={post.title} className="w-20 h-20 rounded-xl object-cover" />
                  ) : (
                    <div className="w-20 h-20 rounded-xl bg-gray-100 flex items-center justify-center text-[10px] text-gray-400 p-1 text-center">
                      이미지 없음
                    </div>
                  )}

                  <div className="flex flex-col justify-center flex-grow min-w-0">
                    <p className="font-extrabold text-gray-800 text-sm truncate">{post.title}</p>
                    <p className="text-xs text-gray-500 mt-1 line-clamp-1">{post.content}</p>
                    {/* 💡 author → author_name, price → recipe_price */}
                    <p className="text-[10px] text-orange-400 font-bold mt-1">by {post.author_name} | {post.recipe_price?.toLocaleString()}원</p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="min-h-[180px] bg-white rounded-2xl border border-orange-50 flex flex-col items-center justify-center text-gray-500">
              <span className="text-3xl mb-2">🤔</span>
              <p className="font-bold text-sm">해당 금액으로 만들 수 있는 레시피가 없어요.</p>
            </div>
          )}
        </div>

        <div className="flex justify-center gap-4">
          <button onClick={onClose} className="px-10 py-3 rounded-full font-bold text-white bg-gray-400 hover:bg-gray-500 transition-colors">취소</button>
          <button onClick={onClose} className="px-10 py-3 rounded-full font-bold text-white bg-[#D67A3B] hover:bg-[#C06020] transition-colors shadow-md">설정 완료</button>
        </div>
      </div>
    </div>
  );
};

export default BudgetModal;
