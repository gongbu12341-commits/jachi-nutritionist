import { useId } from 'react';
import { ALL_FOOD_EMOJIS, SCALLION_ICON, getFoodEmoji } from '../utils/foodIcon';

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
const FoodIcon = ({ names, category, size = 44, className = '' }) => {
  const icon = getFoodEmoji(names, category);
  if (icon === SCALLION_ICON) return <ScallionIcon size={size} className={className} />;
  return (
    <span
      aria-hidden="true"
      className={`inline-block select-none leading-none ${className}`}
      style={{ fontFamily: EMOJI_FONT, fontSize: size }}
    >
      {icon}
    </span>
  );
};

// 대파: 흰 줄기에서 연두색을 거쳐 초록 잎으로 이어지는 모양. 이모지처럼 비스듬히 눕혀 그린다.
// 대각선 모양이라 같은 크기면 이모지보다 작아 보여서 1.2배로 그린다.
const ScallionIcon = ({ size, className }) => {
  const stalkId = `scallion-stalk-${useId()}`;
  const px = Math.round(size * 1.2);
  return (
    <svg
      aria-hidden="true"
      width={px}
      height={px}
      viewBox="0 0 64 64"
      className={`inline-block select-none ${className}`}
    >
      <defs>
        <linearGradient id={stalkId} x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.5" stopColor="#f1f4dc" />
          <stop offset="1" stopColor="#9fd062" />
        </linearGradient>
      </defs>
      <g transform="translate(0 4) rotate(45 32 32)" strokeLinejoin="round">
        <path d="M26 36 C20 26 14 18 7 13 C15 13 24 20 32 32 Z" fill="#3d8b22" stroke="#2b6a16" strokeWidth="1.2" />
        <path d="M38 36 C42 26 48 18 56 14 C52 22 44 30 34 34 Z" fill="#62b53a" stroke="#2b6a16" strokeWidth="1.2" />
        <path d="M27 34 C26 20 29 10 32 2 C35 10 38 20 37 34 Z" fill="#4fa22c" stroke="#2b6a16" strokeWidth="1.2" />
        <rect x="25" y="29" width="14" height="29" rx="7" fill={`url(#${stalkId})`} stroke="#bdb38e" strokeWidth="1.2" />
        <path d="M29 35 V52" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" opacity="0.9" />
        <path d="M28 58 L25.5 63 M32 58.5 V64 M36 58 L38.5 63" stroke="#b9a676" strokeWidth="1.8" strokeLinecap="round" />
      </g>
    </svg>
  );
};

export default FoodIcon;
