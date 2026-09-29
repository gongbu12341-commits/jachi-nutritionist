import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { signup } from '../api/api';
import { useNotice } from '../context/NoticeContext';
import AuthLayout, { PasswordInput, TextField } from '../components/AuthLayout';

const Signup = () => {
  const navigate = useNavigate();
  const { notify } = useNotice();

  // 이메일을 로그인 키로 사용하는 회원 정보를 등록한다.
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passwordConfirm, setPasswordConfirm] = useState('');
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

  const mismatch = passwordConfirm !== '' && password !== passwordConfirm;

  return (
    <AuthLayout
      title="자취영양사 시작하기"
      subtitle="1분이면 가입하고 첫 영수증을 올릴 수 있어요."
      footer={<>이미 계정이 있으신가요? <Link to="/login" className="font-semibold text-caramel hover:underline">로그인</Link></>}
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <TextField id="signup-email" label="이메일 (로그인에 사용됩니다)" type="email" autoComplete="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} />
        <TextField id="signup-name" label="닉네임" type="text" autoComplete="nickname" placeholder="예: 요리왕자취생" value={name} onChange={(e) => setName(e.target.value)} />
        <PasswordInput id="signup-password" label="비밀번호" autoComplete="new-password" placeholder="비밀번호" value={password} onChange={(e) => setPassword(e.target.value)} />
        <div>
          <PasswordInput id="signup-password-confirm" label="비밀번호 확인" autoComplete="new-password" placeholder="비밀번호를 한 번 더 입력" value={passwordConfirm} onChange={(e) => setPasswordConfirm(e.target.value)} />
          {mismatch && <p className="mt-1.5 text-xs text-danger">비밀번호가 일치하지 않아요.</p>}
        </div>

        <button type="submit" disabled={isLoading} className="btn btn-lg btn-primary mt-2 w-full rounded-2xl">
          {isLoading ? (<><Loader2 size={18} className="animate-spin" /> 가입 중...</>) : '가입하기'}
        </button>
      </form>
    </AuthLayout>
  );
};

export default Signup;
