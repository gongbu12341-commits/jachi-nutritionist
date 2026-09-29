import LevelAvatar from './LevelAvatar';
import { getLevelTitle } from '../utils/levels';

// 작성자 이름 옆에 붙이는 작은 레벨 표시: 캐릭터 + 'Lv.3'
// 캐릭터만으로는 레벨을 알기 어려우므로 숫자를 함께 보여 주고, 칭호는 툴팁으로 알려 준다.
const LevelBadge = ({ level = 1, className = '' }) => {
  const lv = Math.min(Math.max(Number(level) || 1, 1), 5);
  return (
    <span
      title={`Lv.${lv} ${getLevelTitle(lv)}`}
      className={`inline-flex shrink-0 items-center gap-1 rounded-full bg-butter py-0.5 pl-0.5 pr-1.5 align-middle text-[11px] font-bold leading-none text-caramel ${className}`}
    >
      <LevelAvatar level={lv} className="h-4 w-4" />
      Lv.{lv}
    </span>
  );
};

export default LevelBadge;
