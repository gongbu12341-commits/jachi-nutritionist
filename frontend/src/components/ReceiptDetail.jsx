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
      className="m-auto w-[calc(100%-2rem)] max-w-2xl max-h-[85vh] rounded-[28px] p-0 text-[#5D4037] shadow-2xl backdrop:bg-black/50">
      <div className="flex flex-col max-h-[85vh]">
        <header className="p-5 border-b border-orange-100 flex items-start justify-between gap-3 shrink-0">
          <div>
            <h2 id="receipt-title" className="text-xl font-black flex items-center gap-2">
              <ReceiptText className="text-orange-500 shrink-0" /> {receipt.store_name || '마트'} 영수증
            </h2>
            <p className="text-xs text-gray-500 mt-2">{String(receipt.created_at).replace('T', ' ')} 분석</p>
          </div>
          <button autoFocus type="button" disabled={deleting} onClick={onClose} aria-label="상세 창 닫기" className="p-2 rounded-lg hover:bg-orange-50"><X size={22} /></button>
        </header>
        <div className="overflow-y-auto overscroll-contain p-5">
          {error ? (
            <div role="alert" className="text-center py-8">
              <p>{error}</p>
              <button type="button" onClick={() => { setError(''); setRetry((v) => v + 1); }} className="mt-4 text-orange-600 font-bold">다시 시도</button>
            </div>
          ) : !data ? (
            <div role="status" className="flex justify-center gap-2 py-12"><Loader2 className="animate-spin" /> 불러오는 중…</div>
          ) : (
            <>
              {data.source === 'inventory' && (
                <p className="text-sm bg-orange-50 p-3 rounded-xl mb-4">
                  이전 분석은 원본 결과가 남아 있지 않아 현재 식재료함에 남은 항목을 표시합니다. 수정·삭제된 항목 때문에 당시 결과와 다를 수 있어요.
                </p>
              )}
              <p className="text-sm mb-4">분석 당시 {data.item_count}개 인식 · 품목 합계 <strong>{amount(data.total_price)}</strong></p>
              {data.items.length === 0 ? (
                <p className="text-center text-gray-500 py-8">{data.source === 'snapshot' ? '인식된 상품이 없습니다.' : '현재 조회할 수 있는 상품이 없습니다.'}</p>
              ) : (
                <div className="space-y-3">
                  {data.items.map((item, index) => (
                    <article key={index} className="border border-orange-100 rounded-2xl p-4 bg-orange-50/40">
                      <h3 className="font-bold break-words">{item.original_name || item.custom_name || item.food_name || '이름 없음'}</h3>
                      <dl className="grid grid-cols-3 gap-2 mt-3 text-sm">
                        <div><dt className="text-gray-500 text-xs">수량</dt><dd>{amount(item.quantity, item.unit || '개')}</dd></div>
                        <div><dt className="text-gray-500 text-xs">단가</dt><dd>{amount(item.price)}</dd></div>
                        <div><dt className="text-gray-500 text-xs">금액</dt><dd className="font-bold text-orange-600">{amount(item.total_price)}</dd></div>
                      </dl>
                      {data.source === 'snapshot' && (
                        <p className="text-xs text-gray-500 mt-3">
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
        <footer className="border-t border-orange-100 p-5 shrink-0">
          {deleteError && <p role="alert" className="text-sm text-red-600 mb-3">{deleteError}</p>}
          {confirming ? (
            <div>
              <p className="font-bold text-sm">이 분석 내역을 삭제할까요?</p>
              <p className="text-xs text-gray-500 mt-1 mb-3">분석 결과는 복구할 수 없습니다. 식재료함에 저장된 식재료는 유지됩니다.</p>
              <div className="flex gap-2 justify-end">
                <button type="button" disabled={deleting} onClick={() => { setConfirming(false); setDeleteError(''); }} className="px-4 py-2 rounded-xl bg-gray-100 disabled:opacity-50">취소</button>
                <button type="button" disabled={deleting} onClick={handleDelete} className="px-4 py-2 rounded-xl bg-red-500 text-white font-bold flex items-center gap-2 disabled:opacity-50">
                  {deleting && <Loader2 size={16} className="animate-spin" />}
                  {deleting ? '삭제 중…' : '삭제 확인'}
                </button>
              </div>
            </div>
          ) : (
            <button type="button" onClick={() => setConfirming(true)} className="flex items-center gap-2 text-red-600 font-bold text-sm px-3 py-2 rounded-xl hover:bg-red-50">
              <Trash2 size={17} /> 분석 내역 삭제
            </button>
          )}
        </footer>
      </div>
    </dialog>
  );
}
