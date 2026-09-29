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

// 식재료 이모지 아이콘. names(상품명·사전명)가 있으면 품목별 이모지(새우 → 🦐, 계란 → 🥚)를,
// 맞는 품목이 없거나 이름이 없으면 대분류 대표 이모지(채소 → 🥬, 육류 → 🥩)를 보여 준다.
// 옆에 이름이 항상 함께 보이므로 스크린 리더에서는 숨긴다.
const FoodIcon = ({ names, category, size = 44, className = '' }) => (
  <span
    aria-hidden="true"
    className={`inline-block select-none leading-none ${className}`}
    style={{ fontFamily: EMOJI_FONT, fontSize: size }}
  >
    {getFoodEmoji(names, category)}
  </span>
);

export default FoodIcon;
