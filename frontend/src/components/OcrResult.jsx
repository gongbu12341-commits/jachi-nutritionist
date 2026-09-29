import { CheckCircle2 } from 'lucide-react';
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
    <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="ocr-title">
      <div className="modal flex max-h-[88vh] max-w-lg flex-col">
        <header className="flex items-center gap-3 border-b border-line p-6">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-butter text-caramel"><CheckCircle2 size={22} /></span>
          <div>
            <h2 id="ocr-title" className="text-lg font-bold">영수증 분석 완료</h2>
            <p className="text-sm text-muted">{items.length}개 품목을 찾았어요. 저장 전에 확인해 주세요.</p>
          </div>
        </header>

        <ul className="flex-1 divide-y divide-line overflow-y-auto px-6">
          {items.map((item, idx) => (
            <li key={idx} className="py-4">
              <div className="flex items-start justify-between gap-3">
                {/* 💡 name → food_name(사전 매칭) 또는 custom_name(직접 인식), 수량/단위 표시 */}
                <p className="font-semibold text-ink">
                  {getInventoryItemName(item)}
                  {item.quantity && item.unit && (
                    <span className="ml-1.5 text-xs font-normal text-muted">{item.quantity}{item.unit}</span>
                  )}
                </p>
                <span className="shrink-0 text-sm font-semibold text-ink">
                  {(item.total_price ?? item.price ?? 0).toLocaleString()}원
                </span>
              </div>
              {item.food_name && item.food_name !== item.original_name && (
                <p className="mt-0.5 text-xs text-muted">영양정보 기준: {item.food_name}</p>
              )}
              {/* 💡 사전 매칭 실패 시 영양정보 없음 표시 */}
              <div className="mt-2 flex flex-wrap gap-1.5 text-[11px] font-medium">
                {item.calories != null ? (
                  <>
                    <span className="rounded-full bg-peach-soft px-2 py-0.5 text-terra">{item.calories}kcal</span>
                    <span className="rounded-full bg-cream px-2 py-0.5 text-muted">탄 {item.carbs}g</span>
                    <span className="rounded-full bg-cream px-2 py-0.5 text-muted">단 {item.protein}g</span>
                    <span className="rounded-full bg-cream px-2 py-0.5 text-muted">지 {item.fat}g</span>
                  </>
                ) : (
                  <span className="rounded-full bg-cream px-2 py-0.5 text-muted">영양정보 미등록 (음식 사전에 없는 재료)</span>
                )}
              </div>
            </li>
          ))}
        </ul>

        <footer className="border-t border-line p-6">
          <div className="mb-5 flex items-center justify-between">
            <span className="text-sm text-muted">총 구매 금액</span>
            <span className="text-xl font-bold text-ink">{totalPrice.toLocaleString()}원</span>
          </div>
          <div className="flex gap-2.5">
            <button type="button" onClick={onClose} className="btn btn-secondary flex-1 py-3">다시 찍기</button>
            <button type="button" onClick={handleSaveClick} className="btn btn-accent flex-1 py-3">식재료함에 저장</button>
          </div>
        </footer>
      </div>
    </div>
  );
};

export default OcrResult;
