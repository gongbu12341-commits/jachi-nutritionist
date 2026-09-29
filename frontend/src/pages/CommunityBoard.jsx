import { useEffect, useMemo, useState } from 'react';
import {
  Link,
  useNavigate,
  useSearchParams,
} from 'react-router-dom';
import {
  ArrowRight,
  PenLine,
  Search,
  SlidersHorizontal,
} from 'lucide-react';

import {
  getPosts,
  getCurrentUser,
  getInventoryList,
} from '../api/api';
import { useAuthGuard } from '../hooks/useAuthGuard';
import RecipeCard from '../components/RecipeCard';
import LevelBadge from '../components/LevelBadge';
import { CardGridSkeleton } from '../components/PopularPosts';
import {
  POST_CATEGORIES,
  getPostCategoryStyle,
} from '../utils/postCategories';
import {
  buildPantryNames,
  matchRecipe,
} from '../utils/recipeMatch';

const TABS = ['전체', ...POST_CATEGORIES];

const SORTS = [
  { key: 'latest', label: '최신순' },
  { key: 'popular', label: '좋아요순' },
  { key: 'rating', label: '별점순' },
  {
    key: 'match',
    label: '보유 재료순',
    needsPantry: true,
  },
];

const BUDGETS = [
  { value: 0, label: '제한 없음' },
  { value: 3000, label: '3,000원 이하' },
  { value: 5000, label: '5,000원 이하' },
  { value: 10000, label: '10,000원 이하' },
  { value: 20000, label: '20,000원 이하' },
];

