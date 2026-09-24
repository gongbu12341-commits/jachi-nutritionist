import {
  Beaker,
  Blender,
  Coffee,
  CookingPot,
  EggFried,
  Fan,
  Flame,
  Microwave,
  Package,
  Refrigerator,
  Salad,
  Scale,
  Scissors,
  Slice,
  Soup,
  Thermometer,
  Timer,
  Utensils,
  UtensilsCrossed,
} from 'lucide-react';

// 조리 도구 이름 → 아이콘. 위에서부터 먼저 맞는 규칙을 쓰므로
// '전기포트'처럼 더 구체적인 이름을 '냄비' 같은 넓은 이름보다 앞에 둔다.
const TOOL_ICON_RULES = [
  [Flame, ['가스레인지', '가스렌지', '인덕션', '하이라이트', '버너', '화구']],
  [Microwave, ['전자레인지', '레인지', '오븐', '토스터']],
  [Fan, ['에어프라이어', '에프']],
  [Blender, ['믹서', '블렌더', '분쇄기', '다지기']],
  [Coffee, ['전기포트', '주전자', '포트', '커피']],
  [EggFried, ['프라이팬', '후라이팬', '팬', '웍', '그릴']],
  [Soup, ['국자', '뒤집개', '주걱']],
  [CookingPot, ['냄비', '솥', '찜기', '찜통', '밥솥', '웍솥']],
  [Slice, ['칼', '나이프', '과도', '도마', '채칼', '필러']],
  [Scissors, ['가위']],
  [Beaker, ['계량컵', '계량스푼', '계량']],
  [Scale, ['저울']],
  [Salad, ['볼', '그릇', '대접', '접시', '채반']],
  [Utensils, ['숟가락', '수저', '포크', '젓가락', '스푼', '집게']],
  [Flame, ['불']],
  [Refrigerator, ['냉장고', '냉동고']],
  [Timer, ['타이머']],
  [Thermometer, ['온도계']],
  [Package, ['밀폐용기', '용기', '지퍼백', '랩', '호일']],
];

export const getToolIcon = (name) => {
  const target = String(name ?? '').replace(/\s+/g, '');
  const rule = TOOL_ICON_RULES.find(([, words]) => words.some((word) => target.includes(word)));
  return rule ? rule[0] : UtensilsCrossed;
};
