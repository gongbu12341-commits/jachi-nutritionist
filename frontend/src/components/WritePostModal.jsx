import { useState, useRef } from 'react';
import { X, PenLine } from 'lucide-react';

const WritePostModal = ({ onClose, onSave }) => {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('레시피'); // 기본값
  const [content, setContent] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const savePending = useRef(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (savePending.current) return;
    if (!title.trim() || !content.trim()) {
      alert('제목과 내용을 모두 입력해주세요!');
      return;
    }

    // 💡 스키마 변경: 게시글 생성은 이제 서버(POST /posts)가 담당하므로
    //    여기서는 입력값만 부모에게 넘깁니다.
    //    post_id는 AUTO_INCREMENT, author는 로그인 세션(user_id),
    //    created_at은 DEFAULT CURRENT_TIMESTAMP로 DB가 자동 처리합니다.
    savePending.current = true;
    setIsSaving(true);
    setSaveError('');
    try {
      await onSave({ category, title: title.trim(), content: content.trim() });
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
      <div className="bg-white w-full max-w-2xl rounded-3xl p-6 md:p-8 shadow-2xl animate-in zoom-in duration-200">

        <div className="flex justify-between items-center mb-6 border-b border-orange-100 pb-4">
          <h2 className="text-2xl font-black text-[#5D4037] flex items-center gap-2">
            <PenLine className="text-orange-500" /> 새 글 쓰기
          </h2>
          <button onClick={onClose} disabled={isSaving} className="p-2 hover:bg-gray-100 rounded-full transition-colors">
            <X size={24} className="text-gray-500" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="flex gap-4">
            <select
              value={category}
              disabled={isSaving}
              onChange={(e) => setCategory(e.target.value)}
              className="px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl font-bold text-gray-700 outline-none focus:border-orange-400"
            >
              <option value="레시피">레시피</option>
              <option value="꿀팁">꿀팁</option>
              <option value="자유">자유</option>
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
            {/* 💡 maxLength 45: Post.title VARCHAR(45) 제약과 맞춤 */}
          </div>

          <textarea
            placeholder="내용을 자유롭게 작성해주세요..."
            value={content}
            disabled={isSaving}
            onChange={(e) => setContent(e.target.value)}
            className="w-full h-64 p-4 bg-gray-50 border border-gray-200 rounded-xl outline-none focus:border-orange-400 focus:bg-white transition-colors resize-none mt-2"
          />

          {saveError && <p role="alert" className="text-sm text-red-500">{saveError}</p>}
          <div className="flex justify-end gap-3 mt-4">
            <button type="button" onClick={onClose} disabled={isSaving} className="px-6 py-3 rounded-xl font-bold text-gray-500 bg-gray-100 hover:bg-gray-200 transition-colors">
              취소
            </button>
            <button type="submit" disabled={isSaving} className="px-8 py-3 rounded-xl font-bold text-white bg-[#A1887F] hover:bg-[#8D6E63] shadow-md transition-colors">
              {isSaving ? '저장 중...' : '등록하기'}
            </button>
          </div>
        </form>

      </div>
    </div>
  );
};

export default WritePostModal;
