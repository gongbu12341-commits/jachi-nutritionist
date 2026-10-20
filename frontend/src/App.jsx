import { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';

import Navbar from './components/Navbar';
import Footer from './components/Footer';
import Home from './pages/Home';
import CommunityBoard from './pages/CommunityBoard';
import RecipeDetail from './pages/RecipeDetail';
import Login from './pages/Login';
import Signup from './pages/Signup';
import FindPassword from './pages/FindPassword';
import MyPage from './pages/MyPage';
import Inventory from './pages/Inventory';
import PostEditor from './pages/PostEditor';
import LevelToast from './components/LevelToast';
import ChatWidget from './components/ChatWidget';

// 그래프 라이브러리(recharts)가 무거워서 리포트 화면에 들어갈 때만 불러온다.
const Report = lazy(() => import('./pages/Report'));
import { checkAttendance, getCurrentUser, logout } from './api/api';

function App() {
  // 💡 유저 객체 { user_id, user_name, user_email } / 비로그인이면 null
  const [user, setUser] = useState(getCurrentUser());
  // ⭐ 내 레벨 정보 (GET/POST /api/levels 응답) - 상단 메뉴·마이페이지가 함께 쓴다.
  const [myLevel, setMyLevel] = useState(null);
  const [levelToast, setLevelToast] = useState(null);
  const closeLevelToast = useCallback(() => setLevelToast(null), []);

  // 로그인한 회원이 사이트에 들어오면 오늘 출석을 체크한다. (하루 1번만 경험치 지급)
  const userId = user?.user_id;
  useEffect(() => {
    if (!userId) return undefined;
    let cancelled = false;
    checkAttendance()
      .then((result) => {
        if (cancelled) return;
        setMyLevel(result);
        if (result.leveled_up) {
          setLevelToast({ level: result.level, leveledUp: true, title: `레벨 업! Lv.${result.level} ${result.title}`, message: `출석 경험치 +${result.gained_exp}로 한 단계 성장했어요.` });
        } else if (result.newly_attended) {
          setLevelToast({ level: result.level, title: `출석 완료! 경험치 +${result.gained_exp}`, message: `Lv.${result.level} ${result.title} · 누적 ${result.exp} EXP` });
        }
      })
      .catch(() => {
        // 출석 체크 실패는 다른 기능에 영향을 주지 않도록 조용히 넘어간다.
      });
    return () => { cancelled = true; };
  }, [userId]);

  const handleLogout = () => {
    logout();
    setUser(null);
    setMyLevel(null);
  };

  return (
    <Router>
      <Routes>
        {/* 🔑 인증 관련 화면 (Navbar 없음) - 이미 로그인 상태면 홈으로 돌려보냄 */}
        <Route path="/login" element={user ? <Navigate to="/" replace /> : <Login onLogin={setUser} />} />
        <Route path="/signup" element={user ? <Navigate to="/" replace /> : <Signup />} />
        <Route path="/find-password" element={user ? <Navigate to="/" replace /> : <FindPassword />} />

        {/* 👀 눈팅 가능 구역: 로그인 없이 누구나 볼 수 있습니다.
              별점/좋아요/댓글/글쓰기/OCR/적정가 등 '액션'은
              각 컴포넌트에서 useAuthGuard로 막고 로그인 화면으로 보냅니다. */}
        <Route path="*" element={
          <div className="min-h-screen bg-cream flex flex-col">
            <Navbar userName={user?.user_name} userLevel={myLevel?.level} onLogout={handleLogout} />
            <main className="flex-1">
              <Routes>
                <Route path="/" element={<Home user={user} />} />
                <Route path="/community" element={<CommunityBoard />} />
                <Route path="/inventory" element={user ? <Inventory /> : <Navigate to="/login" replace state={{ from: '/inventory' }} />} />
                <Route path="/report" element={user ? <Suspense fallback={null}><Report /></Suspense> : <Navigate to="/login" replace state={{ from: '/report' }} />} />
                {/* ✍️ 글쓰기 / 내 글 수정: 로그인 필수 */}
                <Route path="/community/new" element={user ? <PostEditor key="new" /> : <Navigate to="/login" replace state={{ from: '/community/new' }} />} />
                <Route path="/community/:id/edit" element={user ? <PostEditor /> : <Navigate to="/login" replace />} />
                <Route path="/community/:id" element={<RecipeDetail />} />
                <Route path="/recipe/:id" element={<RecipeDetail />} />
                {/* 🙋 마이페이지: 로그인 필수 - 비로그인이면 로그인 화면으로 */}
                <Route
                  path="/mypage"
                  element={user ? <MyPage user={user} myLevel={myLevel} onLevelLoaded={setMyLevel} onUpdateUser={setUser} onLogout={handleLogout} /> : <Navigate to="/login" replace state={{ from: '/mypage' }} />}
                />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </main>
            <Footer />
            <LevelToast toast={levelToast} onClose={closeLevelToast} />
            {/* 💬 챗봇: 모든 화면 오른쪽 아래. 계정이 바뀌면 대화 상태를 새로 시작한다. */}
            <ChatWidget key={user?.user_id ?? 'guest'} user={user} />
          </div>
        } />
      </Routes>
    </Router>
  );
}

export default App;
