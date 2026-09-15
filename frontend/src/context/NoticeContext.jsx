import { createContext, useContext, useState, useCallback } from 'react';
import NoticeModal from '../components/NoticeModal';

// =========================================================
// 💡 전역 알림 시스템
//   - 브라우저 기본 alert() / window.confirm() 을 앱 톤에 맞는 NoticeModal로 대체.
//   - 앱 어디서든 useNotice() 훅으로 호출한다.
//
//   사용법:
//     const { notify, confirm } = useNotice();
//
//     // 단순 알림 (문자열만 넘겨도 됨)
//     notify('이미 가입된 이메일입니다.');
//     notify({ title: '회원가입 완료', message: '...', onClose: () => navigate('/login') });
//
//     // 확인창 (예/아니오) - Promise<boolean>을 반환
//     const ok = await confirm('댓글을 삭제할까요?');
//     if (!ok) return;
// =========================================================

const NoticeContext = createContext(null);

export function NoticeProvider({ children }) {
  // modal = null 이면 아무것도 안 뜬 상태.
  // mode: 'alert'(버튼 1개) | 'confirm'(취소/확인 2개)
  const [modal, setModal] = useState(null);

  // 단순 알림
  const notify = useCallback((arg) => {
    const opts = typeof arg === 'string' ? { message: arg } : (arg || {});
    setModal({
      mode: 'alert',
      title: opts.title || '알림',
      message: opts.message || '',
      confirmText: opts.buttonText || '확인',
      onClose: opts.onClose || null,
    });
  }, []);

  // 확인창: 사용자가 '확인'을 누르면 true, '취소'/바깥클릭이면 false로 resolve
  const confirm = useCallback((arg) => {
    const opts = typeof arg === 'string' ? { message: arg } : (arg || {});
    return new Promise((resolve) => {
      setModal({
        mode: 'confirm',
        title: opts.title || '확인',
        message: opts.message || '',
        confirmText: opts.confirmText || '확인',
        cancelText: opts.cancelText || '취소',
        resolve,
      });
    });
  }, []);

  const handleConfirmClose = () => {
    const cb = modal?.onClose;
    const resolve = modal?.resolve;
    setModal(null);
    if (resolve) resolve(true);   // confirm 모드: 확인 → true
    if (cb) cb();                 // alert 모드: onClose 콜백 실행
  };

  const handleCancel = () => {
    const resolve = modal?.resolve;
    setModal(null);
    if (resolve) resolve(false);  // confirm 모드: 취소 → false
  };

  return (
    <NoticeContext.Provider value={{ notify, confirm }}>
      {children}
      {modal && (
        <NoticeModal
          title={modal.title}
          message={modal.message}
          buttonText={modal.confirmText}
          onClose={handleConfirmClose}
          // confirm 모드일 때만 취소 버튼을 넘겨서 2버튼으로 렌더링
          {...(modal.mode === 'confirm'
            ? { onCancel: handleCancel, cancelText: modal.cancelText }
            : {})}
        />
      )}
    </NoticeContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useNotice() {
  const ctx = useContext(NoticeContext);
  if (!ctx) {
    throw new Error('useNotice()는 <NoticeProvider> 안에서만 사용할 수 있습니다.');
  }
  return ctx;
}
