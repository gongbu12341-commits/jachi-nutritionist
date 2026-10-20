import { useState } from 'react';
import { Loader2, ReceiptText, Upload } from 'lucide-react';
import OcrResult from './OcrResult';
import NoticeModal from './NoticeModal';
import { analyzeReceipt } from '../api/api';
import { useAuthGuard } from '../hooks/useAuthGuard';

// children: 제목과 업로드 칸 사이에 넣을 내용 (홈에서는 영수증 분석 내역)
const UploadCard = ({ onSaveIngredients, onAnalyzed, children }) => {
  const [isUploading, setIsUploading] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [ocrResult, setOcrResult] = useState(null); // ocr_id와 상품 목록을 함께 보관
  const [notice, setNotice] = useState(null);      // 💡 안내 모달 { title, message } (없으면 null)
  const requireLogin = useAuthGuard();

  // 💡 파일 선택창이 뜨기 전에 로그인 여부를 먼저 확인합니다.
  //    (label 클릭 → input 열림 흐름을 preventDefault로 차단)
  const handleLabelClick = (e) => {
    if (!requireLogin()) {
      e.preventDefault(); // 📷 OCR은 로그인 필수 (OCR_record에 user_id 필요)
    }
  };

  // 파일을 서버로 보내 영수증 분석 (POST /api/ocr/analyze)
  //    응답: { ocr_id, items: [...] } - OCR_record 생성 후 Inventory 후보 목록 반환
  const analyzeFile = async (file) => {
    setIsUploading(true);
    try {
      const result = await analyzeReceipt(file);
      onAnalyzed?.();
      // 💡 인식된 상품이 0건이면(영수증이 아니거나 글씨를 못 읽은 경우)
      //    빈 모달을 띄우지 않고 안내 모달을 띄운다.
      if (!result.items || result.items.length === 0) {
        setNotice({
          title: '인식된 상품이 없어요',
          message: '영수증 사진이 맞는지, 글씨가 선명하게\n나오도록 다시 찍어서 올려주세요.',
        });
      } else {
        setOcrResult(result);
      }
    } catch (err) {
      setNotice({
        title: '영수증 분석에 실패했어요',
        message: '잠시 후 다시 시도해주세요.\n문제가 계속되면 사진을 바꿔서 올려보세요.',
      });
      console.error(err);
    } finally {
      setIsUploading(false);
    }
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file) analyzeFile(file);
    e.target.value = '';
  };

  // 영수증 이미지를 카드 위로 끌어다 놓아도 분석한다.
  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    if (isUploading || !requireLogin()) return;
    const file = e.dataTransfer.files?.[0];
    if (file?.type.startsWith('image/')) analyzeFile(file);
  };

  return (
    <>
      <div
        onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        className={`card relative flex h-full flex-col justify-between gap-6 overflow-hidden p-6 transition-colors md:p-7 ${isDragging ? 'border-caramel bg-butter/50' : ''}`}
      >
        <div className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-honey/40" aria-hidden="true" />
        <div className="relative">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-espresso text-honey">
            <ReceiptText size={22} />
          </span>
          <h2 className="mt-5 text-xl font-bold md:text-2xl">영수증으로 식재료 등록</h2>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            마트 영수증 사진을 올리면 품목·가격·영양 정보를 읽어{' '}<br className="hidden sm:block" />
            식재료함에 정리해 드려요.
          </p>
        </div>

        {children && <div className="relative min-h-0 flex-1">{children}</div>}

        <div className="relative flex flex-col gap-3 rounded-2xl border border-dashed border-line bg-cream/60 p-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-muted">JPG·PNG 이미지를 끌어다 놓거나 선택하세요</p>
          <label
            htmlFor="file-upload"
            onClick={handleLabelClick}
            className={`btn btn-accent ${isUploading ? 'pointer-events-none opacity-60' : ''}`}
          >
            {isUploading ? (
              <><Loader2 size={17} className="animate-spin" /> 분석 중...</>
            ) : (
              <><Upload size={17} /> 영수증 선택</>
            )}
          </label>
          <input id="file-upload" type="file" className="hidden" onChange={handleFileChange} accept="image/*" disabled={isUploading} />
        </div>
      </div>

      {/* 💡 분석 결과가 있을 때만 모달 표시, items를 props로 전달 */}
      {ocrResult && (
        <OcrResult
          items={ocrResult.items}
          onClose={() => setOcrResult(null)}
          onSave={(items) => onSaveIngredients(items, ocrResult.ocr_id)}
        />
      )}

      {/* 💡 인식 0건 / 분석 실패 시 앱 톤에 맞춘 안내 모달 */}
      {notice && (
        <NoticeModal
          title={notice.title}
          message={notice.message}
          onClose={() => setNotice(null)}
        />
      )}
    </>
  );
};

export default UploadCard;
