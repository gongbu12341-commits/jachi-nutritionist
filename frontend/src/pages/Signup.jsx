import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { UserPlus, Loader2, Eye, EyeOff } from 'lucide-react';
import { signup } from '../api/api';
import { useNotice } from '../context/NoticeContext';

const Signup = () => {
  const navigate = useNavigate();
  const { notify } = useNotice();

  // 💡 스키마 변경: User(user_name, user_email, user_password)
  //    기존의 '아이디'는 사라지고 이메일이 로그인 키가 되었습니다.
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passwordConfirm, setPasswordConfirm] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showPasswordConfirm, setShowPasswordConfirm] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!name || !email || !password || !passwordConfirm) {
      notify('모든 정보를 입력해주세요.');
      return;
    }

    if (password !== passwordConfirm) {
      notify('비밀번호가 일치하지 않습니다.\n다시 확인해주세요.');
      return;
    }

    setIsLoading(true);
    try {
      // POST /auth/signup (이메일 중복 시 에러 - UNIQUE uq_user_email)
      const user = await signup({ user_name: name, user_email: email, user_password: password });
      notify({
        title: '회원가입 완료',
        message: `환영합니다, ${user.user_name}님!\n로그인 후 이용해주세요.`,
        onClose: () => navigate('/login'),
      });
    } catch (err) {
      notify(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FFF9E7] flex flex-col justify-center items-center p-4">
      <div className="bg-white p-8 md:p-12 rounded-[40px] shadow-sm border border-orange-100 w-full max-w-md flex flex-col items-center animate-in fade-in zoom-in duration-500">

        <div className="w-16 h-16 bg-orange-100 rounded-full flex items-center justify-center mb-4">
          <UserPlus className="text-orange-500" size={32} />
        </div>
        <h1 className="text-3xl font-black text-[#5D4037] mb-8 font-sans">회원가입</h1>

        <form onSubmit={handleSubmit} className="w-full flex flex-col gap-4">
          <input
            type="email"
            placeholder="이메일 (로그인에 사용됩니다)"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full px-5 py-4 rounded-2xl bg-gray-50 border border-gray-200 focus:outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-100 transition-all font-bold"
          />
          <input
            type="text"
            placeholder="닉네임 (예: 요리왕자취생)"
            value={name}
            onChange={(e) => setName(e.target.value)}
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
          <div className="relative w-full">
            <input
              type={showPasswordConfirm ? 'text' : 'password'}
              placeholder="비밀번호 확인"
              value={passwordConfirm}
              onChange={(e) => setPasswordConfirm(e.target.value)}
              className="w-full px-5 py-4 pr-12 rounded-2xl bg-gray-50 border border-gray-200 focus:outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-100 transition-all font-bold"
            />
            <button
              type="button"
              onClick={() => setShowPasswordConfirm((v) => !v)}
              className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 hover:text-orange-500 transition-colors"
              aria-label={showPasswordConfirm ? '비밀번호 숨기기' : '비밀번호 보기'}
            >
              {showPasswordConfirm ? <EyeOff size={20} /> : <Eye size={20} />}
            </button>
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="w-full bg-[#F5A623] hover:bg-[#E09612] disabled:bg-gray-300 text-white font-black py-4 rounded-2xl mt-4 transition-colors shadow-md text-lg flex items-center justify-center gap-2"
          >
            {isLoading ? (<><Loader2 size={20} className="animate-spin" /> 가입 중...</>) : '가입하기'}
          </button>
        </form>

        <div className="mt-6">
          <button
            onClick={() => navigate('/login')}
            className="text-sm font-bold text-gray-400 hover:text-orange-500 transition-colors"
          >
            이미 계정이 있으신가요? 로그인하기
          </button>
        </div>

      </div>
    </div>
  );
};

export default Signup;