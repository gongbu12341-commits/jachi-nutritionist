import React, { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Utensils, Loader2 } from 'lucide-react';
import { login } from './api';

const Login = ({ onLogin }) => {
  const navigate = useNavigate();
  const location = useLocation();
  // 💡 스키마 변경: 로그인 키가 '아이디' → 'user_email' (UNIQUE)로 바뀌었습니다.
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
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
          <input
            type="password"
            placeholder="비밀번호"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full px-5 py-4 rounded-2xl bg-gray-50 border border-gray-200 focus:outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-100 transition-all font-bold"
          />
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
