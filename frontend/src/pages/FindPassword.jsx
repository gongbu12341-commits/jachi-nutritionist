import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { resetPassword } from '../api/api';
import { useNotice } from '../context/NoticeContext';
import AuthLayout, { TextField } from '../components/AuthLayout';

const FindPassword = () => {
  const navigate = useNavigate();
  const { notify } = useNotice();

  // 가입 이메일과 닉네임으로 본인 정보를 확인한다.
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
    <AuthLayout
      title="비밀번호 찾기"
      subtitle="가입할 때 사용한 이메일과 닉네임을 입력해주세요."
      footer={<Link to="/login" className="font-semibold text-caramel hover:underline">로그인으로 돌아가기</Link>}
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <TextField id="find-email" label="이메일" type="email" autoComplete="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} />
        <TextField id="find-name" label="닉네임" type="text" placeholder="닉네임" value={name} onChange={(e) => setName(e.target.value)} />

        <button type="submit" disabled={isLoading} className="btn btn-lg btn-primary mt-2 w-full rounded-2xl">
          {isLoading ? (<><Loader2 size={18} className="animate-spin" /> 확인 중...</>) : '임시 비밀번호 발급'}
        </button>
      </form>
    </AuthLayout>
  );
};

export default FindPassword;
