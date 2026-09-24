import { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { login } from '../api/api';
import { useNotice } from '../context/NoticeContext';
import AuthLayout, { PasswordInput, TextField } from '../components/AuthLayout';

// 💡 "이메일 저장" 체크박스용 localStorage 키
//    비밀번호는 저장하지 않고 이메일 값만 기억합니다.
const SAVED_EMAIL_KEY = 'jachi_saved_email';

const Login = ({ onLogin }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const { notify } = useNotice();
  // 이메일과 비밀번호로 로그인한다.
  const [email, setEmail] = useState(() => localStorage.getItem(SAVED_EMAIL_KEY) || '');
  const [password, setPassword] = useState('');
  const [saveEmail, setSaveEmail] = useState(() => !!localStorage.getItem(SAVED_EMAIL_KEY));
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (email.trim() === '' || password.trim() === '') {
      notify('이메일과 비밀번호를 모두 입력해주세요.');
      return;
    }

    setIsLoading(true);
    try {
      // POST /auth/login → { user_id, user_name, user_email }
      const user = await login({ user_email: email, user_password: password });
      onLogin(user);

      // 💡 체크박스 상태에 따라 이메일만 기억 (비밀번호는 저장 안 함)
      if (saveEmail) {
        localStorage.setItem(SAVED_EMAIL_KEY, email);
      } else {
        localStorage.removeItem(SAVED_EMAIL_KEY);
      }

      // 💡 가드에 막혀서 온 경우 원래 보던 페이지로, 아니면 홈으로 이동
      navigate(location.state?.from || '/', { replace: true });
    } catch (err) {
      notify(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AuthLayout
      title="다시 만나서 반가워요"
      subtitle="로그인하고 오늘의 식재료를 확인해 보세요."
      footer={<>아직 계정이 없으신가요? <Link to="/signup" className="font-semibold text-forest hover:underline">회원가입</Link></>}
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <TextField id="login-email" label="이메일" type="email" autoComplete="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} />
        <PasswordInput id="login-password" label="비밀번호" autoComplete="current-password" placeholder="비밀번호" value={password} onChange={(e) => setPassword(e.target.value)} />
        <div className="flex items-center justify-between">
          <label className="flex cursor-pointer select-none items-center gap-2">
            <input
              type="checkbox"
              checked={saveEmail}
              onChange={(e) => setSaveEmail(e.target.checked)}
              className="h-4 w-4 accent-[#2E5A3E]"
            />
            <span className="text-sm text-muted">이메일 저장</span>
          </label>
          <Link to="/find-password" className="text-sm text-muted hover:text-ink">비밀번호 찾기</Link>
        </div>
        <button type="submit" disabled={isLoading} className="btn btn-lg btn-primary mt-2 w-full rounded-2xl">
          {isLoading ? (<><Loader2 size={18} className="animate-spin" /> 로그인 중...</>) : '로그인'}
        </button>
      </form>
    </AuthLayout>
  );
};

export default Login;
