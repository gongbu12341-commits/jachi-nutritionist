import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../hooks/useTheme';

// 라이트/다크 모드 전환 버튼. 지금 모드가 아니라 '바꿀 모드'의 아이콘을 보여 준다.
const ThemeToggle = ({ className = '' }) => {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === 'dark';
  const label = isDark ? '라이트 모드로 바꾸기' : '다크 모드로 바꾸기';

  return (
    <button type="button" onClick={toggleTheme} aria-label={label} title={label} className={className}>
      {isDark ? <Sun size={18} /> : <Moon size={18} />}
    </button>
  );
};

export default ThemeToggle;
