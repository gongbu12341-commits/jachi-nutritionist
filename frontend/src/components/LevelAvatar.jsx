// 회원 레벨 캐릭터: 로고의 쌀알이 레벨에 따라 요리사로 성장한다.
//   Lv1 새싹 쌀알   → 머리에 새싹
//   Lv2 견습 쌀알   → 주황 두건
//   Lv3 요리사 쌀알 → 요리사 모자 (로고와 같은 모습)
//   Lv4 셰프 쌀알   → 높은 셰프 모자 + 스카프
//   Lv5 마스터 셰프 → 금빛 몸통 + 별 달린 셰프 모자 + 반짝이
// 외부 이미지 없이 SVG로 그려 작은 크기(20px)부터 큰 크기까지 선명하다.
// 원 배경은 테마 토큰(level-1~5)을 따라 라이트 모드는 노랑·피치, 다크 모드는 초록 단계가 된다.

const INK = '#1E2A22';
const ORANGE = '#E8833A';

const STYLE = {
  1: { bg: 'fill-level-1', body: '#F9DA7A', shine: '#FDEDB5' },
  2: { bg: 'fill-level-2', body: '#F5C02E', shine: '#FCE08A' },
  3: { bg: 'fill-level-3', body: '#F5C02E', shine: '#FCE08A' },
  4: { bg: 'fill-level-4', body: '#F5C02E', shine: '#FCE08A' },
  5: { bg: 'fill-level-5', body: '#F0A91B', shine: '#FAD677' },
};

const Face = () => (
  <>
    <circle cx="13.9" cy="18.6" r="1.05" fill={INK} />
    <circle cx="18.1" cy="18.6" r="1.05" fill={INK} />
    <path d="M14.8 21.1q1.2 1.2 2.4 0" stroke={INK} strokeWidth="0.9" strokeLinecap="round" fill="none" />
    <ellipse cx="12.4" cy="20.5" rx="1" ry="0.7" fill="#F29A7E" opacity="0.75" />
    <ellipse cx="19.6" cy="20.5" rx="1" ry="0.7" fill="#F29A7E" opacity="0.75" />
  </>
);

const Sprout = () => (
  <>
    <path d="M16 10.6V7.8" stroke="#8A9B3A" strokeWidth="1" strokeLinecap="round" />
    <path d="M16 8.6c0-2 1.6-3.4 3.6-3.4 0 2-1.6 3.4-3.6 3.4Z" fill="#9CB04A" />
    <path d="M16 9.2c0-1.6-1.3-2.7-2.9-2.7 0 1.6 1.3 2.7 2.9 2.7Z" fill="#9CB04A" />
  </>
);

const Bandana = () => (
  <>
    <path d="M10 14.2c1.6-1.6 3.7-2.3 6-2.3s4.4.7 6 2.3v-1.7c-1.6-1.7-3.7-2.5-6-2.5s-4.4.8-6 2.5Z" fill={ORANGE} />
    <path d="M21.6 12.4l2.6-1.5-.4 2.6Z" fill={ORANGE} />
    <path d="M21.6 12.8l2.2 1.9-2.6.2Z" fill="#D46F27" />
  </>
);

const ChefHat = () => (
  <>
    <path
      d="M11.2 12.6V10.4a3 3 0 0 1 1.6-5.2 3.4 3.4 0 0 1 6.4 0 3 3 0 0 1 1.6 5.2v2.2Z"
      fill="#FFFFFF"
      stroke={INK}
      strokeWidth="1"
      strokeLinejoin="round"
    />
    <path d="M11.2 10.6h9.6" stroke={INK} strokeWidth="0.8" />
  </>
);

const TallChefHat = ({ star }) => (
  <>
    <path
      d="M11.4 12.6V7.9a3 3 0 0 1 1.4-5 3.6 3.6 0 0 1 6.4 0 3 3 0 0 1 1.4 5v4.7Z"
      fill="#FFFFFF"
      stroke={INK}
      strokeWidth="1"
      strokeLinejoin="round"
    />
    <path d="M11.4 10.7h9.2" stroke={INK} strokeWidth="0.8" />
    {star && (
      <path
        d="m16 5.4.8 1.6 1.8.3-1.3 1.2.3 1.8-1.6-.8-1.6.8.3-1.8-1.3-1.2 1.8-.3Z"
        fill="#F0A91B"
        stroke={INK}
        strokeWidth="0.45"
        strokeLinejoin="round"
      />
    )}
  </>
);

const Scarf = () => (
  <>
    <path d="M12.6 24.4c2.2 1 4.6 1 6.8 0l-3.4 3.4Z" fill={ORANGE} />
    <circle cx="16" cy="24.9" r="0.9" fill="#D46F27" />
  </>
);

const Sparkle = ({ x, y, size = 1 }) => (
  <path
    d={`M${x} ${y - 1.8 * size}q${0.35 * size} ${1.45 * size} ${1.8 * size} ${1.8 * size}q${-1.45 * size} ${0.35 * size} ${-1.8 * size} ${1.8 * size}q${-0.35 * size} ${-1.45 * size} ${-1.8 * size} ${-1.8 * size}q${1.45 * size} ${-0.35 * size} ${1.8 * size} ${-1.8 * size}Z`}
    fill="#FFFFFF"
  />
);

const LevelAvatar = ({ level = 1, className = 'h-8 w-8', title }) => {
  const lv = Math.min(Math.max(Number(level) || 1, 1), 5);
  const style = STYLE[lv];
  // 높은 모자를 쓴 4·5레벨은 원 밖으로 나가지 않게 조금 작게 그린다.
  const scale = lv >= 4 ? 1.02 : 1.15;
  const shiftY = lv >= 4 ? 1.2 : 0;

  return (
    <svg viewBox="0 0 32 32" className={className} role={title ? 'img' : undefined} aria-hidden={title ? undefined : true} aria-label={title}>
      <circle cx="16" cy="16" r="16" className={style.bg} />
      {lv === 5 && <circle cx="16" cy="16" r="15.2" fill="none" stroke="#C9851A" strokeWidth="1.2" />}
      {lv === 5 && (
        <>
          <Sparkle x={6} y={10} />
          <Sparkle x={26.4} y={21.5} size={0.8} />
        </>
      )}
      <g transform={`translate(16 ${17 + shiftY}) scale(${scale}) translate(-16 -17) rotate(-8 16 18)`}>
        <path d="M16 10.2c4 0 6.6 4.6 6.6 9.6 0 5-2.9 9-6.6 9s-6.6-4-6.6-9c0-5 2.6-9.6 6.6-9.6Z" fill={style.body} />
        <path d="M12.4 15.5c.6-2 1.7-3.3 3-3.8" stroke={style.shine} strokeWidth="1.4" strokeLinecap="round" fill="none" />
        {lv === 1 && <Sprout />}
        {lv === 2 && <Bandana />}
        {lv === 3 && <ChefHat />}
        {lv >= 4 && <TallChefHat star={lv === 5} />}
        {lv >= 4 && <Scarf />}
        <Face />
      </g>
    </svg>
  );
};

export default LevelAvatar;
