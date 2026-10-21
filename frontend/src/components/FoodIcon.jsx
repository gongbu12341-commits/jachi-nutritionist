import { useId } from 'react';
import { ALL_FOOD_EMOJIS, PORK_BELLY_ICON, SCALLION_ICON, TOFU_ICON, getFoodEmoji } from '../utils/foodIcon';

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
  if (icon === TOFU_ICON) return <TofuIcon size={size} className={className} />;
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
      {/* 줄기가 대각선 끝까지 길게 뻗도록 살짝 줄여서 눕힌다. */}
      <g transform="translate(32 33) scale(0.84) translate(-32 -32) rotate(45 32 32)" strokeLinejoin="round">
        <path d="M29.5 26 C27 14 22 6 17 -3 C24 3 30 12 32 24 Z" fill="#3d8b22" stroke="#2b6a16" strokeWidth="1.1" />
        <path d="M34.5 26 C36 15 41 6 47 -1 C44 9 39 18 33 27 Z" fill="#62b53a" stroke="#2b6a16" strokeWidth="1.1" />
        <path d="M29.5 26 C29 12 30.5 2 32 -7 C33.5 2 35 12 34.5 26 Z" fill="#4fa22c" stroke="#2b6a16" strokeWidth="1.1" />
        <rect x="28.5" y="22" width="7" height="45" rx="3.5" fill={`url(#${stalkId})`} stroke="#bdb38e" strokeWidth="1.1" />
        <path d="M31 28 V61" stroke="#ffffff" strokeWidth="1.6" strokeLinecap="round" opacity="0.9" />
        <path d="M30 67 L28 71 M32 67.5 V72 M34 67 L36 71" stroke="#b9a676" strokeWidth="1.5" strokeLinecap="round" />
      </g>
    </svg>
  );
};

// 삼겹살: 얇고 긴 생 삼겹살 한 줄을 비스듬히 눕힌 모양. 단면에 비계(흰색)와 살코기(분홍) 층이 번갈아 보인다.
// 대각선 모양이라 같은 크기면 이모지보다 작아 보여서 1.2배로 그린다.
const PorkBellyIcon = ({ size, className }) => {
  const px = Math.round(size * 1.2);
  return (
    <svg
      aria-hidden="true"
      width={px}
      height={px}
      viewBox="0 0 64 64"
      className={`inline-block select-none ${className}`}
    >
      <g transform="rotate(-28 32 34)" strokeLinejoin="round">
        {/* 윗면(껍질 쪽 비계) */}
        <path d="M3 29 L9 23 H61 L55 29 Z" fill="#fdf1e4" />
        <path d="M14 26 C26 25 38 27 52 25.5" stroke="#f1d6c4" strokeWidth="1.2" fill="none" strokeLinecap="round" />
        {/* 끝 단면 */}
        <path d="M55 29 L61 23 V37 L55 43 Z" fill="#c9505a" />
        <path d="M55 29 L61 23 V25.5 L55 31.5 Z M55 35 L61 29 V31 L55 37 Z" fill="#efe1d2" />
        <path d="M55 40 L61 34 V37 L55 43 Z" fill="#e8d3b8" />
        {/* 옆 단면: 살코기 바탕 위에 비계 층 */}
        <rect x="3" y="29" width="52" height="14" fill="#e46a73" />
        <path d="M3 29 H55 V31.5 C46 33 37 31 28 32.5 C19 34 10 31.5 3 32.5 Z" fill="#fff7ee" />
        <path d="M3 35.5 C12 34.5 22 36.5 32 35 C42 33.5 49 36 55 35 V37 C48 38 40 36 31 37.5 C21 39 11 36.5 3 37.8 Z" fill="#fff7ee" />
        <path d="M3 40.5 C14 39.5 26 41.5 38 40 C46 39 51 40.5 55 40 V43 H3 Z" fill="#f6e4cc" />
        <path d="M8 34 C13 33.5 17 34 21 33.5 M34 39 C39 38.5 44 39 48 38.5" stroke="#f4a3a8" strokeWidth="1" fill="none" strokeLinecap="round" />
        {/* 외곽선 */}
        <path d="M3 29 L9 23 H61 V37 L55 43 H3 Z M3 29 H55 L61 23 M55 29 V43" fill="none" stroke="#a8434c" strokeWidth="1.3" />
      </g>
    </svg>
  );
};

// 두부: 하얀 두부 한 모를 비스듬히 본 모양. 겉면의 작은 점은 두부 결을 나타낸다.
const TofuIcon = ({ size, className }) => (
  <svg
    aria-hidden="true"
    width={size}
    height={size}
    viewBox="0 0 64 64"
    className={`inline-block select-none ${className}`}
  >
    <g transform="translate(0 2)" strokeLinejoin="round">
      <path d="M8 26 L19 15 H56 L45 26 Z" fill="#ffffff" />
      <path d="M45 26 L56 15 V42 L45 53 Z" fill="#ece5d2" />
      <rect x="8" y="26" width="37" height="27" fill="#fbf8ee" />
      <g fill="#e4dcc3">
        <circle cx="16" cy="33" r="0.9" />
        <circle cx="27" cy="38" r="0.9" />
        <circle cx="37" cy="31" r="0.9" />
        <circle cx="20" cy="46" r="0.9" />
        <circle cx="35" cy="46" r="0.9" />
        <circle cx="31" cy="21" r="0.9" />
        <circle cx="43" cy="19" r="0.9" />
      </g>
      <path d="M8 26 L19 15 H56 V42 L45 53 H8 Z M8 26 H45 L56 15 M45 26 V53" fill="none" stroke="#bfb08a" strokeWidth="1.3" />
    </g>
  </svg>
);

export default FoodIcon;
