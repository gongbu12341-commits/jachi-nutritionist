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
  { key: 'other', label: '양념·기타' },
];

export const CATEGORY_STYLE = {
  // 노랑·주황·갈색·베이지 안에서 분류마다 조금씩 다른 톤을 쓴다.
  vegetable: { label: '채소', tile: 'bg-butter', icon: 'text-caramel' },
  fruit: { label: '과일', tile: 'bg-peach-soft', icon: 'text-terra' },
  meat: { label: '육류', tile: 'bg-tile-meat', icon: 'text-terra' },
  seafood: { label: '해산물', tile: 'bg-tile-seafood', icon: 'text-muted' },
  dairy: { label: '유제품·달걀', tile: 'bg-tile-dairy', icon: 'text-caramel' },
  grain: { label: '곡류', tile: 'bg-tile-grain', icon: 'text-caramel-dark' },
  drink: { label: '음료', tile: 'bg-tile-drink', icon: 'text-caramel' },
  other: { label: '양념·기타', tile: 'bg-cream-deep', icon: 'text-muted' },
};

const CATEGORY_KEYWORDS = [
  // 양념은 '고추장'이 '고추'(채소)에 걸리지 않도록 가장 먼저 검사한다.
  ['other', ['고추장', '된장', '쌈장', '춘장', '간장', '소스', '케첩', '마요', '식초', '참기름', '들기름', '식용유', '올리브유', '드레싱', '액젓', '소금', '설탕', '후추', '조미료', '고춧가루', '물엿', '올리고당']],
  ['seafood', ['생선', '고등어', '연어', '참치', '오징어', '문어', '낙지', '새우', '게', '조개', '굴', '전복', '해산물']],
  ['dairy', ['우유', '요거트', '요구르트', '치즈', '버터', '크림', '계란', '달걀', '난황', '난백']],
  ['meat', ['닭', '치킨', '소고기', '쇠고기', '돼지', '삼겹살', '목살', '고기', '햄', '소시지', '오리']],
  ['drink', ['음료', '주스', '프로틴', '커피', '생수', '탄산']],
  ['fruit', ['사과', '바나나', '딸기', '포도', '수박', '참외', '복숭아', '자두', '귤', '오렌지', '키위', '망고', '과일']],
  ['vegetable', ['양파', '대파', '쪽파', '배추', '상추', '오이', '고추', '브로콜리', '당근', '버섯', '토마토', '감자', '고구마', '마늘', '깻잎', '채소', '나물', '시금치', '파프리카', '피망', '부추', '호박', '가지', '청경채', '미나리', '생강', '양상추', '콩나물', '숙주']],
  ['grain', ['쌀', '밥', '현미', '귀리', '보리', '밀', '빵', '면', '시리얼', '국수', '파스타']],
];

export const getFoodCategory = (item) => {
  if (CATEGORY_STYLE[item.food_category]) return item.food_category;
  const name = `${item.original_name ?? ''} ${item.custom_name ?? ''} ${item.food_name ?? ''}`.toLowerCase();
  return CATEGORY_KEYWORDS.find(([, words]) => words.some((word) => name.includes(word)))?.[0] ?? 'other';
};
