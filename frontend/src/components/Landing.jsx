import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Boxes, ChefHat, ReceiptText, Search, Sprout, Wallet } from 'lucide-react';

import { getPosts } from '../api/api';
import FoodIcon from './FoodIcon';
import PopularPosts from './PopularPosts';

// 비로그인 방문자에게 보여주는 소개 화면
const Landing = () => {
  const [posts, setPosts] = useState(null);

  useEffect(() => {
    getPosts().then(setPosts, () => setPosts([]));
  }, []);

  const authors = posts ? [...new Set(posts.map((post) => post.author_name))].slice(0, 3) : [];

  return (
    <div className="overflow-x-clip">
      {/* 히어로 */}
      <section className="relative mx-auto grid max-w-6xl items-center gap-14 px-5 pb-16 pt-12 sm:px-8 lg:grid-cols-[1.05fr_1fr] lg:pt-20">
        <div className="animate-fade-up">
          <span className="eyebrow">
            <Sprout size={14} className="text-caramel" />
            <span><b className="font-semibold text-caramel">영수증 한 장</b>이면 충분해요</span>
          </span>
          <h1 className="mt-6 text-[40px] font-extrabold leading-[1.15] sm:text-[54px]">
            냉장고 속 재료로<br />
            오늘 한 끼, <span className="relative whitespace-nowrap">
              <span className="relative z-10">든든하게</span>
              <span className="absolute inset-x-0 bottom-1.5 -z-0 h-3 rounded-full bg-honey/70 sm:h-4" aria-hidden="true" />
            </span>
          </h1>
          <p className="mt-6 max-w-md text-[17px] leading-relaxed text-muted">
            마트 영수증을 찍으면 식재료함이 알아서 정리되고,
            가진 재료로 만들 수 있는 자취생 레시피를 추천해 드려요.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to="/signup" className="btn btn-lg btn-primary">시작하기 <ArrowRight size={17} /></Link>
            <Link to="/community" className="btn btn-lg btn-secondary">레시피 둘러보기</Link>
          </div>

          {posts && posts.length > 0 && (
            <div className="mt-10 flex items-center gap-3">
              <div className="flex -space-x-2">
                {authors.map((name, i) => (
                  <span key={name} className={`flex h-9 w-9 items-center justify-center rounded-full border-2 border-cream text-xs font-bold ${['bg-honey text-on-honey', 'bg-peach text-ink', 'bg-butter text-ink'][i]}`}>
                    {name.slice(0, 1)}
                  </span>
                ))}
              </div>
              <div className="text-sm">
                <p className="font-semibold text-ink">자취생들의 이야기</p>
                <p className="text-muted">레시피와 꿀팁 {posts.length.toLocaleString()}개가 공유되고 있어요</p>
              </div>
            </div>
          )}
        </div>

        <HeroVisual />
      </section>

      {/* 사용 흐름 */}
      <section className="mx-auto max-w-6xl px-5 py-16 sm:px-8">
        <SectionHeading eyebrow="HOW IT WORKS" title="세 단계면 식재료 관리 끝" />
        <ol className="mt-10 grid gap-5 md:grid-cols-3">
          <Step no="01" icon={ReceiptText} tone="bg-peach-soft text-terra" title="영수증 찍기" desc="마트 영수증을 올리면 OCR이 품목과 가격을 읽어요. 영양 정보도 함께 매칭돼요." />
          <Step no="02" icon={Boxes} tone="bg-butter text-caramel" title="식재료함 정리" desc="채소·육류·유제품처럼 종류별로 자동 분류돼요. 수량과 가격도 언제든 고칠 수 있어요." />
          <Step no="03" icon={ChefHat} tone="bg-honey/50 text-ink" title="레시피 추천" desc="가진 재료와 겹치는 자취생 레시피를 찾아 드려요. 예산으로도 골라볼 수 있어요." />
        </ol>
      </section>

      {/* 인기 레시피 */}
      <section className="mx-auto max-w-6xl px-5 py-16 sm:px-8">
        <div className="flex items-end justify-between gap-4">
          <SectionHeading eyebrow="TRENDING" title="지금 인기 있는 레시피" />
          <Link to="/community" className="btn btn-ghost shrink-0">전체 보기 <ArrowRight size={16} /></Link>
        </div>
        <div className="mt-8"><PopularPosts limit={4} /></div>
      </section>

      {/* 마무리 CTA */}
      <section className="mx-auto max-w-6xl px-5 sm:px-8">
        <div className="relative overflow-hidden rounded-[32px] bg-espresso px-8 py-12 text-white sm:px-14">
          <div className="absolute -right-16 -top-24 h-72 w-72 rounded-full border-[36px] border-white/5" aria-hidden="true" />
          <div className="relative flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
            <div>
              <h2 className="text-2xl font-bold text-white sm:text-3xl">혼자 사는 식탁도 정리되면 든든해요</h2>
              <p className="mt-2 text-white/65">가입하고 첫 영수증을 올려보세요. 1분이면 충분해요.</p>
            </div>
            <Link to="/signup" className="btn btn-lg shrink-0 bg-honey text-on-honey hover:bg-paper hover:text-ink">시작하기 <ArrowRight size={17} /></Link>
          </div>
        </div>
      </section>
    </div>
  );
};

