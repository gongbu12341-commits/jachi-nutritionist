import { CheckCircle2, Flame } from 'lucide-react';
import { getInventoryItemName } from '../utils/utils';

// UploadCard가 API로 받은 분석 결과를 표시한다.
// item 형태 = Inventory + Food_dictionary 조인:
//    { food_id, food_name, custom_name, price, quantity, unit, calories, protein, fat, carbs }
const OcrResult = ({ items = [], onClose, onSave }) => {
  const totalPrice = items.reduce(
    (acc, item) => acc + (item.total_price ?? item.price ?? 0),
    0,
  );

  const handleSaveClick = () => {
    onSave(items);
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex justify-center items-center p-4">
      <div className="bg-white w-full max-w-md rounded-3xl p-8 shadow-2xl animate-in zoom-in duration-200">

        <div className="flex flex-col items-center mb-6">
          <CheckCircle2 size={50} className="text-green-500 mb-3" />
          <h2 className="text-2xl font-black text-[#5D4037]">영수증 분석 완료!</h2>
          <p className="text-gray-500 text-sm mt-1">식재료와 영양소 정보가 인식되었습니다.</p>
        </div>

        <div className="bg-[#FFF9E7] p-4 rounded-2xl mb-6 max-h-56 overflow-y-auto space-y-3">
          {items.map((item, idx) => (
            <div key={idx} className="flex flex-col py-2 border-b border-orange-100 last:border-0">
              <div className="flex justify-between items-center">
                {/* 💡 name → food_name(사전 매칭) 또는 custom_name(직접 인식), 수량/단위 표시 추가 */}
                <span className="font-bold text-gray-700">
                  {getInventoryItemName(item)}
                  {item.quantity && item.unit && (
                    <span className="text-xs text-gray-400 font-medium ml-1.5">{item.quantity}{item.unit}</span>
                  )}
                </span>
                <span className="text-orange-600 font-bold text-sm">
                  {(item.total_price ?? item.price ?? 0).toLocaleString()}원
                </span>
              </div>
              {item.food_name && item.food_name !== item.original_name && (
                <p className="text-[11px] text-gray-400 mt-1">영양정보 기준: {item.food_name}</p>
              )}
              {/* 💡 kcal → calories (Food_dictionary), 사전 매칭 실패 시 영양정보 없음 표시 */}
              <div className="flex gap-2 mt-2 flex-wrap">
                {item.calories != null ? (
                  <>
                    <span className="text-xs bg-orange-100 text-orange-600 px-2 py-1 rounded-md flex items-center gap-1 font-bold">
                      <Flame size={12}/> {item.calories}kcal
                    </span>
                    <span className="text-xs bg-blue-50 text-blue-500 px-2 py-1 rounded-md font-bold">단 {item.protein}g</span>
                    <span className="text-xs bg-red-50 text-red-500 px-2 py-1 rounded-md font-bold">지 {item.fat}g</span>
                    <span className="text-xs bg-yellow-50 text-yellow-600 px-2 py-1 rounded-md font-bold">탄 {item.carbs}g</span>
                  </>
                ) : (
                  <span className="text-xs bg-gray-100 text-gray-400 px-2 py-1 rounded-md font-bold">
                    영양정보 미등록 (음식 사전에 없는 재료)
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>

        <div className="flex justify-between items-center mb-8 px-2">
          <span className="font-bold text-gray-500">총 구매 금액</span>
          <span className="text-xl font-black text-[#5D4037]">{totalPrice.toLocaleString()}원</span>
        </div>

        <div className="flex gap-3">
          <button onClick={onClose} className="flex-1 py-3 rounded-xl font-bold text-gray-500 bg-gray-100 hover:bg-gray-200 transition-colors">
            다시 찍기
          </button>
          <button onClick={handleSaveClick} className="flex-1 py-3 rounded-xl font-bold text-white bg-green-500 hover:bg-green-600 transition-colors shadow-md">
            식재료함에 저장
          </button>
        </div>

      </div>
    </div>
  );
};

export default OcrResult;
