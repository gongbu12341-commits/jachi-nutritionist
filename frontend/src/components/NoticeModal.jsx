import { Info } from 'lucide-react';

// 💡 앱 톤에 맞춘 공용 안내 모달.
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
    <div className="overlay z-[60]" role="dialog" aria-modal="true" aria-labelledby="notice-title">
      <div className="modal max-w-sm p-7">
        <div className="flex flex-col items-center text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-butter text-caramel">
            <Info size={22} />
          </span>
          <h2 id="notice-title" className="mt-4 text-lg font-bold">{title}</h2>
          <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-muted">{message}</p>
        </div>

        <div className="mt-7 flex gap-2.5">
          {isConfirm && (
            <button type="button" onClick={onCancel} className="btn btn-secondary flex-1 py-3">
              {cancelText}
            </button>
          )}
          <button type="button" autoFocus onClick={onClose} className="btn btn-primary flex-1 py-3">
            {buttonText}
          </button>
        </div>
      </div>
    </div>
  );
};

export default NoticeModal;
