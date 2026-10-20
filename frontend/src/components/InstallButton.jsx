import { Download } from 'lucide-react';
import { useInstallPrompt } from '../hooks/useInstallPrompt';
import { useNotice } from '../context/NoticeContext';

// 상단 메뉴의 '앱 설치' 버튼. 설치할 수 없거나 이미 설치한 앱으로 열었으면 보이지 않는다.
const InstallButton = ({ className = '' }) => {
  const { canInstall, guide, promptInstall } = useInstallPrompt();
  const { notify } = useNotice();

  if (!canInstall) return null;

  const handleClick = async () => {
    if (guide === 'ios') {
      notify({
        title: '홈 화면에 앱 추가하기',
        message: '사파리 아래쪽 공유 버튼(□↑)을 누른 뒤\n\'홈 화면에 추가\'를 선택하세요.\n\n홈 화면의 쌀알 아이콘으로 열면\n주소창 없이 앱처럼 쓸 수 있어요.',
      });
      return;
    }
    if (guide === 'browser') {
      notify({
        title: '앱으로 설치하기',
        message: '휴대폰 크롬: 메뉴(⋮) → \'앱 설치\' 또는 \'홈 화면에 추가\'\nPC 크롬·엣지: 주소창 오른쪽의 설치 아이콘(⊕)\n\n이미 설치했다면 앱 목록의 쌀알 아이콘으로 열어 보세요.',
      });
      return;
    }
    const accepted = await promptInstall();
    if (accepted) {
      notify({ title: '설치 완료', message: '홈 화면(또는 앱 목록)의 쌀알 아이콘으로 열어 보세요.' });
    }
  };

  return (
    <button type="button" onClick={handleClick} aria-label="앱 설치" title="휴대폰·PC에 앱으로 설치" className={className}>
      <Download size={18} />
    </button>
  );
};

export default InstallButton;
