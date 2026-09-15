// 💡 로그인 가드 훅
//    "눈팅은 자유, 액션(별점/좋아요/댓글/글쓰기/OCR/적정가)은 로그인 필수" 정책을 담당합니다.
//
//    사용법:
//      const requireLogin = useAuthGuard();
//      const handleSomething = () => {
//        if (!requireLogin()) return; // 비로그인이면 로그인 페이지로 이동하고 중단
//        ... 로그인 필요 로직 ...
//      };

import { useNavigate, useLocation } from 'react-router-dom';
import { getCurrentUser } from '../api/api';
import { useNotice } from '../context/NoticeContext';

export const useAuthGuard = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { notify } = useNotice();

  return () => {
    if (getCurrentUser()) return true;

    notify('로그인이 필요한 기능이에요.\n로그인 화면으로 이동합니다.');
    // 💡 로그인 성공 후 원래 보던 페이지로 돌아올 수 있게 현재 위치를 함께 넘깁니다.
    navigate('/login', { state: { from: location.pathname } });
    return false;
  };
};
