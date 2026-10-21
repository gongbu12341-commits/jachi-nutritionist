// 식재료함 화면에서 같은 재료를 한 카드로 묶는다. 저장된 기록은 그대로 두고 보여 줄 때만 묶는다.
//
// 같은 분류이면서 아래 중 하나에 해당하면 같은 재료로 본다.
// - 식품 사전에서 같은 항목으로 매칭됨
// - 용량·괄호·띄어쓰기를 뗀 이름이 같거나, 한쪽 이름이 다른 쪽 이름으로 끝남
//   ('서울우유' ↔ '우유', '한돈 삼겹살' ↔ '삼겹살')
import { getFoodCategory } from './foodCategories';
import { getInventoryItemName } from './utils';

const AMOUNT_RE = /\d+(?:\.\d+)?\s*(?:kg|mg|ml|g|l|개입|봉지|구|입|개|봉|팩|병|망|단|모|캔|통|포기|마리|근|판|박스|줄)(?![a-z])/gi;

// 카드에 보여 줄 이름: 괄호와 용량 표기만 뗀다. ('양파 1.5kg' → '양파')
const displayBaseName = (name) => name.replace(/\([^)]*\)/g, ' ').replace(AMOUNT_RE, ' ').replace(/\s+/g, ' ').trim() || name;

// 비교용 이름: 띄어쓰기와 기호까지 뗀다.
const compareKey = (name) => displayBaseName(name).toLowerCase().replace(/[^0-9a-z가-힣]/g, '');

const isSameFood = (a, b) => {
  if (a.category !== b.category) return false;
  if (a.item.food_id != null && a.item.food_id === b.item.food_id) return true;
  const [short, long] = a.key.length <= b.key.length ? [a.key, b.key] : [b.key, a.key];
  return short.length >= 2 && long.endsWith(short);
};

const priceOf = (item) => Number(item.total_price ?? item.price ?? 0);

export const groupInventoryItems = (items) => {
  const entries = items.map((item) => ({
    item,
    name: getInventoryItemName(item),
    key: compareKey(getInventoryItemName(item)),
    category: getFoodCategory(item),
  }));

  // 묶음끼리 이어지는 경우('우유'가 '서울우유'·'매일우유'를 잇는 경우)도 한 묶음이 되도록 union-find로 합친다.
  const parent = entries.map((_, i) => i);
  const find = (i) => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  for (let i = 0; i < entries.length; i += 1) {
    for (let j = i + 1; j < entries.length; j += 1) {
      if (isSameFood(entries[i], entries[j])) parent[find(j)] = find(i);
    }
  }

  const byRoot = new Map();
  entries.forEach((entry, i) => {
    const root = find(i);
    if (!byRoot.has(root)) byRoot.set(root, []);
    byRoot.get(root).push(entry);
  });

  return [...byRoot.values()].map((members) => {
    const groupItems = members
      .map((m) => m.item)
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
    const shortest = members.reduce((best, m) => (m.key.length < best.key.length ? m : best));
    const units = new Set(groupItems.map((item) => item.unit ?? '개'));
    const quantity = units.size === 1
      ? `${groupItems.reduce((sum, item) => sum + Number(item.quantity ?? 1), 0)}${[...units][0]}`
      : `${groupItems.length}건`;
    return {
      id: groupItems.map((item) => item.id).join('-'),
      // 하나뿐이면 상품명을 그대로, 여럿이면 가장 짧은 기본 이름('서울우유'·'우유' → '우유')을 보여 준다.
      name: members.length === 1 ? members[0].name : displayBaseName(shortest.name),
      items: groupItems,
      // 아이콘·영양 정보는 사전에 매칭된 기록을 먼저 쓴다.
      main: groupItems.find((item) => item.calories != null) ?? groupItems[0],
      category: members[0].category,
      quantity,
      totalPrice: groupItems.reduce((sum, item) => sum + priceOf(item), 0),
      latestAt: new Date(groupItems[0].created_at).getTime(),
    };
  });
};
