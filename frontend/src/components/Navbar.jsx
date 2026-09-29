import { useEffect, useRef, useState } from 'react';
import { ChevronDown, LogIn, LogOut, Menu, UserCog, X } from 'lucide-react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import BudgetModal from './BudgetModal';
import Logo from './Logo';
import LevelAvatar from './LevelAvatar';
import ThemeToggle from './ThemeToggle';
import { useAuthGuard } from '../hooks/useAuthGuard';

// userName이 없으면 비회원 탐색 모드로 로그인 버튼만 노출한다.
const Navbar = ({ userName, userLevel, onLogout }) => {
  const [showBudgetModal, setShowBudgetModal] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [openMenu, setOpenMenu] = useState(null); // 'user' | null
  const menuRef = useRef(null);

  const navigate = useNavigate();
  const requireLogin = useAuthGuard();

  // 드롭다운 바깥을 누르면 닫는다.
  useEffect(() => {
    if (!openMenu) return undefined;
    const close = (event) => {
      if (!menuRef.current?.contains(event.target)) setOpenMenu(null);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [openMenu]);

  const handleBudgetClick = () => {
    setIsMobileMenuOpen(false);
    // 💡 적정가 한도는 로그인 필수 기능
    if (!requireLogin()) return;
    setShowBudgetModal(true);
  };

  const toggleMenu = (name) => setOpenMenu((current) => (current === name ? null : name));

  const links = [
    { to: '/', label: '홈', end: true },
    ...(userName ? [{ to: '/inventory', label: '식재료함' }] : []),
    { to: '/community', label: '커뮤니티' },
  ];

  const linkClass = ({ isActive }) =>
    `rounded-full px-3.5 py-2 text-sm font-medium transition-colors ${isActive ? 'bg-white/10 text-white' : 'text-white/65 hover:text-white'}`;

  return (
    <>
      <header className="sticky top-0 z-40 px-3 pt-3 sm:px-6 sm:pt-4">
        <nav ref={menuRef} className="relative mx-auto flex max-w-5xl items-center justify-between gap-3 rounded-full bg-espresso py-2 pl-5 pr-2 text-white shadow-lift">
          <Link to="/" className="flex shrink-0 items-center gap-2 transition-opacity hover:opacity-85">
            <Logo className="h-7 w-7" />
            <span className="text-[17px] font-bold tracking-tight">자취영양사</span>
          </Link>

          <ul className="hidden items-center gap-1 md:flex">
            {links.map((link) => (
              <li key={link.to}><NavLink to={link.to} end={link.end} className={linkClass}>{link.label}</NavLink></li>
            ))}
            <li>
              <button type="button" onClick={handleBudgetClick} className="rounded-full px-3.5 py-2 text-sm font-medium text-white/65 transition-colors hover:text-white">
                예산 레시피
              </button>
            </li>
          </ul>

          <div className="flex shrink-0 items-center gap-1.5">
            <ThemeToggle className="flex h-10 w-10 items-center justify-center rounded-full text-white/80 transition-colors hover:bg-white/10 hover:text-white" />
            {userName ? (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => toggleMenu('user')}
                  aria-expanded={openMenu === 'user'}
                  className="flex items-center gap-2 rounded-full bg-paper py-1.5 pl-1.5 pr-3 text-sm font-semibold text-ink transition-colors hover:bg-cream"
                >
                  <LevelAvatar level={userLevel} className="h-7 w-7" />
                  <span className="hidden max-w-24 truncate sm:inline">{userName}</span>
                  {userLevel && <span className="hidden text-xs font-bold text-caramel sm:inline">Lv.{userLevel}</span>}
                  <ChevronDown size={15} className="text-muted" />
                </button>
                {openMenu === 'user' && (
                  <div className="absolute right-0 mt-3 w-44 animate-fade-up overflow-hidden rounded-2xl border border-line bg-paper p-1.5 text-body shadow-lift">
                    <button type="button" onClick={() => { setOpenMenu(null); navigate('/mypage'); }} className="flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-left text-sm font-medium hover:bg-cream">
                      <UserCog size={16} className="text-muted" /> 마이페이지
                    </button>
                    <button type="button" onClick={() => { setOpenMenu(null); onLogout(); }} className="flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-danger hover:bg-danger/5">
                      <LogOut size={16} /> 로그아웃
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <button type="button" onClick={() => navigate('/login')} className="btn bg-paper px-4 text-ink hover:bg-cream">
                <LogIn size={16} /> 로그인
              </button>
            )}

            <button
              type="button"
              aria-label={isMobileMenuOpen ? '메뉴 닫기' : '메뉴 열기'}
              className="flex h-10 w-10 items-center justify-center rounded-full text-white/80 hover:bg-white/10 md:hidden"
              onClick={() => setIsMobileMenuOpen((open) => !open)}
            >
              {isMobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>

          {isMobileMenuOpen && (
            <div className="absolute inset-x-0 top-full mt-2 animate-fade-up rounded-3xl bg-espresso p-2 shadow-lift md:hidden">
              {links.map((link) => (
                <NavLink key={link.to} to={link.to} end={link.end} onClick={() => setIsMobileMenuOpen(false)} className={({ isActive }) => `block rounded-2xl px-4 py-3 text-sm font-medium ${isActive ? 'bg-white/10 text-white' : 'text-white/70'}`}>
                  {link.label}
                </NavLink>
              ))}
              <button type="button" onClick={handleBudgetClick} className="block w-full rounded-2xl px-4 py-3 text-left text-sm font-medium text-white/70">
                예산 레시피
              </button>
            </div>
          )}
        </nav>
      </header>

      {showBudgetModal && <BudgetModal onClose={() => setShowBudgetModal(false)} />}
    </>
  );
};

export default Navbar;
