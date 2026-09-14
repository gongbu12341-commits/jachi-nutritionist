import { AlertCircle } from 'lucide-react';

// 💡 앱 톤(둥근 모서리 / 브라운 #5D4037 / 크림 #FFF9E7)에 맞춘 공용 안내 모달.
//    브라우저 기본 alert() / confirm() 대신 사용한다.
//    props:
//      title(제목), message(본문), onClose(확인 클릭), buttonText(확인 버튼 문구)
//      onCancel(있으면 '취소' 버튼도 표시 → confirm 용), cancelText(취소 버튼 문구)
const NoticeModal = ({
  title,
  message,
  onClose,
  buttonText = '확인',
  onCancel,
  cancelText = '취소',
}) => {
  const isConfirm = typeof onCancel === 'function';

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex justify-center items-center p-4">
      <div className="bg-white w-full max-w-sm rounded-3xl p-8 shadow-2xl animate-in zoom-in duration-200">

        <div className="flex flex-col items-center text-center mb-6">
          <div className="w-14 h-14 bg-[#FDF2F0] rounded-full flex items-center justify-center mb-3 border border-orange-200">
            <AlertCircle size={30} className="text-orange-400" />
          </div>
          <h2 className="text-xl font-black text-[#5D4037]">{title}</h2>
          <p className="text-gray-500 text-sm mt-2 leading-relaxed whitespace-pre-line">{message}</p>
        </div>

        {isConfirm ? (
          <div className="flex gap-3">
            <button
              onClick={onCancel}
              className="flex-1 py-3 rounded-xl font-bold text-[#5D4037] bg-gray-100 hover:bg-gray-200 transition-colors"
            >
              {cancelText}
            </button>
            <button
              onClick={onClose}
              className="flex-1 py-3 rounded-xl font-bold text-white bg-[#A1887F] hover:bg-[#8D6E63] transition-colors shadow-md"
            >
              {buttonText}
            </button>
          </div>
        ) : (
          <button
            onClick={onClose}
            className="w-full py-3 rounded-xl font-bold text-white bg-[#A1887F] hover:bg-[#8D6E63] transition-colors shadow-md"
          >
            {buttonText}
          </button>
        )}

      </div>
    </div>
  );
};

export default NoticeModal;
