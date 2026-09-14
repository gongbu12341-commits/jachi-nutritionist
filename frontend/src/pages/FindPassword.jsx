import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { KeyRound, Loader2 } from 'lucide-react';
import { resetPassword } from '../api/api';
import { useNotice } from '../context/NoticeContext';

const FindPassword = () => {
  const navigate = useNavigate();
  const { notify } = useNotice();

  // 💡 스키마 변경: '아이디' 대신 가입 시 사용한 이메일(user_email)로 본인 확인
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!email || !name) {
      notify('이메일과 닉네임을 모두 입력해주세요.');
      return;
    }

    setIsLoading(true);
    try {
      // POST /auth/reset-password → { temp_password }
      const result = await resetPassword({ user_email: email, user_name: name });
      notify({
        title: '임시 비밀번호 발급',
        message: `입력하신 정보가 확인되었습니다.\n임시 비밀번호는 [ ${result.temp_password} ] 입니다.\n로그인 후 꼭 변경해주세요.`,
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
          <KeyRound className="text-orange-500" size={32} />
        </div>
        <h1 className="text-3xl font-black text-[#5D4037] mb-2 font-sans">비밀번호 찾기</h1>
        <p className="text-gray-500 mb-8 font-bold text-center text-sm">
          가입할 때 사용하신 이메일과<br/>닉네임을 입력해주세요.
        </p>

        <form onSubmit={handleSubmit} className="w-full flex flex-col gap-4">
          <input
            type="email"
            placeholder="이메일"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full px-5 py-4 rounded-2xl bg-gray-50 border border-gray-200 focus:outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-100 transition-all font-bold"
          />
          <input
            type="text"
            placeholder="닉네임"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full px-5 py-4 rounded-2xl bg-gray-50 border border-gray-200 focus:outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-100 transition-all font-bold"
          />

          <button
            type="submit"
            disabled={isLoading}
            className="w-full bg-[#F5A623] hover:bg-[#E09612] disabled:bg-gray-300 text-white font-black py-4 rounded-2xl mt-4 transition-colors shadow-md text-lg flex items-center justify-center gap-2"
          >
            {isLoading ? (<><Loader2 size={20} className="animate-spin" /> 확인 중...</>) : '임시 비밀번호 발급'}
          </button>
        </form>

        <div className="mt-6 flex gap-4 text-sm font-bold text-gray-400">
          <button
            onClick={() => navigate('/login')}
            className="hover:text-orange-500 transition-colors"
          >
            로그인으로 돌아가기
          </button>
        </div>

      </div>
    </div>
  );
};

export default FindPassword;
