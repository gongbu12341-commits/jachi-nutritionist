import { useEffect } from 'react';
import { X } from 'lucide-react';
import LevelAvatar from './LevelAvatar';

// 출석·레벨업을 알려 주는 작은 알림. 몇 초 뒤 저절로 사라지고 화면 조작을 막지 않는다.
const LevelToast = ({ toast, onClose }) => {
  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(onClose, toast.leveledUp ? 6000 : 4000);
    return () => clearTimeout(timer);
  }, [toast, onClose]);

  if (!toast) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-5 left-1/2 z-50 flex w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 animate-fade-up items-center gap-3 rounded-2xl border border-line bg-paper p-3 pr-2 shadow-lift"
      style={{ marginBottom: 'env(safe-area-inset-bottom, 0px)' }}
    >
      <LevelAvatar level={toast.level} className="h-12 w-12 shrink-0" />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-bold text-ink">{toast.title}</p>
        <p className="mt-0.5 text-xs text-muted">{toast.message}</p>
      </div>
      <button type="button" onClick={onClose} aria-label="알림 닫기" className="icon-btn h-8 w-8 shrink-0">
        <X size={16} />
      </button>
    </div>
  );
};

export default LevelToast;
