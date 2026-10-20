import { useEffect, useRef, useState } from 'react';
import { ArrowUp, LogIn, MessageCircle, Trash2, X } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import Logo from './Logo';
import { clearChatHistory, getChatHistory, sendChatMessage } from '../api/api';
import { useNotice } from '../context/NoticeContext';

// 처음 대화할 때 눌러 볼 수 있는 예시 질문 (챗봇 역할 3가지: 레시피 추천 · 식단 상담 · 앱 안내)
const SUGGESTIONS = [
  '내 식재료함 재료로 뭐 해 먹을까?',
  '자취생 일주일 저녁 식단 짜 줘',
  '레벨은 어떻게 올려?',
];
const MAX_LENGTH = 1000;

// 모든 화면 오른쪽 아래의 챗봇 버튼과 채팅창. 대화 기록은 서버(DB)에 저장된다.
// App에서 key={user_id}로 그려, 다른 계정으로 바꾸면 대화 상태가 새로 시작된다.
const ChatWidget = ({ user }) => {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [retry, setRetry] = useState(0);
  const [input, setInput] = useState('');
  const [pending, setPending] = useState(null); // 답변을 기다리는 내 질문
  const [error, setError] = useState('');
  const isLoggedIn = Boolean(user);
  const listRef = useRef(null);
  const inputRef = useRef(null);
  const location = useLocation();
  const { confirm } = useNotice();

  // 로그인한 회원이 처음 채팅창을 열 때 대화 기록을 불러온다.
  useEffect(() => {
    if (!open || !isLoggedIn || loaded) return undefined;
    let cancelled = false;
    getChatHistory()
      .then((data) => {
        if (cancelled) return;
        setMessages(data.messages);
        setLoaded(true);
      })
      .catch((err) => {
        if (!cancelled) setLoadError(err.message);
      });
    return () => { cancelled = true; };
  }, [open, isLoggedIn, loaded, retry]);

  // 새 메시지가 생기면 맨 아래로 스크롤한다.
  useEffect(() => {
    if (!open) return;
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
  }, [open, messages, pending, error]);

  useEffect(() => {
    if (open && isLoggedIn) inputRef.current?.focus();
  }, [open, isLoggedIn]);

  // Esc로 채팅창을 닫는다.
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event) => { if (event.key === 'Escape') setOpen(false); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  const send = async (text) => {
    const question = text.trim();
    if (!question || pending) return;
    setError('');
    setPending(question);
    setInput('');
    try {
      const data = await sendChatMessage(question);
      setMessages((current) => [...current, ...data.messages]);
    } catch (err) {
      // 실패한 질문은 저장되지 않으므로 입력창에 돌려놓아 다시 보낼 수 있게 한다.
      setError(err.message);
      setInput(question);
    } finally {
      setPending(null);
      inputRef.current?.focus();
    }
  };

  const handleKeyDown = (event) => {
    // 한글 조합 중 Enter는 글자 확정용이라 보내지 않는다. Shift+Enter는 줄바꿈.
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      send(input);
    }
  };

  const handleClear = async () => {
    const ok = await confirm('대화 기록을 모두 지울까요? 지운 뒤에는 되돌릴 수 없습니다.');
    if (!ok) return;
    try {
      await clearChatHistory();
      setMessages([]);
      setError('');
    } catch (err) {
      setError(err.message);
    }
  };

  const isEmpty = loaded && messages.length === 0 && !pending;

  // 글쓰기·수정 화면에서는 아래쪽 '등록하기' 버튼을 가리므로 챗봇 버튼을 숨긴다.
  if (location.pathname === '/community/new' || location.pathname.endsWith('/edit')) return null;

  return (
    <>
      {open && (
        <section
          role="dialog"
          aria-label="쌀알 챗봇"
          className="fixed bottom-24 right-4 z-40 flex h-[min(600px,calc(100dvh-8rem))] w-[calc(100%-2rem)] max-w-sm animate-fade-up flex-col overflow-hidden rounded-3xl border border-line bg-paper shadow-lift sm:right-6"
        >
          <header className="flex items-center gap-3 border-b border-line px-4 py-3">
            <Logo className="h-9 w-9 shrink-0" />
            <div className="min-w-0 flex-1">
              <h2 className="text-sm font-bold text-ink">쌀알 챗봇</h2>
              <p className="text-xs text-muted">식단 상담 · 레시피 추천 · 앱 안내</p>
            </div>
            {user && messages.length > 0 && (
              <button type="button" onClick={handleClear} aria-label="대화 기록 지우기" title="대화 기록 지우기" className="icon-btn">
                <Trash2 size={16} />
              </button>
            )}
            <button type="button" onClick={() => setOpen(false)} aria-label="채팅창 닫기" className="icon-btn">
              <X size={18} />
            </button>
          </header>

          {!user ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-4 px-6 text-center">
              <Logo className="h-16 w-16" />
              <p className="text-sm text-body">
                로그인하면 내 식재료함에 맞춘 레시피 추천과<br />식단 상담을 받을 수 있어요.
              </p>
              <Link to="/login" state={{ from: location.pathname }} onClick={() => setOpen(false)} className="btn btn-primary">
                <LogIn size={16} /> 로그인하기
              </Link>
            </div>
          ) : (
            <>
              <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto px-4 py-4" aria-live="polite">
                {!loaded && !loadError && <p className="py-8 text-center text-sm text-muted">대화 기록을 불러오는 중…</p>}
                {loadError && (
                  <div className="py-8 text-center text-sm text-danger">
                    <p>{loadError}</p>
                    <button type="button" onClick={() => { setLoadError(''); setRetry((count) => count + 1); }} className="btn btn-secondary mt-3">다시 시도</button>
                  </div>
                )}

                {isEmpty && (
                  <div className="space-y-3">
                    <Bubble role="assistant">
                      {`안녕하세요, ${user.user_name}님! 자취영양사 쌀알이에요.\n식재료함 재료로 만들 요리, 식단 고민, 앱 사용법까지 편하게 물어보세요.`}
                    </Bubble>
                    <div className="flex flex-wrap gap-2 pl-1">
                      {SUGGESTIONS.map((text) => (
                        <button
                          key={text}
                          type="button"
                          onClick={() => send(text)}
                          className="rounded-full border border-line bg-paper px-3 py-1.5 text-xs font-medium text-body transition-colors hover:border-caramel hover:text-caramel"
                        >
                          {text}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {messages.map((message) => (
                  <Bubble key={message.message_id} role={message.role}>{message.content}</Bubble>
                ))}

                {pending && (
                  <>
                    <Bubble role="user">{pending}</Bubble>
                    <div className="flex items-center gap-1 pl-2" aria-label="답변을 작성하는 중">
                      {[0, 150, 300].map((delay) => (
                        <span key={delay} className="h-2 w-2 animate-bounce rounded-full bg-muted/60" style={{ animationDelay: `${delay}ms` }} />
                      ))}
                    </div>
                  </>
                )}

                {error && <p role="alert" className="rounded-2xl bg-danger/10 px-3 py-2 text-xs text-danger">{error}</p>}
              </div>

              <form
                onSubmit={(event) => { event.preventDefault(); send(input); }}
                className="flex items-end gap-2 border-t border-line p-3"
              >
                <textarea
                  ref={inputRef}
                  value={input}
                  onChange={(event) => setInput(event.target.value)}
                  onKeyDown={handleKeyDown}
                  rows={1}
                  maxLength={MAX_LENGTH}
                  placeholder="쌀알이에게 물어보세요"
                  aria-label="질문 입력"
                  disabled={!loaded}
                  className="input max-h-28 min-h-11 flex-1 resize-none py-2.5 text-sm"
                />
                <button
                  type="submit"
                  disabled={!input.trim() || Boolean(pending) || !loaded}
                  aria-label="보내기"
                  className="btn btn-accent h-11 w-11 shrink-0 p-0"
                >
                  <ArrowUp size={18} />
                </button>
              </form>
            </>
          )}
        </section>
      )}

      <button
        type="button"
        onClick={() => setOpen((current) => !current)}
        aria-label={open ? '챗봇 닫기' : '챗봇 열기'}
        aria-expanded={open}
        className="fixed bottom-4 right-4 z-40 flex h-12 w-12 items-center justify-center rounded-full bg-espresso text-white shadow-lift transition-transform hover:scale-105 sm:bottom-5 sm:right-6 sm:h-14 sm:w-14"
        style={{ marginBottom: 'env(safe-area-inset-bottom, 0px)' }}
      >
        {open ? <X size={22} /> : <MessageCircle size={24} />}
      </button>
    </>
  );
};

// 말풍선: 내 질문은 오른쪽 진한 바탕, 챗봇 답변은 왼쪽 베이지 바탕.
const Bubble = ({ role, children }) => (
  <div className={`flex ${role === 'user' ? 'justify-end' : 'justify-start'}`}>
    <p
      className={`max-w-[85%] whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${
        role === 'user' ? 'rounded-br-md bg-espresso text-white' : 'rounded-bl-md bg-cream text-ink'
      }`}
    >
      {children}
    </p>
  </div>
);

export default ChatWidget;
