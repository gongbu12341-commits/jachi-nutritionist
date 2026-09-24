import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Boxes, ChefHat, Eye, EyeOff, ReceiptText } from 'lucide-react';
import Logo from './Logo';

// 로그인 · 회원가입 · 비밀번호 찾기가 함께 쓰는 좌우 분할 레이아웃
const AuthLayout = ({ title, subtitle, children, footer }) => (
  <div className="grid min-h-screen bg-cream lg:grid-cols-2">
    <div className="flex flex-col px-6 py-8 sm:px-12">
      <Link to="/" className="flex items-center gap-2 self-start">
        <Logo className="h-8 w-8" />
        <span className="text-lg font-bold text-ink">자취영양사</span>
      </Link>

      <div className="mx-auto flex w-full max-w-sm flex-1 animate-fade-up flex-col justify-center py-12">
        <h1 className="text-3xl font-bold">{title}</h1>
        {subtitle && <p className="mt-2 text-muted">{subtitle}</p>}
        <div className="mt-8">{children}</div>
        {footer && <div className="mt-8 text-center text-sm text-muted">{footer}</div>}
      </div>
    </div>

    <aside className="relative hidden overflow-hidden bg-ink p-12 text-white lg:flex lg:flex-col lg:justify-end">
      <div className="absolute -right-24 -top-24 h-[420px] w-[420px] rounded-full border-[48px] border-white/5" aria-hidden="true" />
      <div className="absolute right-24 top-40 h-40 w-40 rounded-full bg-lime/90" aria-hidden="true" />
      <div className="absolute right-56 top-72 h-20 w-20 rounded-full bg-peach" aria-hidden="true" />
      <div className="relative">
        <p className="text-xs font-semibold tracking-[0.18em] text-lime">JACHI NUTRITIONIST</p>
        <h2 className="mt-3 text-4xl font-bold leading-tight text-white">혼자 사는 식탁을<br />정돈된 하루로</h2>
        <ul className="mt-8 space-y-3 text-white/75">
          <Feature icon={ReceiptText} text="영수증 한 장으로 식재료 자동 등록" />
          <Feature icon={Boxes} text="종류별로 정리되는 나만의 식재료함" />
          <Feature icon={ChefHat} text="가진 재료로 만드는 자취생 레시피" />
        </ul>
      </div>
    </aside>
  </div>
);

const Feature = ({ icon: Icon, text }) => (
  <li className="flex items-center gap-3">
    <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 text-lime"><Icon size={17} /></span>
    {text}
  </li>
);

// 보기/숨기기 버튼이 달린 비밀번호 입력창
export const PasswordInput = ({ id, label, value, onChange, placeholder, autoComplete }) => {
  const [visible, setVisible] = useState(false);
  return (
    <div>
      <label htmlFor={id} className="field-label">{label}</label>
      <div className="relative">
        <input
          id={id}
          type={visible ? 'text' : 'password'}
          placeholder={placeholder}
          value={value}
          autoComplete={autoComplete}
          onChange={onChange}
          className="input pr-12"
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          className="absolute right-3 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-muted hover:text-ink"
          aria-label={visible ? '비밀번호 숨기기' : '비밀번호 보기'}
        >
          {visible ? <EyeOff size={18} /> : <Eye size={18} />}
        </button>
      </div>
    </div>
  );
};

export const TextField = ({ id, label, ...props }) => (
  <div>
    <label htmlFor={id} className="field-label">{label}</label>
    <input id={id} className="input" {...props} />
  </div>
);

export default AuthLayout;
