// 카드는 개별 상품이 아니라 대분류를 표현한다. 처음 보는 상품도 엉뚱한 단일
// 식품 아이콘 대신 가장 가까운 식품군 대표 아이콘으로 표시된다.
export const FOOD_CATEGORIES = [
  { key: 'all', label: '전체' },
  { key: 'vegetable', label: '채소' },
  { key: 'fruit', label: '과일' },
  { key: 'meat', label: '육류' },
  { key: 'seafood', label: '해산물' },
  { key: 'dairy', label: '유제품·달걀' },
  { key: 'grain', label: '곡류' },
  { key: 'drink', label: '음료' },
  { key: 'other', label: '기타' },
];

export const CATEGORY_STYLE = {
  vegetable: { label: '채소', shell: 'from-emerald-50 to-lime-100', icon: 'text-emerald-600', ring: 'border-emerald-200' },
  fruit: { label: '과일', shell: 'from-rose-50 to-orange-100', icon: 'text-rose-500', ring: 'border-rose-200' },
  meat: { label: '육류', shell: 'from-red-50 to-amber-100', icon: 'text-red-600', ring: 'border-red-200' },
  seafood: { label: '해산물', shell: 'from-cyan-50 to-sky-100', icon: 'text-cyan-600', ring: 'border-cyan-200' },
  dairy: { label: '유제품·달걀', shell: 'from-sky-50 to-blue-100', icon: 'text-sky-600', ring: 'border-sky-200' },
  grain: { label: '곡류', shell: 'from-orange-50 to-yellow-100', icon: 'text-orange-600', ring: 'border-orange-200' },
  drink: { label: '음료', shell: 'from-blue-50 to-indigo-100', icon: 'text-blue-600', ring: 'border-blue-200' },
  other: { label: '기타', shell: 'from-stone-50 to-orange-50', icon: 'text-stone-500', ring: 'border-stone-200' },
};

const CATEGORY_KEYWORDS = [
  ['seafood', ['생선', '고등어', '연어', '참치', '오징어', '문어', '낙지', '새우', '게', '조개', '굴', '전복', '해산물']],
  ['dairy', ['우유', '요거트', '요구르트', '치즈', '버터', '크림', '계란', '달걀', '난황', '난백']],
  ['meat', ['닭', '치킨', '소고기', '쇠고기', '돼지', '삼겹살', '목살', '고기', '햄', '소시지', '오리']],
  ['drink', ['음료', '주스', '프로틴', '커피', '생수', '탄산']],
  ['fruit', ['사과', '바나나', '딸기', '포도', '수박', '참외', '복숭아', '자두', '귤', '오렌지', '키위', '망고', '과일']],
  ['vegetable', ['양파', '대파', '쪽파', '배추', '상추', '오이', '고추', '브로콜리', '당근', '버섯', '토마토', '감자', '고구마', '마늘', '깻잎', '채소', '나물']],
  ['grain', ['쌀', '밥', '현미', '귀리', '보리', '밀', '빵', '면', '시리얼', '국수', '파스타']],
];

export const getFoodCategory = (item) => {
  if (CATEGORY_STYLE[item.food_category]) return item.food_category;
  const name = `${item.original_name ?? ''} ${item.custom_name ?? ''} ${item.food_name ?? ''}`.toLowerCase();
  return CATEGORY_KEYWORDS.find(([, words]) => words.some((word) => name.includes(word)))?.[0] ?? 'other';
};
