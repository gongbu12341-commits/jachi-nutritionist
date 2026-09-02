import React, { useState } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';

import Navbar from './Navbar';
import Home from './Home';
import CommunityBoard from './CommunityBoard';
import RecipeDetail from './RecipeDetail';
import Login from './Login';
import Signup from './Signup';
import FindPassword from './FindPassword';
import MyPage from './MyPage';
import { getCurrentUser, logout } from './api';

function App() {
  // 💡 유저 객체 { user_id, user_name, user_email } / 비로그인이면 null
  const [user, setUser] = useState(getCurrentUser());

  const handleLogout = () => {
    logout();
    setUser(null);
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
          <div className="min-h-screen bg-[#FFF9E7] pb-20 flex flex-col">
            <Navbar userName={user?.user_name} onLogout={handleLogout} />
            <main className="flex-1">
              <Routes>
                <Route path="/" element={<Home />} />
                <Route path="/community" element={<CommunityBoard />} />
                <Route path="/community/:id" element={<RecipeDetail />} />
                <Route path="/recipe/:id" element={<RecipeDetail />} />
                {/* 🙋 마이페이지: 로그인 필수 - 비로그인이면 로그인 화면으로 */}
                <Route
                  path="/mypage"
                  element={user ? <MyPage user={user} onUpdateUser={setUser} onLogout={handleLogout} /> : <Navigate to="/login" replace state={{ from: '/mypage' }} />}
                />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </main>
          </div>
        } />
      </Routes>
    </Router>
  );
}

export default App;