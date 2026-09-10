import { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Utensils, Loader2, Eye, EyeOff } from 'lucide-react';
import { login } from '../api/api';

// 💡 "이메일 저장" 체크박스용 localStorage 키
//    비밀번호는 저장하지 않고 이메일 값만 기억합니다.
const SAVED_EMAIL_KEY = 'jachi_saved_email';

const Login = ({ onLogin }) => {
  const navigate = useNavigate();
  const location = useLocation();
  // 💡 스키마 변경: 로그인 키가 '아이디' → 'user_email' (UNIQUE)로 바뀌었습니다.
  const [email, setEmail] = useState(() => localStorage.getItem(SAVED_EMAIL_KEY) || '');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [saveEmail, setSaveEmail] = useState(() => !!localStorage.getItem(SAVED_EMAIL_KEY));
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (email.trim() === '' || password.trim() === '') {
      alert('이메일과 비밀번호를 모두 입력해주세요!');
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
      alert(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FFF9E7] flex flex-col justify-center items-center p-4">
      <div className="bg-white p-8 md:p-12 rounded-[40px] shadow-sm border border-orange-100 w-full max-w-md flex flex-col items-center animate-in fade-in zoom-in duration-500">

        <div className="w-16 h-16 bg-orange-100 rounded-full flex items-center justify-center mb-4">
          <Utensils className="text-orange-500" size={32} />
        </div>
        <h1 className="text-3xl font-black text-[#5D4037] mb-2 font-sans">자취영양사</h1>
        <p className="text-gray-500 mb-8 font-bold">건강하고 슬기로운 자취 생활</p>

        <form onSubmit={handleSubmit} className="w-full flex flex-col gap-4">
          <input
            type="email"
            placeholder="이메일"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full px-5 py-4 rounded-2xl bg-gray-50 border border-gray-200 focus:outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-100 transition-all font-bold"
          />
          <div className="relative w-full">
            <input
              type={showPassword ? 'text' : 'password'}
              placeholder="비밀번호"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-5 py-4 pr-12 rounded-2xl bg-gray-50 border border-gray-200 focus:outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-100 transition-all font-bold"
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 hover:text-orange-500 transition-colors"
              aria-label={showPassword ? '비밀번호 숨기기' : '비밀번호 보기'}
            >
              {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
            </button>
          </div>
          <label className="flex items-center gap-2 pl-1 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={saveEmail}
              onChange={(e) => setSaveEmail(e.target.checked)}
              className="w-4 h-4 accent-[#F5A623] cursor-pointer"
            />
            <span className="text-sm font-bold text-gray-500">이메일 저장</span>
          </label>
          <button
            type="submit"
            disabled={isLoading}
            className="w-full bg-[#F5A623] hover:bg-[#E09612] disabled:bg-gray-300 text-white font-black py-4 rounded-2xl mt-4 transition-colors shadow-md text-lg flex items-center justify-center gap-2"
          >
            {isLoading ? (<><Loader2 size={20} className="animate-spin" /> 로그인 중...</>) : '로그인'}
          </button>
        </form>

        <div className="mt-6 flex gap-4 text-sm font-bold text-gray-400">
          <button
            onClick={() => navigate('/signup')}
            className="hover:text-orange-500 transition-colors"
          >
            회원가입
          </button>
          <span>|</span>
          <button
            onClick={() => navigate('/find-password')}
            className="hover:text-orange-500 transition-colors"
          >
            비밀번호 찾기
          </button>
        </div>

      </div>
    </div>
  );
};

export default Login;