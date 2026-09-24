import { useEffect, useRef, useState } from 'react';
import { Loader2, ReceiptText, Trash2, X } from 'lucide-react';
import { deleteOcrHistory, getOcrDetail } from '../api/api';

const amount = (value, unit = '원') => value == null ? '정보 없음' : `${Number(value).toLocaleString('ko-KR')}${unit}`;

export default function ReceiptDetail({ receipt, onClose, onDeleted }) {
  const dialog = useRef(null);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const deleteLock = useRef(false);

  const handleDelete = async () => {
    if (deleteLock.current) return;
    deleteLock.current = true;
    setDeleting(true);
    setDeleteError('');
    try {
      await deleteOcrHistory(receipt.ocr_id);
      onDeleted(receipt.ocr_id);
    } catch (reason) {
      setDeleteError(reason.message);
    } finally {
      deleteLock.current = false;
      setDeleting(false);
    }
  };

  useEffect(() => {
    const element = dialog.current;
    element.showModal();
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      element.close();
      document.body.style.overflow = previous;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    getOcrDetail(receipt.ocr_id).then(
      (result) => { if (!cancelled) setData(result); },
      (reason) => { if (!cancelled) setError(reason.message); },
    );
    return () => { cancelled = true; };
  }, [receipt.ocr_id, retry]);

  return (
    <dialog ref={dialog} onCancel={(event) => { if (deleting) event.preventDefault(); else onClose(); }} aria-labelledby="receipt-title"
      className="m-auto w-[calc(100%-2rem)] max-w-2xl max-h-[85vh] rounded-[28px] border border-line bg-paper p-0 text-body shadow-lift">
      <div className="flex max-h-[85vh] flex-col">
        <header className="flex shrink-0 items-start justify-between gap-3 border-b border-line p-6">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-peach-soft text-terra"><ReceiptText size={20} /></span>
            <div>
              <h2 id="receipt-title" className="text-lg font-bold">{receipt.store_name || '마트'} 영수증</h2>
              <p className="mt-0.5 text-xs text-muted">{String(receipt.created_at).replace('T', ' ')} 분석</p>
            </div>
          </div>
          <button autoFocus type="button" disabled={deleting} onClick={onClose} aria-label="상세 창 닫기" className="icon-btn"><X size={20} /></button>
        </header>
        <div className="overflow-y-auto overscroll-contain p-6">
          {error ? (
            <div role="alert" className="py-8 text-center">
              <p className="text-muted">{error}</p>
              <button type="button" onClick={() => { setError(''); setRetry((v) => v + 1); }} className="btn btn-secondary mt-4">다시 시도</button>
            </div>
          ) : !data ? (
            <div role="status" className="flex justify-center gap-2 py-12 text-muted"><Loader2 className="animate-spin" /> 불러오는 중…</div>
          ) : (
            <>
              {data.source === 'inventory' && (
                <p className="mb-4 rounded-2xl bg-peach-soft p-4 text-sm leading-relaxed text-terra">
                  이전 분석은 원본 결과가 남아 있지 않아 현재 식재료함에 남은 항목을 표시합니다. 수정·삭제된 항목 때문에 당시 결과와 다를 수 있어요.
                </p>
              )}
              <p className="mb-4 text-sm text-muted">분석 당시 {data.item_count}개 인식 · 품목 합계 <strong className="text-ink">{amount(data.total_price)}</strong></p>
              {data.items.length === 0 ? (
                <p className="py-8 text-center text-muted">{data.source === 'snapshot' ? '인식된 상품이 없습니다.' : '현재 조회할 수 있는 상품이 없습니다.'}</p>
              ) : (
                <div className="space-y-2.5">
                  {data.items.map((item, index) => (
                    <article key={index} className="rounded-2xl border border-line p-4">
                      <h3 className="break-words font-semibold">{item.original_name || item.custom_name || item.food_name || '이름 없음'}</h3>
                      <dl className="mt-3 grid grid-cols-3 gap-2 text-sm">
                        <div><dt className="text-xs text-muted">수량</dt><dd className="text-ink">{amount(item.quantity, item.unit || '개')}</dd></div>
                        <div><dt className="text-xs text-muted">단가</dt><dd className="text-ink">{amount(item.price)}</dd></div>
                        <div><dt className="text-xs text-muted">금액</dt><dd className="font-semibold text-ink">{amount(item.total_price)}</dd></div>
                      </dl>
                      {data.source === 'snapshot' && (
                        <p className="mt-3 text-xs text-muted">
                          영양 매칭: {item.food_name || '미등록'} · 칼로리 {amount(item.calories, ' kcal')}
                        </p>
                      )}
                    </article>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
        <footer className="shrink-0 border-t border-line p-5">
          {deleteError && <p role="alert" className="mb-3 text-sm text-danger">{deleteError}</p>}
          {confirming ? (
            <div>
              <p className="text-sm font-semibold text-ink">이 분석 내역을 삭제할까요?</p>
              <p className="mb-3 mt-1 text-xs text-muted">분석 결과는 복구할 수 없습니다. 식재료함에 저장된 식재료는 유지됩니다.</p>
              <div className="flex justify-end gap-2">
                <button type="button" disabled={deleting} onClick={() => { setConfirming(false); setDeleteError(''); }} className="btn btn-secondary">취소</button>
                <button type="button" disabled={deleting} onClick={handleDelete} className="btn btn-danger">
                  {deleting && <Loader2 size={16} className="animate-spin" />}
                  {deleting ? '삭제 중…' : '삭제 확인'}
                </button>
              </div>
            </div>
          ) : (
            <button type="button" onClick={() => setConfirming(true)} className="btn btn-ghost px-3 text-danger hover:bg-danger/5 hover:text-danger">
              <Trash2 size={16} /> 분석 내역 삭제
            </button>
          )}
        </footer>
      </div>
    </dialog>
  );
}
