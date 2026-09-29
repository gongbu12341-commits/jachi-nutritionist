// 게시판 분류 목록과 분류별 배지 색. 목록·상세·글쓰기가 같은 값을 쓴다.
export const POST_CATEGORIES = ['비건식', '다이어트', '맛', '가성비', '자유게시판'];
export const FREE_BOARD = '자유게시판';

export const POST_CATEGORY_STYLE = {
  비건식: 'bg-butter text-caramel',
  다이어트: 'bg-tile-drink text-caramel-dark',
  맛: 'bg-peach-soft text-terra',
  가성비: 'bg-honey/60 text-on-honey dark:bg-honey',
  자유게시판: 'bg-cream-deep text-muted',
};

export const getPostCategoryStyle = (name) => POST_CATEGORY_STYLE[name] ?? POST_CATEGORY_STYLE[FREE_BOARD];

export const formatPostDate = (value) => {
  if (!value) return '—';
  const date = new Date(String(value).replace(' ', 'T'));
  if (Number.isNaN(date.getTime())) return '—';
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}.${month}.${day}`;
};
