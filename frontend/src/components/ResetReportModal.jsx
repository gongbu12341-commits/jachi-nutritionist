import { RotateCcw, Wallet } from 'lucide-react';

// 이번 달 리포트 초기화 범위를 고르는 창.
//   'expenses' → 이번 달 지출 기록만 지운다 (예산은 그대로)
//   'all'      → 지출 기록과 한 달 예산을 모두 지운다
// 식재료함의 재료는 어느 쪽이든 그대로 남는다.
const ResetReportModal = ({ month, onChoose, onCancel }) => (
  <div className="overlay z-[60]" role="dialog" aria-modal="true" aria-labelledby="reset-report-title" onClick={onCancel}>
    <div className="modal max-w-md p-7" onClick={(e) => e.stopPropagation()}>
      <h2 id="reset-report-title" className="text-center text-lg font-bold">{month}월 리포트 초기화</h2>
      <p className="mt-2 text-center text-sm text-muted">지운 기록은 되돌릴 수 없어요. 식재료함의 재료는 그대로 남아요.</p>

      <div className="mt-6 flex flex-col gap-2.5">
        <button type="button" autoFocus onClick={() => onChoose('expenses')} className="flex items-center gap-3 rounded-2xl border border-line bg-paper p-4 text-left transition-colors hover:border-danger hover:bg-danger/5">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-peach-soft text-danger"><RotateCcw size={18} /></span>
          <span>
            <span className="block font-semibold text-ink">지출 기록만 지우기</span>
            <span className="block text-xs text-muted">이번 달 식비를 0원부터 다시 시작해요. 예산은 그대로예요.</span>
          </span>
        </button>
        <button type="button" onClick={() => onChoose('all')} className="flex items-center gap-3 rounded-2xl border border-line bg-paper p-4 text-left transition-colors hover:border-danger hover:bg-danger/5">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-peach-soft text-danger"><Wallet size={18} /></span>
          <span>
            <span className="block font-semibold text-ink">지출 기록과 예산 모두 지우기</span>
            <span className="block text-xs text-muted">예산을 처음부터 다시 정해요.</span>
          </span>
        </button>
      </div>

      <button type="button" onClick={onCancel} className="btn btn-ghost mt-4 w-full">취소</button>
    </div>
  </div>
);

export default ResetReportModal;
