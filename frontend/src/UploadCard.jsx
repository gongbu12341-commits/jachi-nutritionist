import React, { useState } from 'react';
import { FileUp, Loader2, Camera } from 'lucide-react';
import OcrResult from './OcrResult';
import { analyzeReceipt } from './api';
import { useAuthGuard } from './useAuthGuard';

const UploadCard = ({ onSaveIngredients }) => {
  const [isUploading, setIsUploading] = useState(false);
  const [ocrItems, setOcrItems] = useState(null); // 💡 분석 결과를 상태로 보관
  const requireLogin = useAuthGuard();

  // 💡 파일 선택창이 뜨기 전에 로그인 여부를 먼저 확인합니다.
  //    (label 클릭 → input 열림 흐름을 preventDefault로 차단)
  const handleLabelClick = (e) => {
    if (!requireLogin()) {
      e.preventDefault(); // 📷 OCR은 로그인 필수 (OCR_record에 user_id 필요)
    }
  };

  // 💡 스키마 변경: 파일을 서버로 보내 OCR 분석 (POST /ocr/analyze)
  //    응답: { ocr_id, items: [...] } - OCR_record 생성 후 Inventory 후보 목록 반환
  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (file) {
      setIsUploading(true);
      try {
        const result = await analyzeReceipt(file);
        setOcrItems(result.items);
      } catch (err) {
        alert('영수증 분석에 실패했습니다. 다시 시도해주세요.');
        console.error(err);
      } finally {
        setIsUploading(false);
      }
    }
    e.target.value = '';
  };

  return (
    <>
      <div className="bg-white p-5 md:p-6 rounded-[30px] shadow-sm border border-orange-100 flex flex-col sm:flex-row items-center justify-between gap-4">

        <div className="flex items-center gap-4 text-center sm:text-left">
          <div className="w-14 h-14 bg-[#FDF2F0] rounded-full flex items-center justify-center shrink-0 border border-orange-200">
            <Camera className="text-orange-400" size={26} />
          </div>
          <div>
            <h2 className="text-xl font-extrabold text-[#5D4037]">영수증 분석 (OCR)</h2>
            <p className="text-xs md:text-sm text-gray-500 font-bold mt-1">사진을 올려 식재료와 영양소를 추출하세요</p>
          </div>
        </div>

        <div className="w-full sm:w-auto flex shrink-0">
          <label
            htmlFor="file-upload"
            onClick={handleLabelClick}
            className={`w-full sm:w-auto px-6 py-3.5 rounded-2xl font-bold cursor-pointer transition-all shadow-md flex items-center justify-center gap-2
              ${isUploading
                ? 'bg-gray-300 text-gray-500 pointer-events-none'
                : 'bg-[#A1887F] text-white hover:bg-[#8D6E63]'
              }`}
          >
            {isUploading ? (
              <><Loader2 size={20} className="animate-spin" /> 분석 중...</>
            ) : (
              <><FileUp size={20} /> 영수증 선택</>
            )}
          </label>
          <input id="file-upload" type="file" className="hidden" onChange={handleFileChange} accept="image/*" disabled={isUploading}/>
        </div>
      </div>

      {/* 💡 분석 결과가 있을 때만 모달 표시, items를 props로 전달 */}
      {ocrItems && (
        <OcrResult
          items={ocrItems}
          onClose={() => setOcrItems(null)}
          onSave={onSaveIngredients}
        />
      )}
    </>
  );
};

export default UploadCard;
