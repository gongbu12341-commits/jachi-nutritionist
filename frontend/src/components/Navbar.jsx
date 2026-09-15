import { useState } from 'react';
import { Settings, Bell, UserCircle, Menu, X, LogOut, LogIn, Moon, UserCog, Info, Boxes } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import BudgetModal from './BudgetModal';
import { useAuthGuard } from '../hooks/useAuthGuard';

// userName이 없으면 비회원 탐색 모드로 로그인 버튼만 노출한다.
const Navbar = ({ userName, onLogout }) => {
  const [showBudgetModal, setShowBudgetModal] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const [showUserMenu, setShowUserMenu] = useState(false);
  const [showSettingsMenu, setShowSettingsMenu] = useState(false);
  const [showNotiMenu, setShowNotiMenu] = useState(false);

  const [isDarkMode, setIsDarkMode] = useState(false);

  const navigate = useNavigate();
  const requireLogin = useAuthGuard();

  const handleBudgetClick = () => {
    setIsMobileMenuOpen(false);
    // 💡 적정가 한도는 로그인 필수 기능
    if (!requireLogin()) return;
    navigate('/');
    window.scrollTo(0, 0);
    setShowBudgetModal(true);
  };

  const toggleMenu = (menuName) => {
    setShowUserMenu(menuName === 'user' ? !showUserMenu : false);
    setShowSettingsMenu(menuName === 'settings' ? !showSettingsMenu : false);
    setShowNotiMenu(menuName === 'noti' ? !showNotiMenu : false);
  };

  // 💡 알림은 아직 스키마에 테이블이 없어 mock을 유지합니다.
  //    (추후 Notification 테이블이 추가되면 api.js에 getNotifications를 만들어 교체)
  const mockNotifications = [
    { id: 1, message: '🔥 인기 레시피: 2000원 비빔밥!', time: '10분 전', isNew: true },
    { id: 2, message: '💬 내 게시글에 새로운 대댓글이 달렸습니다.', time: '1시간 전', isNew: true },
    { id: 3, message: '자취영양사 V1.0 업데이트 완료', time: '1일 전', isNew: false },
  ];

  return (
    <>
      <nav className="w-full bg-[#FBC02D] text-white shadow-md relative z-40">
        <div className="w-full max-w-[1400px] mx-auto px-4 lg:px-10 py-4 flex items-center justify-between">

          {/* 왼쪽: 로고 */}
          <Link to="/" className="flex items-center gap-2 cursor-pointer shrink-0 hover:opacity-80 transition-opacity">
            <div className="w-10 h-10 bg-white rounded-full flex items-center justify-center shadow-sm overflow-hidden border border-orange-100">
              <img
                src="https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQGJ4SKc5rGFvuULvNtimYEsA_U3G9RE7RwFQMrOTOvq8z6hK8L6L5_Yjqd3rI4"
                alt="자취영양사 로고"
                className="w-full h-full object-cover p-1"
              />
            </div>
            <h1 className="text-2xl font-extrabold tracking-tighter hidden sm:block">자취영양사</h1>
          </Link>

          {/* 가운데: 메뉴 */}
          <ul className="hidden lg:flex gap-8 font-bold list-none text-sm xl:text-base items-center">
            {userName && (
              <li>
                <Link to="/inventory" className="hover:text-orange-100 whitespace-nowrap transition-colors flex items-center gap-1.5">
                  <Boxes size={17} /> 식재료함
                </Link>
              </li>
            )}
            <li>
              <Link to="/community" className="hover:text-orange-100 whitespace-nowrap transition-colors">커뮤니티</Link>
            </li>
            <li>
              <button
                type="button"
                onClick={handleBudgetClick}
                className="hover:text-orange-100 whitespace-nowrap transition-colors font-bold"
              >
                적정가 한도
              </button>
            </li>
          </ul>

          {/* 오른쪽: 아이콘 및 유저 영역 */}
          <div className="flex items-center gap-2 sm:gap-3 xl:gap-6 shrink-0">

            {/* ⚙️ 설정 (Settings) 드롭다운 영역 - 로그인 시에만 노출 */}
            {userName && (
            <div className="relative hidden sm:block">
              <button onClick={() => toggleMenu('settings')} className="p-1.5 hover:bg-white/20 rounded-full transition-colors">
                <Settings size={20} />
              </button>

              {showSettingsMenu && (
                <div className="absolute right-0 mt-2 w-48 bg-white rounded-2xl shadow-xl border border-orange-50 py-2 text-gray-700 z-50 animate-in fade-in slide-in-from-top-2 duration-150">
                  <button
                    onClick={() => setIsDarkMode(!isDarkMode)}
                    className="w-full text-left px-4 py-3 text-sm font-bold hover:bg-gray-50 flex items-center justify-between transition-colors"
                  >
                    <div className="flex items-center gap-2"><Moon size={16} /> 다크모드</div>
                    <span className={`w-8 h-4 rounded-full flex items-center px-0.5 transition-colors ${isDarkMode ? 'bg-orange-400' : 'bg-gray-300'}`}>
                      <span className={`w-3 h-3 bg-white rounded-full transition-transform ${isDarkMode ? 'translate-x-4' : 'translate-x-0'}`}></span>
                    </span>
                  </button>
                  <button onClick={() => { navigate('/mypage'); toggleMenu('settings'); }} className="w-full text-left px-4 py-3 text-sm font-bold hover:bg-gray-50 flex items-center gap-2 transition-colors">
                    <UserCog size={16} /> 내 정보 설정
                  </button>
                  <div className="w-full text-left px-4 py-3 text-sm font-bold text-gray-400 flex items-center gap-2 border-t border-gray-100 mt-1 pt-2">
                    <Info size={16} /> 버전 정보 (v1.0.0)
                  </div>
                </div>
              )}
            </div>
            )}

            {/* 🔔 알림 (Notifications) 드롭다운 영역 - 로그인 시에만 노출 */}
            {userName && (
            <div className="relative">
              <button onClick={() => toggleMenu('noti')} className="p-1.5 hover:bg-white/20 rounded-full relative transition-colors">
                <Bell size={20} />
                <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-red-500 rounded-full"></span>
              </button>

              {showNotiMenu && (
                <div className="absolute right-[-40px] md:right-0 mt-2 w-72 md:w-80 bg-white rounded-2xl shadow-xl border border-orange-50 py-3 text-gray-700 z-50 animate-in fade-in slide-in-from-top-2 duration-150">
                  <h3 className="px-4 pb-3 font-black text-[#5D4037] border-b border-orange-100 mb-2 flex justify-between items-end">
                    <span>새로운 알림</span>
                    <span className="text-xs text-orange-500 cursor-pointer font-bold hover:underline">모두 읽음</span>
                  </h3>
                  <div className="max-h-64 overflow-y-auto">
                    {mockNotifications.map(noti => (
                      <div key={noti.id} className="px-4 py-3 hover:bg-orange-50 cursor-pointer transition-colors flex flex-col gap-1 border-b border-gray-50 last:border-0 relative">
                        {noti.isNew && <span className="absolute top-3 right-4 w-1.5 h-1.5 bg-red-500 rounded-full"></span>}
                        <p className={`text-sm leading-tight pr-4 ${noti.isNew ? 'font-bold text-gray-800' : 'font-medium text-gray-500'}`}>
                          {noti.message}
                        </p>
                        <span className="text-xs text-gray-400 font-bold mt-1">{noti.time}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
            )}

            {/* 👤 유저 영역: 로그인 시 유저 메뉴 / 비로그인 시 로그인 버튼 */}
            {userName ? (
            <div className="relative">
              <button
                onClick={() => toggleMenu('user')}
                className="flex items-center gap-2 bg-white/20 hover:bg-white/30 px-3 sm:px-4 py-2 rounded-full transition-all border border-white/30"
              >
                <UserCircle size={20} />
                <span className="font-bold hidden sm:inline text-sm sm:text-base">
                  {`${userName} 님`}
                </span>
              </button>

              {showUserMenu && (
                <div className="absolute right-0 mt-2 w-36 bg-white rounded-2xl shadow-xl border border-orange-50 py-2 text-gray-700 z-50 animate-in fade-in slide-in-from-top-2 duration-150">
                  <button
                    onClick={() => { navigate('/mypage'); toggleMenu('user'); }}
                    className="w-full text-left px-4 py-2.5 text-sm font-bold hover:bg-gray-50 flex items-center gap-2 transition-colors"
                  >
                    <UserCog size={16} />
                    마이페이지
                  </button>
                  <button
                    onClick={() => {
                      onLogout();
                      toggleMenu('user');
                    }}
                    className="w-full text-left px-4 py-2.5 text-sm font-bold text-red-500 hover:bg-red-50 flex items-center gap-2 transition-colors"
                  >
                    <LogOut size={16} />
                    로그아웃
                  </button>
                </div>
              )}
            </div>
            ) : (
            <button
              onClick={() => navigate('/login')}
              className="flex items-center gap-2 bg-white text-[#F9A825] hover:bg-orange-50 px-4 sm:px-5 py-2 rounded-full transition-all font-black text-sm sm:text-base shadow-sm"
            >
              <LogIn size={18} />
              로그인
            </button>
            )}

            <button
              aria-label="메뉴 열기"
              className="lg:hidden p-1.5 hover:bg-white/20 rounded-full transition-colors ml-1"
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            >
              {isMobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
            </button>
          </div>

        </div>

        {isMobileMenuOpen && (
          <div className="lg:hidden absolute top-full left-0 w-full bg-[#FBC02D] shadow-lg flex flex-col font-bold text-center border-t border-yellow-400">
            {userName && (
              <Link
                to="/inventory"
                className="py-4 border-t border-yellow-400 hover:bg-yellow-500 transition-colors"
                onClick={() => setIsMobileMenuOpen(false)}
              >
                식재료함
              </Link>
            )}
            <Link
              to="/community"
              className="py-4 border-t border-yellow-400 hover:bg-yellow-500 transition-colors"
              onClick={() => setIsMobileMenuOpen(false)}
            >
              커뮤니티
            </Link>
            <button
              type="button"
              onClick={handleBudgetClick}
              className="py-4 border-t border-yellow-400 hover:bg-yellow-500 transition-colors"
            >
              적정가 한도
            </button>
          </div>
        )}
      </nav>

      {showBudgetModal && <BudgetModal onClose={() => setShowBudgetModal(false)} />}
    </>
  );
};

export default Navbar;
