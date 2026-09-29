import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Boxes, ChefHat, Eye, EyeOff, ReceiptText } from 'lucide-react';
import FoodIcon from './FoodIcon';
import Logo from './Logo';
import ThemeToggle from './ThemeToggle';
import { CATEGORY_STYLE } from '../utils/foodCategories';

// 로그인 · 회원가입 · 비밀번호 찾기가 함께 쓰는 좌우 분할 레이아웃
const AuthLayout = ({ title, subtitle, children, footer }) => (
  <div className="grid min-h-screen bg-cream lg:grid-cols-2">
    <div className="flex flex-col px-6 py-8 sm:px-12">
      <div className="flex items-center justify-between">
        <Link to="/" className="flex items-center gap-2">
          <Logo className="h-8 w-8" />
          <span className="text-lg font-bold text-ink">자취영양사</span>
        </Link>
        <ThemeToggle className="icon-btn h-10 w-10" />
      </div>

      <div className="mx-auto flex w-full max-w-sm flex-1 animate-fade-up flex-col justify-center py-12">
        <h1 className="text-3xl font-bold">{title}</h1>
        {subtitle && <p className="mt-2 text-muted">{subtitle}</p>}
        <div className="mt-8">{children}</div>
        {footer && <div className="mt-8 text-center text-sm text-muted">{footer}</div>}
      </div>
    </div>

    <aside className="hidden bg-espresso text-white lg:flex lg:items-center lg:justify-center lg:p-12 xl:p-16">
      <div className="w-full max-w-md">
        <p className="text-xs font-semibold tracking-[0.18em] text-honey">JACHI NUTRITIONIST</p>
        <h2 className="mt-3 text-4xl font-bold leading-tight text-white">혼자 사는 식탁을<br />정돈된 하루로</h2>
        <p className="mt-4 leading-relaxed text-white/70">장본 재료를 기록하고, 남은 재료로 오늘 한 끼를 정해요.</p>

        <PreviewCard />

        <ol className="mt-10 grid grid-cols-3 gap-3">
          <Step no="01" icon={ReceiptText} title="영수증 촬영" text="식재료 자동 등록" />
          <Step no="02" icon={Boxes} title="식재료함 정리" text="종류·기한별 관리" />
          <Step no="03" icon={ChefHat} title="레시피 추천" text="가진 재료로 한 끼" />
        </ol>
      </div>
    </aside>
  </div>
);

// 식재료함(Inventory) 카드 모양을 축소한 미리보기 (장식용)
const PREVIEW_ITEMS = [
  { name: '대파', category: 'vegetable', quantity: '1단', price: 2980 },
  { name: '계란', category: 'dairy', quantity: '10개', price: 4480 },
  { name: '돼지고기 앞다리', category: 'meat', quantity: '1팩', price: 8900 },
];

const PreviewCard = () => (
  <div className="mt-10 rounded-3xl bg-paper p-5 text-ink shadow-2xl shadow-black/30" aria-hidden="true">
    <div className="flex items-center justify-between">
      <p className="font-semibold">나의 식재료함</p>
      <span className="text-sm text-muted">3개 보관 중</span>
    </div>
    <ul className="mt-4 grid grid-cols-3 gap-2.5">
      {PREVIEW_ITEMS.map((item) => (
        <li key={item.name} className="rounded-2xl border border-line p-2">
          <div className={`flex aspect-[5/4] items-center justify-center rounded-xl ${CATEGORY_STYLE[item.category].tile}`}>
            <FoodIcon names={item.name} category={item.category} size={30} />
          </div>
          <p className="mt-2 truncate px-0.5 text-sm font-semibold">{item.name}</p>
          <div className="mt-1 flex items-center justify-between gap-1 px-0.5 text-xs">
            <span className="rounded-full bg-cream px-1.5 py-0.5 text-muted">{item.quantity}</span>
            <span className="font-semibold">{item.price.toLocaleString()}원</span>
          </div>
        </li>
      ))}
    </ul>
    <div className="mt-3 flex items-center gap-3 rounded-2xl bg-honey px-4 py-3 text-on-honey">
      <ChefHat size={18} className="shrink-0" />
      <p className="text-sm">가진 재료로 <span className="font-semibold">제육볶음</span>을 만들 수 있어요</p>
    </div>
  </div>
);

const Step = ({ no, icon: Icon, title, text }) => (
  <li className="rounded-xl border border-white/10 p-4">
    <div className="flex items-center justify-between">
      <Icon size={18} className="text-honey" aria-hidden="true" />
      <span className="text-xs font-semibold text-white/40">{no}</span>
    </div>
    <p className="mt-3 text-sm font-semibold text-white">{title}</p>
    <p className="mt-1 text-xs text-white/60">{text}</p>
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
