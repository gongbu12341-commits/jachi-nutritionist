// 자취영양사 로고: 요리사 모자를 쓴 쌀알 캐릭터. 외부 이미지 대신 SVG로 그려 어디서나 선명하다.
// 작은 크기(24~32px)에서도 알아볼 수 있도록 얼굴·모자만 남기고 단순화했다. (public/favicon.svg와 같은 그림)
// 원 배경은 테마 토큰(logo-bg)을 따라 라이트 모드는 연노랑, 다크 모드는 초록이 된다.
const Logo = ({ className = 'h-8 w-8' }) => (
  <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
    <circle cx="16" cy="16" r="16" className="fill-logo-bg" />
    <g transform="translate(16 17) scale(1.15) translate(-16 -17) rotate(-8 16 18)">
      {/* 쌀알 몸통 */}
      <path d="M16 10.2c4 0 6.6 4.6 6.6 9.6 0 5-2.9 9-6.6 9s-6.6-4-6.6-9c0-5 2.6-9.6 6.6-9.6Z" fill="#F5C02E" />
      <path d="M12.4 15.5c.6-2 1.7-3.3 3-3.8" stroke="#FCE08A" strokeWidth="1.4" strokeLinecap="round" fill="none" />
      {/* 요리사 모자 */}
      <path
        d="M11.2 12.6V10.4a3 3 0 0 1 1.6-5.2 3.4 3.4 0 0 1 6.4 0 3 3 0 0 1 1.6 5.2v2.2Z"
        fill="#FFFFFF"
        stroke="#1E2A22"
        strokeWidth="1"
        strokeLinejoin="round"
      />
      <path d="M11.2 10.6h9.6" stroke="#1E2A22" strokeWidth="0.8" />
      {/* 얼굴 */}
      <circle cx="13.9" cy="18.6" r="1.05" fill="#1E2A22" />
      <circle cx="18.1" cy="18.6" r="1.05" fill="#1E2A22" />
      <path d="M14.8 21.1q1.2 1.2 2.4 0" stroke="#1E2A22" strokeWidth="0.9" strokeLinecap="round" fill="none" />
      <ellipse cx="12.4" cy="20.5" rx="1" ry="0.7" fill="#F29A7E" opacity="0.75" />
      <ellipse cx="19.6" cy="20.5" rx="1" ry="0.7" fill="#F29A7E" opacity="0.75" />
    </g>
  </svg>
);

export default Logo;
