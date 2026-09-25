// 식재료 아이콘은 개별 품목이 아니라 대분류를 대표한다.
// 품목 이름을 일일이 맞히면 OCR이 이름을 틀렸을 때 엉뚱한 아이콘이 나오므로, 분류만 본다.
export const CATEGORY_EMOJI = {
  vegetable: '🥬',
  fruit: '🍎',
  meat: '🥩',
  seafood: '🐟',
  dairy: '🥛',
  grain: '🍚',
  drink: '🥤',
  other: '🧂',
};

export const getCategoryEmoji = (category) => CATEGORY_EMOJI[category] ?? CATEGORY_EMOJI.other;

// 웹 폰트를 이 글자들만 잘라 받아 온다. (Google Fonts의 text= 서브셋)
export const ALL_FOOD_EMOJIS = Object.values(CATEGORY_EMOJI).join('');