const SectionHeading = ({ eyebrow, title }) => (
  <div>
    <p className="text-xs font-semibold tracking-[0.18em] text-caramel">{eyebrow}</p>
    <h2 className="mt-2 text-3xl font-bold sm:text-[34px]">{title}</h2>
  </div>
);

const Step = ({ no, icon: Icon, tone, title, desc }) => (
  <li className="card p-7">
    <div className="flex items-center justify-between">
      <span className={`flex h-12 w-12 items-center justify-center rounded-2xl ${tone}`}><Icon size={22} /></span>
      <span className="text-sm font-semibold text-muted/60">{no}</span>
    </div>
    <h3 className="mt-6 text-lg font-bold">{title}</h3>
    <p className="mt-2 text-sm leading-relaxed text-muted">{desc}</p>
  </li>
);

// 앱 화면을 닮은 일러스트 (실제 데이터가 아닌 소개용 예시)
const HeroVisual = () => (
  <div className="relative mx-auto w-full max-w-[460px] animate-fade-up [animation-delay:120ms]" aria-hidden="true">
    <div className="absolute left-1/2 top-1/2 h-[520px] w-[520px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-line" />
    <div className="absolute left-1/2 top-1/2 h-[380px] w-[380px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-line bg-cream-deep/40" />

    {/* 휴대폰 */}
    <div className="relative mx-auto w-[280px] rounded-[42px] border border-line bg-paper p-3 shadow-lift">
      <div className="rounded-[32px] bg-cream/70 p-4">
        <div className="flex items-center justify-between text-[10px] font-semibold text-ink"><span>9:41</span><span>●●●</span></div>
        <div className="mt-4 flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-honey text-xs font-bold text-on-honey">자</span>
          <span className="text-xs font-semibold text-ink">자취생님, 안녕하세요</span>
        </div>
        <p className="mt-3 text-lg font-bold leading-snug text-ink">오늘은 뭐 해먹을까요?</p>
        <div className="mt-3 flex items-center gap-2 rounded-full border border-line bg-paper px-3 py-2 text-[11px] text-muted">
          <Search size={12} /> 재료나 레시피 검색
        </div>
        <div className="mt-4 grid grid-cols-4 gap-2">
          {[['vegetable', '채소'], ['meat', '육류'], ['dairy', '달걀'], ['grain', '곡류']].map(([key, label]) => (
            <div key={key} className="flex flex-col items-center gap-1 rounded-2xl bg-paper py-2.5">
              {/* 이름을 함께 넘겨야 '달걀' 칸이 유제품 대표 아이콘(🥛) 대신 🥚로 보인다. */}
              <FoodIcon names={[label]} category={key} size={22} />
              <span className="text-[10px] font-medium text-ink">{label}</span>
            </div>
          ))}
        </div>
        <p className="mt-4 text-xs font-bold text-ink">내 재료로 만들 수 있어요</p>
        <div className="mt-2 grid grid-cols-2 gap-2">
          <MiniRecipe title="대파 달걀볶음밥" tone="bg-peach" match="3/3" />
          <MiniRecipe title="두부 된장찌개" tone="bg-butter" match="4/5" />
        </div>
      </div>
    </div>

    {/* 떠 있는 카드들 */}
    <div className="absolute -left-6 bottom-[78px] w-48 rounded-2xl border border-line bg-paper p-3 shadow-lift sm:-left-14">
      <div className="flex items-center gap-2.5">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-peach-soft text-terra"><ReceiptText size={17} /></span>
        <div>
          <p className="text-xs font-bold text-ink">영수증 분석 완료</p>
          <p className="text-[10px] text-muted">품목 12개 · 32,400원</p>
        </div>
      </div>
    </div>
    <div className="absolute -right-8 top-8 hidden w-32 rounded-2xl bg-peach p-3.5 shadow-lift sm:block">
      <Wallet size={17} className="text-ink" />
      <p className="mt-3 text-[11px] text-ink/70">예산 레시피</p>
      <p className="text-lg font-bold text-ink">5,000원</p>
    </div>
    <div className="absolute -right-10 bottom-20 hidden w-32 rounded-2xl bg-honey p-3.5 text-on-honey shadow-lift sm:block">
      <Boxes size={17} />
      <p className="mt-3 text-[11px] opacity-70">보유 식재료</p>
      <p className="text-lg font-bold">18종</p>
    </div>
  </div>
);

const MiniRecipe = ({ title, tone, match }) => (
  <div className="overflow-hidden rounded-2xl bg-paper">
    <div className={`flex h-16 items-center justify-center ${tone}`}><ChefHat size={20} className="text-ink/60" /></div>
    <div className="p-2">
      <p className="truncate text-[10px] font-semibold text-ink">{title}</p>
      <p className="text-[9px] text-caramel">보유 재료 {match}</p>
    </div>
  </div>
);

export default Landing;
