import { useEffect, useState } from 'react';
import {
  Search,
  Edit3,
  MessageCircle,
  ThumbsUp,
  Flame,
  Loader2,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';

import { getPosts, createPost } from '../api/api';
import { useAuthGuard } from '../hooks/useAuthGuard';
import WritePostModal from '../components/WritePostModal';

const formatPostDate = (value) => {
  if (!value) return '—';

  const date = new Date(value.replace(' ', 'T'));

  if (Number.isNaN(date.getTime())) return '—';

  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');

  return `${date.getFullYear()}.${month}.${day}`;
};

const CommunityBoard = () => {
  const navigate = useNavigate();
  const requireLogin = useAuthGuard();

  const [activeTab, setActiveTab] = useState('전체');
  const [searchQuery, setSearchQuery] = useState('');

  const [posts, setPosts] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showWriteModal, setShowWriteModal] = useState(false);

  const tabs = [
    '전체',
    '비건식',
    '다이어트',
    '맛',
    '가성비',
    '자유게시판',
  ];

  // 게시글 목록 불러오기
  useEffect(() => {
    const loadPosts = async () => {
      try {
        const data = await getPosts();
        setPosts(Array.isArray(data) ? data : []);
      } catch (err) {
        console.error('게시글 로딩 실패:', err);
        setPosts([]);
      } finally {
        setIsLoading(false);
      }
    };

    loadPosts();
  }, []);

  // 검색어 + 카테고리 필터
  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredPosts = posts.filter((post) => {
    const categoryName = post.category_name ?? '';
    const title = post.title ?? '';
    const authorName = post.author_name ?? '';

    const matchTab =
      activeTab === '전체' || categoryName === activeTab;

    const matchSearch =
      !normalizedQuery ||
      title.toLowerCase().includes(normalizedQuery) ||
      authorName.toLowerCase().includes(normalizedQuery);

    return matchTab && matchSearch;
  });

  const handlePostClick = (postId) => {
    navigate(`/community/${postId}`);
    window.scrollTo(0, 0);
  };

  // 글 작성
  const handleSavePost = async ({
    category,
    title,
    content,
    ingredients,
    recipe_price,
    calories,
    image_url,
  }) => {
    const newPost = await createPost({
      category_name: category,
      title,
      content,
      ingredients,
      recipe_price,
      calories,
      image_url,
    });

    setPosts((prev) => [newPost, ...prev]);
  };

  const getCategoryClassName = (categoryName) => {
    if (categoryName === '비건식') {
      return 'bg-green-100 text-green-600';
    }

    if (categoryName === '다이어트') {
      return 'bg-blue-100 text-blue-600';
    }

    if (categoryName === '맛') {
      return 'bg-red-100 text-red-600';
    }

    if (categoryName === '가성비') {
      return 'bg-orange-100 text-orange-600';
    }

    return 'bg-gray-100 text-gray-600';
  };

  return (
    <div className="bg-white p-4 sm:p-6 lg:p-10 rounded-[32px] sm:rounded-[50px] shadow-sm border border-orange-100 w-full min-w-0 min-h-[600px] flex flex-col relative">
      {/* 제목 */}
      <div className="mb-8">
        <h2 className="text-4xl font-extrabold text-[#5D4037] mb-2">
          커뮤니티
        </h2>

        <p className="text-gray-500 font-medium">
          자취생들의 꿀팁과 레시피를 공유해보세요!
        </p>
      </div>

      {/* 카테고리 / 검색 / 글쓰기 */}
      <div className="flex flex-col xl:flex-row justify-between items-center mb-6 gap-4">
        <div className="flex gap-2 overflow-x-auto w-full xl:w-auto pb-2 xl:pb-0 scrollbar-hide">
          {tabs.map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setActiveTab(tab)}
              className={`px-5 py-2.5 rounded-full font-bold text-sm transition-all duration-200 whitespace-nowrap ${
                activeTab === tab
                  ? 'bg-[#FBC02D] text-white shadow-md'
                  : 'bg-gray-100 text-gray-500 hover:bg-orange-50 hover:text-orange-400'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-3 w-full xl:w-auto">
          <div className="relative flex-grow xl:flex-grow-0">
            <input
              type="text"
              placeholder="게시글 검색..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full xl:w-48 pl-10 pr-4 py-2.5 bg-gray-50 border border-gray-200 rounded-full text-sm outline-none focus:border-orange-300 focus:bg-white transition-colors"
            />

            <Search
              size={18}
              className="absolute left-3.5 top-3 text-gray-400"
            />
          </div>

          <button
            type="button"
            onClick={() => {
              if (requireLogin()) {
                setShowWriteModal(true);
              }
            }}
            className="flex items-center gap-2 bg-[#A1887F] hover:bg-[#8D6E63] text-white px-5 py-2.5 rounded-full font-bold text-sm shadow-md transition-colors shrink-0"
          >
            <Edit3 size={18} />

            <span className="hidden sm:inline">
              글쓰기
            </span>
          </button>
        </div>
      </div>

      {/* 게시글 목록 */}
      <div className="w-full min-w-0">
        <p className="mb-2 text-xs text-gray-500 lg:hidden">
          좌우로 스크롤하면 게시글 정보를 모두 볼 수 있어요.
        </p>

        <div
          className="overflow-x-auto rounded-xl focus-visible:outline-2 focus-visible:outline-orange-400"
          role="region"
          aria-label="커뮤니티 게시글 목록"
          tabIndex={0}
        >
          <table className="w-full min-w-[800px] table-fixed text-sm">
            <caption className="sr-only">
              분류, 제목, 작성자, 날짜, 조회, 좋아요, 댓글이 포함된 게시글 목록
            </caption>

            <colgroup>
              <col className="w-24" />
              <col />
              <col className="w-28" />
              <col className="w-28" />
              <col className="w-20" />
              <col className="w-20" />
              <col className="w-20" />
            </colgroup>

            <thead>
              <tr className="border-b-2 border-orange-100 text-gray-500">
                <th
                  scope="col"
                  className="px-2 py-3 text-center"
                >
                  분류
                </th>

                <th
                  scope="col"
                  className="px-4 py-3 text-left"
                >
                  제목
                </th>

                <th
                  scope="col"
                  className="px-2 py-3 text-center"
                >
                  작성자
                </th>

                <th
                  scope="col"
                  className="px-2 py-3 text-center"
                >
                  날짜
                </th>

                <th
                  scope="col"
                  className="px-2 py-3 text-center"
                >
                  조회
                </th>

                <th
                  scope="col"
                  className="px-2 py-3 text-center"
                >
                  좋아요
                </th>

                <th
                  scope="col"
                  className="px-2 py-3 text-center"
                >
                  댓글
                </th>
              </tr>
            </thead>

            <tbody>
              {!isLoading &&
                filteredPosts.map((post) => (
                  <tr
                    key={post.post_id}
                    onClick={() =>
                      handlePostClick(post.post_id)
                    }
                    className="group border-b border-gray-100 hover:bg-[#FFF9E7] focus-within:bg-[#FFF9E7] transition-colors cursor-pointer"
                  >
                    {/* 분류 */}
                    <td className="px-2 py-4 text-center">
                      <span
                        className={`whitespace-nowrap text-xs font-bold px-2.5 py-1 rounded-md ${getCategoryClassName(
                          post.category_name
                        )}`}
                      >
                        {post.category_name ?? '기타'}
                      </span>
                    </td>

                    {/* 제목 */}
                    <td className="px-4 py-4">
                      <div className="flex min-w-0 items-center gap-2">
                        <button
                          type="button"
                          onClick={(event) => {
                            event.stopPropagation();
                            handlePostClick(post.post_id);
                          }}
                          className="min-w-0 truncate text-left font-bold text-gray-800 group-hover:text-orange-600 focus-visible:outline-2 focus-visible:outline-orange-400"
                          title={post.title}
                        >
                          {post.title}
                        </button>

                        {post.is_hot && (
                          <Flame
                            size={16}
                            aria-label="인기글"
                            className="text-red-500 fill-red-500 shrink-0"
                          />
                        )}
                      </div>
                    </td>

                    {/* 작성자 */}
                    <td className="px-2 py-4 text-center font-medium text-gray-600">
                      <span
                        className="block truncate"
                        title={post.author_name}
                      >
                        {post.author_name ?? '—'}
                      </span>
                    </td>

                    {/* 날짜 */}
                    <td className="px-2 py-4 text-center whitespace-nowrap tabular-nums text-gray-500">
                      {formatPostDate(post.created_at)}
                    </td>

                    {/* 조회 */}
                    <td className="px-2 py-4 text-center tabular-nums text-gray-500">
                      {post.view_count ?? 0}
                    </td>

                    {/* 좋아요 */}
                    <td className="px-2 py-4 text-center tabular-nums text-gray-500">
                      <span className="inline-flex items-center gap-1">
                        <ThumbsUp
                          size={14}
                          aria-hidden="true"
                          className="shrink-0"
                        />

                        {post.like_count ?? 0}
                      </span>
                    </td>

                    {/* 댓글 */}
                    <td className="px-2 py-4 text-center tabular-nums text-gray-500">
                      <span className="inline-flex items-center gap-1">
                        <MessageCircle
                          size={14}
                          aria-hidden="true"
                          className="shrink-0"
                        />

                        {post.comment_count ?? 0}
                      </span>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>

        {/* 로딩 */}
        {isLoading && (
          <div
            className="py-20 flex flex-col items-center text-gray-400"
            role="status"
          >
            <Loader2
              size={40}
              className="animate-spin mb-4 text-orange-300"
            />

            <p className="font-bold text-sm">
              게시글을 불러오는 중...
            </p>
          </div>
        )}

        {/* 검색 결과 없음 */}
        {!isLoading && filteredPosts.length === 0 && (
          <div className="py-20 flex flex-col items-center text-gray-400">
            <Search
              size={48}
              className="mb-4 opacity-50"
            />

            <p className="font-bold text-lg text-gray-500 mb-1">
              앗, 결과가 없어요!
            </p>

            <p className="text-sm">
              다른 검색어를 입력하거나 탭을 변경해 보세요.
            </p>
          </div>
        )}
      </div>

      {/* 글 작성 모달 */}
      {showWriteModal && (
        <WritePostModal
          onClose={() => setShowWriteModal(false)}
          onSave={handleSavePost}
        />
      )}
    </div>
  );
};

export default CommunityBoard;