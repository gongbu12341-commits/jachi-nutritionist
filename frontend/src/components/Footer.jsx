import { Link } from 'react-router-dom';
import Logo from './Logo';

const Footer = () => (
  <footer className="mt-20 border-t border-line">
    <div className="mx-auto flex max-w-6xl flex-col gap-4 px-5 py-8 text-sm text-muted sm:flex-row sm:items-center sm:justify-between sm:px-8">
      <div className="flex items-center gap-2.5">
        <Logo className="h-6 w-6" />
        <span className="font-semibold text-ink">자취영양사</span>
        <span className="hidden sm:inline">· 혼자 사는 우리를 위한 식재료 관리</span>
      </div>
      <nav className="flex gap-5">
        <Link to="/inventory" className="hover:text-ink">식재료함</Link>
        <Link to="/community" className="hover:text-ink">커뮤니티</Link>
        <Link to="/mypage" className="hover:text-ink">마이페이지</Link>
      </nav>
    </div>
  </footer>
);

export default Footer;
