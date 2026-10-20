import { useState } from 'react';

import { MACROS } from '../utils/macros';

// 탄수화물·단백질·지방 에너지 비율 원형(도넛) 그래프

const GAP_DEG = 2; // 조각 사이 틈 (바탕색이 비쳐 보이게)

const polar = (cx, cy, r, deg) => {
  const rad = ((deg - 90) * Math.PI) / 180;
  return [cx + r * Math.cos(rad), cy + r * Math.sin(rad)];
};

const arcPath = (cx, cy, r, start, end) => {
  const [x1, y1] = polar(cx, cy, r, start);
  const [x2, y2] = polar(cx, cy, r, end);
  const large = end - start > 180 ? 1 : 0;
  return `M ${x1} ${y1} A ${r} ${r} 0 ${large} 1 ${x2} ${y2}`;
};

// ratio: { carbs, protein, fat } (%) / centerValue·centerLabel: 가운데 글자
const MacroDonut = ({ ratio, size = 148, thickness = 18, centerValue, centerLabel }) => {
  const [active, setActive] = useState(null);
  const c = size / 2;
  const r = c - thickness / 2 - 2;

  const present = MACROS.filter((m) => ratio?.[m.key] > 0);
  const segments = present.map((m, i) => {
    const sweep = (ratio[m.key] / 100) * 360;
    const start = present.slice(0, i).reduce((sum, prev) => sum + (ratio[prev.key] / 100) * 360, 0);
    const gap = sweep > GAP_DEG * 2 ? GAP_DEG / 2 : 0;
    // 한 조각이 100%면 원 하나로 그린다. (시작점과 끝점이 같으면 호가 그려지지 않는다)
    const d = sweep >= 359.9 ? null : arcPath(c, c, r, start + gap, start + sweep - gap);
    return { ...m, d, value: ratio[m.key] };
  });
  const shown = active ? segments.find((s) => s.key === active) : null;

  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={MACROS.map((m) => `${m.label} ${ratio?.[m.key] ?? 0}%`).join(', ')}>
        <circle cx={c} cy={c} r={r} fill="none" stroke="var(--color-cream-deep)" strokeWidth={thickness} />
        {segments.map((s) => {
          const common = {
            fill: 'none',
            stroke: s.color,
            strokeWidth: active === s.key ? thickness + 4 : thickness,
            className: 'cursor-default transition-[stroke-width] duration-150 outline-none',
            tabIndex: 0,
            onPointerEnter: () => setActive(s.key),
            onPointerLeave: () => setActive(null),
            onFocus: () => setActive(s.key),
            onBlur: () => setActive(null),
          };
          return s.d ? <path key={s.key} {...common} d={s.d} /> : <circle key={s.key} {...common} cx={c} cy={c} r={r} />;
        })}
      </svg>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
        {shown ? (
          <>
            <span className="text-2xl font-bold text-ink">{shown.value}%</span>
            <span className="text-xs text-muted">{shown.label}</span>
          </>
        ) : (
          <>
            <span className="text-2xl font-bold text-ink">{centerValue}</span>
            <span className="text-xs text-muted">{centerLabel}</span>
          </>
        )}
      </div>
    </div>
  );
};

export const MacroLegend = ({ ratio, grams = null }) => (
  <ul className="space-y-2">
    {MACROS.map((m) => (
      <li key={m.key} className="flex items-center gap-2 text-sm">
        <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: m.color }} />
        <span className="text-muted">{m.label}</span>
        <b className="ml-auto font-semibold text-ink">{ratio?.[m.key] ?? 0}%</b>
        {grams && <span className="w-14 text-right text-xs text-muted">{Math.round(grams[m.key] ?? 0)}g</span>}
      </li>
    ))}
  </ul>
);

export default MacroDonut;
