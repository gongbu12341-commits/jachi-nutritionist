// 자취영양사 로고: 그릇 위에 새싹 하나. 외부 이미지 대신 SVG로 그려 어디서나 선명하다.
const Logo = ({ className = 'h-8 w-8' }) => (
  <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
    <circle cx="16" cy="16" r="16" fill="#D9EB8F" />
    <path d="M7 16.5h18a9 9 0 0 1-18 0Z" fill="#1E2A22" />
    <path d="M16 15.5V10" stroke="#2E5A3E" strokeWidth="1.8" strokeLinecap="round" />
    <path d="M16 11.5c0-2.6 2-4.3 4.6-4.3 0 2.6-2 4.3-4.6 4.3Z" fill="#2E5A3E" />
    <path d="M16 12.5c0-2-1.6-3.4-3.6-3.4 0 2 1.6 3.4 3.6 3.4Z" fill="#2E5A3E" />
  </svg>
);

export default Logo;
