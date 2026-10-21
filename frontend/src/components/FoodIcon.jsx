import { useId } from 'react';
import { ALL_FOOD_EMOJIS, PORK_BELLY_ICON, SCALLION_ICON, getFoodEmoji } from '../utils/foodIcon';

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
  if (icon === PORK_BELLY_ICON) return <PorkBellyIcon size={size} className={className} />;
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

// 삼겹살: 생 삼겹살 덩어리를 비스듬히 본 모양. 단면에 비계(흰색)와 살코기(분홍) 층이 번갈아 보인다.
const PorkBellyIcon = ({ size, className }) => {
  const px = Math.round(size * 1.1);
  return (
    <svg
      aria-hidden="true"
      width={px}
      height={px}
      viewBox="0 0 64 64"
      className={`inline-block select-none ${className}`}
    >
      <g transform="translate(-1 -3)" strokeLinejoin="round">
        {/* 윗면(껍질 쪽 비계) */}
        <path d="M8 28 L17 17 H58 L50 28 Z" fill="#fdf1e4" />
        <path d="M20 21 C30 19 40 23 52 20 M15 25 C26 23 36 26 48 24" stroke="#f1d6c4" strokeWidth="1.4" fill="none" strokeLinecap="round" />
        {/* 옆면 */}
        <path d="M50 28 L58 17 V45 L50 56 Z" fill="#c9505a" />
        <path d="M50 28 L58 17 V21 L50 32 Z M50 39 L58 28 V32 L50 43 Z" fill="#efe1d2" />
        <path d="M50 49 L58 38 V45 L50 56 Z" fill="#e8d3b8" />
        {/* 앞 단면: 살코기 바탕 위에 비계 층 */}
        <rect x="8" y="28" width="42" height="28" fill="#e46a73" />
        <path d="M8 28 H50 V32 C42 34 34 31 26 33 C18 35 12 32 8 33 Z" fill="#fff7ee" />
        <path d="M8 39 C16 37 24 40 32 38 C40 36 46 39 50 38 V43 C44 44 38 42 30 44 C22 46 14 43 8 44 Z" fill="#fff7ee" />
        <path d="M8 50 C18 48 28 51 38 49 C44 48 48 50 50 49 V56 H8 Z" fill="#f6e4cc" />
        <path d="M12 36 C18 35 22 36 26 35 M30 47 C35 46 40 47 44 46" stroke="#f4a3a8" strokeWidth="1.2" fill="none" strokeLinecap="round" />
        {/* 외곽선 */}
        <path d="M8 28 L17 17 H58 V45 L50 56 H8 Z M8 28 H50 L58 17 M50 28 V56" fill="none" stroke="#a8434c" strokeWidth="1.4" />
      </g>
    </svg>
  );
};

export default FoodIcon;
