import { useState, useRef } from 'react';
import { X, PenLine, Plus } from 'lucide-react';
import { useNotice } from '../context/NoticeContext';

// 카테고리 목록 (자유게시판을 제외한 나머지는 '레시피성' 글로 보고 예상 비용/칼로리를 받는다)
const CATEGORIES = ['비건식', '다이어트', '맛', '가성비', '자유게시판'];
const FREE_BOARD = '자유게시판';

// initialValue를 넘기면 그 값이 채워진 '수정' 모드로 열린다. 없으면 기존처럼 새 글 작성.
const WritePostModal = ({ onClose, onSave, initialValue = null }) => {
  const { notify } = useNotice();
  const isEdit = initialValue !== null;

  const [category, setCategory] = useState(initialValue?.category_name ?? CATEGORIES[0]);
  const [title, setTitle] = useState(initialValue?.title ?? '');
  const [content, setContent] = useState(initialValue?.content ?? '');

  // 재료 태그 (기술스택처럼 하나씩 추가/삭제)
  const [ingredients, setIngredients] = useState(initialValue?.ingredients ?? []);
  const [ingredientInput, setIngredientInput] = useState('');

  // 예상 비용/칼로리 (자유게시판이 아닐 때만 입력)
  const [recipePrice, setRecipePrice] = useState(initialValue?.recipe_price?.toString() ?? '');
  const [calories, setCalories] = useState(initialValue?.calories?.toString() ?? '');

  // 이미지 URL (원할 때만)
  const [imageUrl, setImageUrl] = useState(initialValue?.image_url ?? '');

  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const savePending = useRef(false);

  const isRecipe = category !== FREE_BOARD; // 레시피성 카테고리인지

  const addIngredient = () => {
    const value = ingredientInput.trim();
    if (!value) return;
    if (value.length > 20) { notify('재료 이름은 20자 이하로 입력해주세요.'); return; }
    if (ingredients.includes(value)) { setIngredientInput(''); return; } // 중복 무시
    if (ingredients.length >= 30) { notify('재료는 최대 30개까지 넣을 수 있어요.'); return; }
    setIngredients((prev) => [...prev, value]);
    setIngredientInput('');
  };

  const removeIngredient = (target) => {
    setIngredients((prev) => prev.filter((i) => i !== target));
  };

  // 재료 입력창에서 Enter(또는 콤마)로 태그 추가. 한글 조합 중 Enter는 무시.
  const handleIngredientKeyDown = (e) => {
    if (e.nativeEvent.isComposing || e.keyCode === 229) return;
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      addIngredient();
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (savePending.current) return;
    if (!title.trim() || !content.trim()) {
      notify('제목과 내용을 모두 입력해주세요.');
      return;
    }

    savePending.current = true;
    setIsSaving(true);
    setSaveError('');
    try {
      await onSave({
        category,
        title: title.trim(),
        content: content.trim(),
        ingredients: ingredients.length > 0 ? ingredients : null,
        // 자유게시판이면 비용/칼로리는 항상 null. 숫자 입력이 있으면 숫자로 변환.
        recipe_price: isRecipe && recipePrice !== '' ? Number(recipePrice) : null,
        calories: isRecipe && calories !== '' ? Number(calories) : null,
        image_url: imageUrl.trim() || null,
      });
      onClose(); // DB 저장에 성공한 뒤에만 창을 닫습니다.
    } catch (err) {
      setSaveError(err.message);
    } finally {
      savePending.current = false;
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex justify-center items-center p-4">
      <div className="bg-white w-full max-w-2xl rounded-3xl p-6 md:p-8 shadow-2xl animate-in zoom-in duration-200 max-h-[90vh] overflow-y-auto">

        <div className="flex justify-between items-center mb-6 border-b border-orange-100 pb-4">
          <h2 className="text-2xl font-black text-[#5D4037] flex items-center gap-2">
            <PenLine className="text-orange-500" /> {isEdit ? '글 수정하기' : '새 글 쓰기'}
          </h2>
          <button onClick={onClose} disabled={isSaving} className="p-2 hover:bg-gray-100 rounded-full transition-colors">
            <X size={24} className="text-gray-500" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          {/* 카테고리 + 제목 */}
          <div className="flex gap-4">
            <select
              value={category}
              disabled={isSaving}
              onChange={(e) => setCategory(e.target.value)}
              className="px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl font-bold text-gray-700 outline-none focus:border-orange-400"
            >
              {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>

            <input
              type="text"
              placeholder="제목을 입력하세요"
              value={title}
              disabled={isSaving}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={45}
              className="flex-1 px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl font-bold outline-none focus:border-orange-400 focus:bg-white transition-colors"
            />
          </div>

          {/* 재료 태그 입력 (기술스택처럼) */}
          <div>
            <label className="block text-sm font-bold text-gray-600 mb-2">재료</label>
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="재료를 입력하고 Enter (예: 김치)"
                value={ingredientInput}
                disabled={isSaving}
                onChange={(e) => setIngredientInput(e.target.value)}
                onKeyDown={handleIngredientKeyDown}
                maxLength={20}
                className="flex-1 px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl outline-none focus:border-orange-400 focus:bg-white transition-colors"
              />
              <button
                type="button"
                onClick={addIngredient}
                disabled={isSaving}
                className="px-4 py-3 rounded-xl font-bold text-orange-600 bg-orange-50 hover:bg-orange-100 transition-colors flex items-center gap-1"
              >
                <Plus size={18} /> 추가
              </button>
            </div>
            {ingredients.length > 0 && (
              <div className="flex flex-wrap gap-2 mt-3">
                {ingredients.map((item) => (
                  <span key={item} className="flex items-center gap-1 pl-3 pr-2 py-1.5 bg-orange-100 text-orange-700 rounded-full text-sm font-bold">
                    {item}
                    <button type="button" onClick={() => removeIngredient(item)} disabled={isSaving} aria-label={`${item} 삭제`} className="hover:bg-orange-200 rounded-full p-0.5">
                      <X size={14} />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* 예상 비용/칼로리 : 자유게시판이 아닐 때만 */}
          {isRecipe && (
            <div className="flex gap-4">
              <div className="flex-1">
                <label className="block text-sm font-bold text-gray-600 mb-2">예상 비용 (원)</label>
                <input
                  type="number" min="0"
                  placeholder="예: 5000"
                  value={recipePrice}
                  disabled={isSaving}
                  onChange={(e) => setRecipePrice(e.target.value)}
                  className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl outline-none focus:border-orange-400 focus:bg-white transition-colors"
                />
              </div>
              <div className="flex-1">
                <label className="block text-sm font-bold text-gray-600 mb-2">예상 칼로리 (kcal)</label>
                <input
                  type="number" min="0"
                  placeholder="예: 650"
                  value={calories}
                  disabled={isSaving}
                  onChange={(e) => setCalories(e.target.value)}
                  className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl outline-none focus:border-orange-400 focus:bg-white transition-colors"
                />
              </div>
            </div>
          )}

          {/* 이미지 URL (선택) */}
          <div>
            <label className="block text-sm font-bold text-gray-600 mb-2">이미지 주소 (선택)</label>
            <input
              type="url"
              placeholder="https://... 이미지 URL을 붙여넣으세요"
              value={imageUrl}
              disabled={isSaving}
              onChange={(e) => setImageUrl(e.target.value)}
              maxLength={255}
              className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl outline-none focus:border-orange-400 focus:bg-white transition-colors"
            />
            {imageUrl.trim() && (
              <img
                src={imageUrl.trim()}
                alt="미리보기"
                onError={(e) => { e.currentTarget.style.display = 'none'; }}
                onLoad={(e) => { e.currentTarget.style.display = 'block'; }}
                className="mt-3 w-full max-h-48 object-cover rounded-xl border border-gray-100"
              />
            )}
          </div>

          {/* 내용 */}
          {/* 💡 maxLength 20000: 백엔드는 본문을 65,535바이트로 제한한다.
              한글 1자가 UTF-8에서 3바이트라 2만 자여도 6만 바이트로 여유가 있다. */}
          <textarea
            placeholder="내용을 자유롭게 작성해주세요..."
            value={content}
            disabled={isSaving}
            onChange={(e) => setContent(e.target.value)}
            maxLength={20000}
            className="w-full h-48 p-4 bg-gray-50 border border-gray-200 rounded-xl outline-none focus:border-orange-400 focus:bg-white transition-colors resize-none"
          />

          {saveError && <p role="alert" className="text-sm text-red-500">{saveError}</p>}
          <div className="flex justify-end gap-3 mt-2">
            <button type="button" onClick={onClose} disabled={isSaving} className="px-6 py-3 rounded-xl font-bold text-gray-500 bg-gray-100 hover:bg-gray-200 transition-colors">
              취소
            </button>
            <button type="submit" disabled={isSaving} className="px-8 py-3 rounded-xl font-bold text-white bg-[#A1887F] hover:bg-[#8D6E63] shadow-md transition-colors">
              {isSaving ? '저장 중...' : isEdit ? '수정하기' : '등록하기'}
            </button>
          </div>
        </form>

      </div>
    </div>
  );
};

export default WritePostModal;
