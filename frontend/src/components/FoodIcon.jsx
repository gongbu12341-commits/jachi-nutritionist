import { ALL_FOOD_EMOJIS, getFoodEmoji } from '../utils/foodIcon';

// 운영체제마다 이모지 모양이 달라지지 않도록 Noto Color Emoji를 쓰되,
// 식재료 아이콘에 쓰는 글자만 서브셋으로 받아 용량을 줄인다. 폰트를 못 받으면 시스템 이모지로 보인다.
const FONT_LINK_ID = 'food-emoji-font';
if (typeof document !== 'undefined' && !document.getElementById(FONT_LINK_ID)) {
  const link = document.createElement('link');
  link.id = FONT_LINK_ID;
  link.rel = 'stylesheet';
  link.href = `https://fonts.googleapis.com/css2?family=Noto+Color+Emoji&display=swap&text=${encodeURIComponent(ALL_FOOD_EMOJIS)}`;
  document.head.appendChild(link);
}

const EMOJI_FONT = "'Noto Color Emoji', 'Apple Color Emoji', 'Segoe UI Emoji', sans-serif";

// 식재료 이름에 맞는 이모지 아이콘 (예: 브로콜리 → 🥦, 고추장 → 🫙)
//   fallbackName: 이름에서 못 찾을 때 볼 두 번째 이름 (영양 기준명 등)
const FoodIcon = ({ name, fallbackName, category, size = 44, className = '' }) => (
  <span
    role="img"
    aria-label={name ? `${name} 아이콘` : '식재료 아이콘'}
    className={`inline-block select-none leading-none ${className}`}
    style={{ fontFamily: EMOJI_FONT, fontSize: size }}
  >
    {getFoodEmoji([name, fallbackName], category)}
  </span>
);

export default FoodIcon;
