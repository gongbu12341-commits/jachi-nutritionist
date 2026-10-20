import { ReceiptText, Utensils } from 'lucide-react';

// 식재료 삭제 이유를 고르는 창.
//   다 먹었어요   → 재료만 지우고 이번 달 식비 지출은 남긴다.
//   잘못 등록했어요 → 식비 지출 기록도 함께 지운다.
// onChoose('eaten' | 'mistake'), onCancel()
const DeleteReasonModal = ({ label, onChoose, onCancel }) => (
  <div className="overlay z-[60]" role="dialog" aria-modal="true" aria-labelledby="delete-reason-title" onClick={onCancel}>
    <div className="modal max-w-md p-7" onClick={(e) => e.stopPropagation()}>
      <h2 id="delete-reason-title" className="text-center text-lg font-bold">{label} 삭제</h2>
      <p className="mt-2 text-center text-sm text-muted">왜 지우시나요? 식비 기록을 어떻게 할지 정해요.</p>

      <div className="mt-6 flex flex-col gap-2.5">
        <button type="button" autoFocus onClick={() => onChoose('eaten')} className="flex items-center gap-3 rounded-2xl border border-line bg-paper p-4 text-left transition-colors hover:border-caramel hover:bg-cream">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-butter text-caramel"><Utensils size={18} /></span>
          <span>
            <span className="block font-semibold text-ink">다 먹었어요</span>
            <span className="block text-xs text-muted">재료만 지우고, 이번 달 식비에는 그대로 남겨요.</span>
          </span>
        </button>
        <button type="button" onClick={() => onChoose('mistake')} className="flex items-center gap-3 rounded-2xl border border-line bg-paper p-4 text-left transition-colors hover:border-danger hover:bg-danger/5">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-peach-soft text-danger"><ReceiptText size={18} /></span>
          <span>
            <span className="block font-semibold text-ink">잘못 등록했어요</span>
            <span className="block text-xs text-muted">식비 기록에서도 빼요. 되돌릴 수 없어요.</span>
          </span>
        </button>
      </div>

      <button type="button" onClick={onCancel} className="btn btn-ghost mt-4 w-full">취소</button>
    </div>
  </div>
);

export default DeleteReasonModal;
