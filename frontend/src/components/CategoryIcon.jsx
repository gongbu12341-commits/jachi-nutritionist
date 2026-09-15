import {
  Apple,
  Beef,
  Cherry,
  CupSoda,
  Egg,
  Fish,
  Grape,
  LeafyGreen,
  Milk,
  Package,
  ShoppingBasket,
  Wheat,
} from 'lucide-react';

import { CATEGORY_STYLE } from '../utils/foodCategories';

const CategoryIcon = ({ category }) => {
  const style = CATEGORY_STYLE[category] ?? CATEGORY_STYLE.other;
  const commonProps = { size: 40, strokeWidth: 1.8, className: style.icon };

  if (category === 'fruit') {
    return (
      <span className={`relative block h-12 w-14 ${style.icon}`} role="img" aria-label="과일 바구니">
        <Apple className="absolute left-1 top-0" size={20} strokeWidth={2} />
        <Grape className="absolute left-[18px] top-0" size={19} strokeWidth={2} />
        <Cherry className="absolute right-1 top-0" size={18} strokeWidth={2} />
        <ShoppingBasket className="absolute bottom-0 left-1/2 -translate-x-1/2" size={43} strokeWidth={1.8} />
      </span>
    );
  }

  if (category === 'dairy') {
    return (
      <span className={`flex items-end justify-center -space-x-1 ${style.icon}`} role="img" aria-label="유제품과 달걀">
        <Milk size={38} strokeWidth={1.8} />
        <Egg size={27} strokeWidth={1.9} className="mb-0.5 fill-white" />
      </span>
    );
  }

  const Icon = {
    vegetable: LeafyGreen,
    meat: Beef,
    seafood: Fish,
    grain: Wheat,
    drink: CupSoda,
    other: Package,
  }[category] ?? Package;

  return <Icon {...commonProps} aria-label={`${style.label} 아이콘`} />;
};

export default CategoryIcon;
