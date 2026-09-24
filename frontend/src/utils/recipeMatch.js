// 💡 게시글의 재료 태그와 내 식재료함을 비교해 "지금 만들 수 있는 레시피"를 고른다.
//    백엔드에 추천 API가 없어서 프론트에서 이름 포함 여부로 가볍게 매칭한다.
//    예) 재료 "양파" ↔ 식재료 "국산 양파 1.5kg" → 보유로 판단

const normalize = (value) => String(value ?? '').replace(/\s+/g, '').toLowerCase();

// 식재료함 항목마다 비교에 쓸 이름 후보(영수증 원문, 직접 입력명, 표준 식품명)를 모은다.
export const buildPantryNames = (inventoryItems = []) =>
  inventoryItems
    .flatMap((item) => [item.original_name, item.custom_name, item.food_name])
    .map(normalize)
    .filter(Boolean);

export const hasIngredient = (pantryNames, ingredient) => {
  const target = normalize(ingredient);
  if (!target) return false;
  return pantryNames.some((name) => name.includes(target) || (name.length >= 2 && target.includes(name)));
};

// 게시글 하나의 매칭 결과: { owned: [...], missing: [...], ratio }
export const matchRecipe = (post, pantryNames) => {
  const ingredients = post.ingredients ?? [];
  const owned = ingredients.filter((item) => hasIngredient(pantryNames, item));
  const missing = ingredients.filter((item) => !owned.includes(item));
  return { owned, missing, ratio: ingredients.length ? owned.length / ingredients.length : 0 };
};

// 보유 재료가 1개 이상인 레시피를 일치율 → 보유 개수 → 좋아요 순으로 정렬한다.
export const recommendRecipes = (posts, inventoryItems, limit = 6) => {
  const pantryNames = buildPantryNames(inventoryItems);
  if (!pantryNames.length) return [];
  return posts
    .filter((post) => post.ingredients?.length)
    .map((post) => ({ post, match: matchRecipe(post, pantryNames) }))
    .filter(({ match }) => match.owned.length > 0)
    .sort((a, b) =>
      b.match.ratio - a.match.ratio
      || b.match.owned.length - a.match.owned.length
      || b.post.like_count - a.post.like_count)
    .slice(0, limit);
};