const CommunityBoard = () => {
  const requireLogin = useAuthGuard();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const isLoggedIn = Boolean(getCurrentUser());

  const [activeTab, setActiveTab] = useState('전체');
  const [searchQuery, setSearchQuery] = useState('');

  const [sort, setSort] = useState(
    searchParams.get('mine') ? 'match' : 'latest',
  );

  const [maxBudget, setMaxBudget] = useState(0);

  const [onlyMine, setOnlyMine] = useState(
    Boolean(searchParams.get('mine')),
  );

  const [showFilters, setShowFilters] = useState(false);

  const [posts, setPosts] = useState([]);
  const [pantry, setPantry] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  // 게시글 목록 불러오기
  // 로그인 상태라면 식재료함도 함께 불러온다.
  useEffect(() => {
    const loadPosts = async () => {
      try {
        const data = await getPosts();

        setPosts(
          Array.isArray(data) ? data : [],
        );
      } catch (err) {
        console.error(
          '게시글 로딩 실패:',
          err,
        );

        setPosts([]);
      } finally {
        setIsLoading(false);
      }
    };

    loadPosts();

    if (isLoggedIn) {
      getInventoryList().then(
        (data) => {
          setPantry(
            Array.isArray(data?.items)
              ? data.items
              : [],
          );
        },
        (err) => {
          console.error(
            '식재료 목록 로딩 실패:',
            err,
          );
        },
      );
    }
  }, [isLoggedIn]);

  const pantryNames = useMemo(
    () => buildPantryNames(pantry),
    [pantry],
  );

  const hasPantry =
    pantryNames.length > 0;

  // 식재료함이 비어 있으면
  // 보유 재료순 대신 최신순 사용
  const effectiveSort =
    sort === 'match' && !hasPantry
      ? 'latest'
      : sort;

  // 검색 / 카테고리 / 예산 / 재료 필터
  const filteredPosts = useMemo(() => {
    const normalizedQuery =
      searchQuery.trim().toLowerCase();

    return posts
      .map((post) => {
        const match =
          hasPantry &&
          post.ingredients?.length
            ? matchRecipe(
                post,
                pantryNames,
              )
            : null;

        return {
          post,
          match,
        };
      })
      .filter(({ post, match }) => {
        const title =
          post.title ?? '';

        const authorName =
          post.author_name ?? '';

        const ingredients =
          Array.isArray(post.ingredients)
            ? post.ingredients
            : [];

        const matchTab =
          activeTab === '전체' ||
          post.category_name ===
            activeTab;

        const matchSearch =
          !normalizedQuery ||
          title
            .toLowerCase()
            .includes(
              normalizedQuery,
            ) ||
          authorName
            .toLowerCase()
            .includes(
              normalizedQuery,
            ) ||
          ingredients.some((item) =>
            String(item)
              .toLowerCase()
              .includes(
                normalizedQuery,
              ),
          );

        const matchBudget =
          !maxBudget ||
          (post.recipe_price != null &&
            Number(
              post.recipe_price,
            ) <= maxBudget);

        const matchMine =
          !onlyMine ||
          Boolean(
            match &&
              match.owned
                ?.length > 0,
          );

        return (
          matchTab &&
          matchSearch &&
          matchBudget &&
          matchMine
        );
      })
      .sort((a, b) => {
        if (
          effectiveSort ===
          'popular'
        ) {
          return (
            (b.post.like_count ??
              0) -
            (a.post.like_count ??
              0)
          );
        }

        if (
          effectiveSort ===
          'rating'
        ) {
          return (
            (b.post.avg_star ??
              0) -
            (a.post.avg_star ??
              0)
          );
        }

        if (
          effectiveSort ===
          'match'
        ) {
          return (
            (b.match?.ratio ??
              0) -
              (a.match?.ratio ??
                0) ||
            (b.match?.owned
              ?.length ?? 0) -
              (a.match?.owned
                ?.length ?? 0)
          );
        }

        const aDate =
          a.post.created_at
            ? new Date(
                a.post.created_at.replace(
                  ' ',
                  'T',
                ),
              ).getTime()
            : 0;

        const bDate =
          b.post.created_at
            ? new Date(
                b.post.created_at.replace(
                  ' ',
                  'T',
                ),
              ).getTime()
            : 0;

        return bDate - aDate;
      });
  }, [
    posts,
    activeTab,
    searchQuery,
    maxBudget,
    onlyMine,
    effectiveSort,
    hasPantry,
    pantryNames,
  ]);

  // 좋아요가 가장 많은 글
  // 이미지가 있는 글 우선
  const featured = useMemo(() => {
    const ranked = [
      ...posts,
    ].sort(
      (a, b) =>
        (b.like_count ?? 0) -
          (a.like_count ??
            0) ||
        (b.avg_star ?? 0) -
          (a.avg_star ??
            0),
    );

    return (
      ranked.find(
        (post) =>
          post.image_url,
      ) ??
      ranked[0] ??
      null
    );
  }, [posts]);

  const openWrite = () => {
    if (requireLogin()) {
      navigate('/community/new');
    }
  };

  const activeFilterCount =
    Number(
      activeTab !== '전체',
    ) +
    Number(Boolean(maxBudget)) +
    Number(onlyMine);

  return (
    <div className="mx-auto max-w-6xl animate-fade-up px-5 pb-8 pt-10 sm:px-8">
      <FeaturedBanner
        post={featured}
        isLoading={isLoading}
      />

      <div className="mt-10 grid gap-8 lg:grid-cols-[240px_1fr]">
        {/* 왼쪽 필터 */}
        <aside className="lg:sticky lg:top-28 lg:self-start">
          {/* 모바일 필터 버튼 */}
          <div className="flex gap-2 lg:hidden">
            <button
              type="button"
              onClick={() =>
                setShowFilters(
                  (value) =>
                    !value,
                )
              }
              aria-expanded={
                showFilters
              }
              className="btn btn-secondary flex-1 rounded-2xl"
            >
              <SlidersHorizontal
                size={16}
              />

              필터

              {activeFilterCount >
                0 && (
                <span className="rounded-full bg-espresso px-1.5 text-[11px] text-white">
                  {
                    activeFilterCount
                  }
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={openWrite}
              className="btn btn-primary rounded-2xl"
            >
              <PenLine size={16} />
              글쓰기
            </button>
          </div>

          <div
            className={`${
              showFilters
                ? 'mt-3 block'
                : 'hidden'
            } card space-y-6 p-5 lg:mt-0 lg:block`}
          >
            {/* 검색 */}
            <label className="relative block">
              <Search
                size={16}
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted"
              />

              <input
                type="text"
                placeholder="제목·작성자·재료 검색"
                aria-label="게시글 검색"
                value={
                  searchQuery
                }
                onChange={(e) =>
                  setSearchQuery(
                    e.target
                      .value,
                  )
                }
                className="input py-2.5 pl-10 text-sm"
              />
            </label>

            {/* 카테고리 */}
            <FilterGroup title="분류">
              <div className="flex flex-wrap gap-1.5">
                {TABS.map(
                  (tab) => (
                    <button
                      key={
                        tab
                      }
                      type="button"
                      onClick={() =>
                        setActiveTab(
                          tab,
                        )
                      }
                      aria-pressed={
                        activeTab ===
                        tab
                      }
                      className={`rounded-full px-3 py-1.5 text-[13px] font-medium transition-colors ${
                        activeTab ===
                        tab
                          ? 'bg-espresso text-white'
                          : 'bg-cream text-muted hover:text-ink'
                      }`}
                    >
                      {
                        tab
                      }
                    </button>
                  ),
                )}
              </div>
            </FilterGroup>

            {/* 예산 */}
            <FilterGroup
              title="예산"
              htmlFor="filter-budget"
            >
              <select
                id="filter-budget"
                value={
                  maxBudget
                }
                onChange={(e) =>
                  setMaxBudget(
                    Number(
                      e.target
                        .value,
                    ),
                  )
                }
                className="input py-2.5 text-sm"
              >
                {BUDGETS.map(
                  (budget) => (
                    <option
                      key={
                        budget.value
                      }
                      value={
                        budget.value
                      }
                    >
                      {
                        budget.label
                      }
                    </option>
                  ),
                )}
              </select>
            </FilterGroup>

            {/* 정렬 */}
            <FilterGroup
              title="정렬"
              htmlFor="filter-sort"
            >
              <select
                id="filter-sort"
                value={
                  effectiveSort
                }
                onChange={(e) =>
                  setSort(
                    e.target
                      .value,
                  )
                }
                className="input py-2.5 text-sm"
              >
                {SORTS.filter(
                  (item) =>
                    !item.needsPantry ||
                    hasPantry,
                ).map(
                  (item) => (
                    <option
                      key={
                        item.key
                      }
                      value={
                        item.key
                      }
                    >
                      {
                        item.label
                      }
                    </option>
                  ),
                )}
              </select>
            </FilterGroup>

            {/* 내 보유 재료 */}
            {hasPantry && (
              <label className="flex cursor-pointer items-center justify-between gap-3 rounded-2xl bg-butter/70 px-4 py-3">
                <span className="text-sm font-medium text-caramel">
                  내 재료로 만들 수
                  있는 글만
                </span>

                <input
                  type="checkbox"
                  checked={
                    onlyMine
                  }
                  onChange={(e) =>
                    setOnlyMine(
                      e.target
                        .checked,
                    )
                  }
                  className="h-4 w-4 accent-caramel"
                />
              </label>
            )}

            {/* PC 글쓰기 */}
            <button
              type="button"
              onClick={
                openWrite
              }
              className="btn btn-primary hidden w-full rounded-2xl py-3 lg:inline-flex"
            >
              <PenLine
                size={16}
              />
              글쓰기
            </button>
          </div>
        </aside>

        {/* 게시글 카드 */}
        <section
          aria-label="커뮤니티 게시글 목록"
          className="min-w-0"
        >
          <div className="mb-5 flex items-baseline justify-between">
            <h2 className="text-xl font-bold">
              {activeTab ===
              '전체'
                ? '모든 글'
                : activeTab}
            </h2>

            {!isLoading && (
              <span className="text-sm text-muted">
                {
                  filteredPosts.length
                }
                개
              </span>
            )}
          </div>

          {isLoading ? (
            <CardGridSkeleton
              count={6}
            />
          ) : filteredPosts.length ===
            0 ? (
            <div className="flex flex-col items-center rounded-3xl border border-dashed border-line py-20 text-center">
              <Search
                size={32}
                strokeWidth={1.5}
                className="mb-3 text-muted/50"
              />

              <p className="font-semibold text-ink">
                조건에 맞는 글이
                없어요
              </p>

              <p className="mt-1 text-sm text-muted">
                다른 검색어를
                입력하거나 필터를
                바꿔 보세요.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {filteredPosts.map(
                ({
                  post,
                  match,
                }) => (
                  <RecipeCard
                    key={
                      post.post_id
                    }
                    post={post}
                    match={
                      match
                    }
                  />
                ),
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};

const FilterGroup = ({
  title,
  htmlFor,
  children,
}) => (
  <div>
    {htmlFor ? (
      <label
        htmlFor={htmlFor}
        className="field-label"
      >
        {title}
      </label>
    ) : (
      <p className="field-label">
        {title}
      </p>
    )}

    {children}
  </div>
);

const FeaturedBanner = ({
  post,
  isLoading,
}) => (
  <section className="relative overflow-hidden rounded-[32px] bg-espresso text-white">
    {post?.image_url && (
      <img
        src={post.image_url}
        alt=""
        className="absolute inset-0 h-full w-full object-cover opacity-30 blur-[2px]"
      />
    )}

    <div
      className="absolute inset-0 bg-gradient-to-r from-espresso via-espresso/85 to-espresso/40"
      aria-hidden="true"
    />

    <div className="relative grid items-center gap-8 p-7 sm:p-10 md:grid-cols-[1fr_auto]">
      <div>
        <p className="text-xs font-semibold tracking-[0.18em] text-honey">
          COMMUNITY
        </p>

        <h1 className="mt-2 text-3xl font-bold text-white sm:text-4xl">
          자취생 레시피 & 이야기
        </h1>

        <p className="mt-2 max-w-md text-white/65">
          서로의 한 끼를 나누고,
          꿀팁을 모으는 곳이에요.
        </p>
      </div>

      {isLoading ? (
        <div className="h-44 w-full animate-pulse rounded-3xl bg-white/10 md:w-[420px]" />
      ) : (
        post && (
          <Link
            to={`/community/${post.post_id}`}
            className="group flex w-full gap-4 rounded-3xl bg-paper p-3 text-body shadow-lift md:w-[420px]"
          >
            <div className="h-36 w-32 shrink-0 overflow-hidden rounded-2xl bg-butter">
              {post.image_url && (
                <img
                  src={
                    post.image_url
                  }
                  alt=""
                  className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                />
              )}
            </div>

            <div className="flex min-w-0 flex-col py-1 pr-1">
              <span
                className={`self-start rounded-full px-2 py-0.5 text-[11px] font-semibold ${getPostCategoryStyle(
                  post.category_name,
                )}`}
              >
                이번 주 인기 ·{' '}
                {
                  post.category_name
                }
              </span>

              <p className="mt-2 line-clamp-2 font-bold leading-snug text-ink">
                {post.title}
              </p>

              <p className="mt-1 flex items-center gap-1.5 text-xs text-muted">
                <span className="truncate">By {post.author_name}</span>
                <LevelBadge level={post.author_level} />
              </p>

              <span className="mt-auto flex items-center gap-1 text-sm font-semibold text-caramel">
                레시피 보기

                <ArrowRight
                  size={15}
                  className="transition group-hover:translate-x-0.5"
                />
              </span>
            </div>
          </Link>
        )
      )}
    </div>
  </section>
);

export default CommunityBoard;