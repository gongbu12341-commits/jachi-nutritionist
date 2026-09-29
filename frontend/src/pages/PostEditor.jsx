import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { ArrowDown, ArrowLeft, ArrowUp, ImageIcon, Loader2, Plus, X } from 'lucide-react';

import { createPost, getCurrentUser, getPost, updatePost } from '../api/api';
import { useNotice } from '../context/NoticeContext';
import ToolIcon from '../components/ToolIcon';
import { FREE_BOARD, POST_CATEGORIES } from '../utils/postCategories';

const RECIPE_CATEGORIES = POST_CATEGORIES.filter((c) => c !== FREE_BOARD);

// 한글 조합 중 Enter는 무시한다.
const isComposing = (e) => e.nativeEvent.isComposing || e.keyCode === 229;

// 입력 줄마다 고정 key를 붙여야 줄을 지우거나 옮겨도 입력 중인 칸이 섞이지 않는다.
let rowSeq = 0;
const row = (fields) => ({ key: ++rowSeq, ...fields });

// 서버 게시글 → 폼 상태. 예전 글(recipe_detail 없음)은 재료 태그만 채우고 분량은 비워 둔다.
const toForm = (post) => {
  const detail = post?.recipe_detail;
  const items = detail?.ingredients?.length
    ? detail.ingredients.map((i) => row({ name: i.name, amount: i.amount ?? '' }))
    : (post?.ingredients ?? []).map((name) => row({ name, amount: '' }));
  return {
    category: post?.category_name ?? RECIPE_CATEGORIES[0],
    title: post?.title ?? '',
    content: post?.content ?? '',
    imageUrl: post?.image_url ?? '',
    cookTime: detail?.cook_time?.toString() ?? '',
    servings: detail?.servings?.toString() ?? '',
    price: post?.recipe_price?.toString() ?? '',
    calories: post?.calories?.toString() ?? '',
    items: items.length ? items : [row({ name: '', amount: '' })],
    steps: detail?.steps?.length ? detail.steps.map((text) => row({ text })) : [row({ text: '' })],
    tools: detail?.tools ?? [],
  };
};

const numberOrNull = (value) => (value === '' ? null : Number(value));

// 새 글 쓰기(/community/new)와 내 글 수정(/community/:id/edit)을 함께 처리한다.
const PostEditor = () => {
  const { id } = useParams();
  const isEdit = id !== undefined;
  const navigate = useNavigate();
  const location = useLocation();
  const { notify } = useNotice();

  const [form, setForm] = useState(() => (isEdit ? null : toForm(null)));
  const [loadError, setLoadError] = useState('');
  const [toolInput, setToolInput] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const savePending = useRef(false);

  // 수정 모드: 상세 화면에서 넘겨준 글이 있으면 그대로 쓰고, 없으면 서버에서 읽는다.
  useEffect(() => {
    if (!isEdit) return undefined;
    let cancelled = false;
    const accept = (post) => {
      if (cancelled) return;
      if (!post) { setLoadError('게시글을 찾을 수 없습니다.'); return; }
      if (post.user_id !== getCurrentUser()?.user_id) { setLoadError('본인이 작성한 글만 수정할 수 있어요.'); return; }
      setForm(toForm(post));
    };
    const passed = location.state?.post;
    if (passed && String(passed.post_id) === id) accept(passed);
    else getPost(id).then(accept, (err) => { if (!cancelled) setLoadError(err.message); });
    return () => { cancelled = true; };
  }, [id, isEdit, location.state]);

  if (loadError) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4">
        <p role="alert" className="text-muted">{loadError}</p>
        <button type="button" onClick={() => navigate(-1)} className="btn btn-primary">돌아가기</button>
      </div>
    );
  }
  if (!form) {
    return <div className="flex min-h-[60vh] items-center justify-center text-muted" role="status"><Loader2 className="animate-spin" /></div>;
  }

  const isRecipe = form.category !== FREE_BOARD;
  const set = (patch) => setForm((current) => ({ ...current, ...patch }));

  // --- 재료 줄 ---
  const updateItem = (key, patch) => set({ items: form.items.map((i) => (i.key === key ? { ...i, ...patch } : i)) });
  const addItem = () => { if (form.items.length < 30) set({ items: [...form.items, row({ name: '', amount: '' })] }); };
  const removeItem = (key) => set({ items: form.items.length > 1 ? form.items.filter((i) => i.key !== key) : [row({ name: '', amount: '' })] });

  // --- 조리 순서 ---
  const updateStep = (key, text) => set({ steps: form.steps.map((s) => (s.key === key ? { ...s, text } : s)) });
  const addStep = () => { if (form.steps.length < 30) set({ steps: [...form.steps, row({ text: '' })] }); };
  const removeStep = (key) => set({ steps: form.steps.length > 1 ? form.steps.filter((s) => s.key !== key) : [row({ text: '' })] });
  const moveStep = (index, delta) => {
    const next = [...form.steps];
    const target = index + delta;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    set({ steps: next });
  };

  // --- 도구 태그 ---
  const addTool = () => {
    const value = toolInput.trim();
    if (!value) return;
    if (value.length > 20) { notify('도구 이름은 20자 이하로 입력해주세요.'); return; }
    if (form.tools.length >= 15) { notify('도구는 최대 15개까지 넣을 수 있어요.'); return; }
    if (!form.tools.includes(value)) set({ tools: [...form.tools, value] });
    setToolInput('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (savePending.current) return;
    if (!form.title.trim()) { notify('제목을 입력해주세요.'); return; }
    if (!form.content.trim()) { notify(isRecipe ? '레시피 소개를 입력해주세요.' : '본문을 입력해주세요.'); return; }

    const items = form.items
      .map((i) => ({ name: i.name.trim(), amount: i.amount.trim() }))
      .filter((i) => i.name);
    const payload = {
      category_name: form.category,
      title: form.title.trim(),
      content: form.content.trim(),
      image_url: form.imageUrl.trim() || null,
      // 자유게시판이면 레시피 정보는 보내지 않는다. (서버도 한 번 더 비운다)
      ...(isRecipe ? {
        ingredients: items.length ? items.map((i) => i.name) : null,
        recipe_price: numberOrNull(form.price),
        calories: numberOrNull(form.calories),
        recipe_detail: {
          cook_time: numberOrNull(form.cookTime),
          servings: numberOrNull(form.servings),
          ingredients: items,
          steps: form.steps.map((s) => s.text.trim()).filter(Boolean),
          tools: form.tools,
        },
      } : {}),
    };

    savePending.current = true;
    setIsSaving(true);
    setSaveError('');
    try {
      const saved = isEdit ? await updatePost(id, payload) : await createPost(payload);
      // 저장한 글로 이동한다. 뒤로 가기로 폼에 돌아오지 않도록 기록을 바꾼다.
      navigate(`/community/${saved.post_id}`, { replace: true });
    } catch (err) {
      setSaveError(err.message);
    } finally {
      savePending.current = false;
      setIsSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="mx-auto max-w-6xl animate-fade-up px-5 pb-8 pt-8 sm:px-8">
      <div className="mb-6 flex items-center justify-between gap-3">
        <button type="button" onClick={() => navigate(-1)} className="btn btn-ghost -ml-3 px-3">
          <ArrowLeft size={18} /> {isEdit ? '수정 취소' : '돌아가기'}
        </button>
        <p className="text-sm font-semibold text-muted">{isEdit ? '글 수정하기' : '새 글 쓰기'}</p>
      </div>

      {/* 분류: 고르는 분류에 따라 아래 폼이 바뀐다 */}
      <fieldset className="card flex flex-col gap-4 p-5 sm:flex-row sm:items-center">
        <legend className="sr-only">분류</legend>
        <div className="flex flex-wrap items-center gap-2">
          <span className="mr-1 text-[13px] font-semibold text-muted">레시피</span>
          {RECIPE_CATEGORIES.map((c) => (
            <CategoryChip key={c} label={c} active={form.category === c} disabled={isSaving} onClick={() => set({ category: c })} />
          ))}
        </div>
        <span className="hidden h-6 w-px bg-line sm:block" aria-hidden="true" />
        <div className="flex items-center gap-2">
          <span className="mr-1 text-[13px] font-semibold text-muted">이야기</span>
          <CategoryChip label={FREE_BOARD} active={!isRecipe} disabled={isSaving} onClick={() => set({ category: FREE_BOARD })} />
        </div>
      </fieldset>

      {isRecipe ? (
        <div className="mt-8 grid gap-10 lg:grid-cols-[1fr_380px]">
          {/* 왼쪽: 제목 · 기본 정보 · 소개 · 도구 · 조리 순서 */}
          <div className="min-w-0 space-y-10">
            <div>
              <TitleInput value={form.title} disabled={isSaving} onChange={(title) => set({ title })} placeholder="레시피 이름 (예: 참치김치볶음밥)" />
              <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
                <MetaInput id="cook-time" label="조리 시간" unit="분" value={form.cookTime} max={1440} disabled={isSaving} onChange={(cookTime) => set({ cookTime })} />
                <MetaInput id="servings" label="인분" unit="인분" value={form.servings} min={1} max={20} disabled={isSaving} onChange={(servings) => set({ servings })} />
                <MetaInput id="price" label="예상 비용" unit="원" value={form.price} disabled={isSaving} onChange={(price) => set({ price })} />
                <MetaInput id="calories" label="칼로리" unit="kcal" value={form.calories} disabled={isSaving} onChange={(calories) => set({ calories })} />
              </div>
              <label htmlFor="post-content" className="field-label mt-6">소개 <span className="font-normal">· 어떤 요리인지, 맛 포인트나 팁을 적어주세요</span></label>
              {/* 💡 maxLength 20000: 백엔드는 본문을 65,535바이트로 제한한다. 한글 1자 = 3바이트 */}
              <textarea
                id="post-content"
                value={form.content}
                disabled={isSaving}
                onChange={(e) => set({ content: e.target.value })}
                maxLength={20000}
                placeholder="예: 냉장고에 남은 김치로 10분 만에 만드는 든든한 한 끼예요."
                className="input h-28 resize-none leading-relaxed"
              />
            </div>

            <section>
              <SectionTitle title="필요한 도구" hint="Enter로 추가" />
              <div className="flex gap-2">
                <input
                  aria-label="도구 이름"
                  value={toolInput}
                  disabled={isSaving}
                  maxLength={20}
                  onChange={(e) => setToolInput(e.target.value)}
                  onKeyDown={(e) => { if (!isComposing(e) && e.key === 'Enter') { e.preventDefault(); addTool(); } }}
                  placeholder="예: 프라이팬, 전자레인지"
                  className="input"
                />
                <button type="button" onClick={addTool} disabled={isSaving} className="btn btn-secondary shrink-0 rounded-2xl px-4"><Plus size={16} /> 추가</button>
              </div>
              {form.tools.length > 0 && (
                <ul className="mt-3 flex flex-wrap gap-2">
                  {form.tools.map((tool) => (
                    <li key={tool} className="flex items-center gap-1.5 rounded-full border border-line bg-paper py-1.5 pl-2.5 pr-1.5 text-sm font-medium text-ink">
                      <ToolIcon name={tool} size={15} className="text-caramel" />
                      {tool}
                      <button type="button" onClick={() => set({ tools: form.tools.filter((t) => t !== tool) })} aria-label={`${tool} 삭제`} className="rounded-full p-0.5 text-muted hover:bg-cream hover:text-ink"><X size={14} /></button>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section>
              <SectionTitle title="이렇게 만들어요" hint={`${form.steps.length}/30단계`} />
              <ol className="space-y-3">
                {form.steps.map((step, index) => (
                  <li key={step.key} className="flex gap-3">
                    <span className="mt-2 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-cream-deep text-sm font-bold text-ink">{index + 1}</span>
                    <textarea
                      aria-label={`${index + 1}단계`}
                      value={step.text}
                      disabled={isSaving}
                      maxLength={500}
                      onChange={(e) => updateStep(step.key, e.target.value)}
                      placeholder={index === 0 ? '예: 팬에 기름을 두르고 김치를 2분 볶아요.' : '다음 단계를 적어주세요.'}
                      className="input min-h-[76px] flex-1 resize-y py-2.5 leading-relaxed"
                    />
                    <div className="flex shrink-0 flex-col">
                      <button type="button" onClick={() => moveStep(index, -1)} disabled={index === 0 || isSaving} aria-label={`${index + 1}단계 위로`} className="icon-btn h-7 w-7"><ArrowUp size={15} /></button>
                      <button type="button" onClick={() => moveStep(index, 1)} disabled={index === form.steps.length - 1 || isSaving} aria-label={`${index + 1}단계 아래로`} className="icon-btn h-7 w-7"><ArrowDown size={15} /></button>
                      <button type="button" onClick={() => removeStep(step.key)} disabled={isSaving} aria-label={`${index + 1}단계 삭제`} className="icon-btn h-7 w-7 hover:text-danger"><X size={15} /></button>
                    </div>
                  </li>
                ))}
              </ol>
              <button type="button" onClick={addStep} disabled={isSaving || form.steps.length >= 30} className="btn btn-secondary mt-4 rounded-2xl"><Plus size={16} /> 단계 추가</button>
            </section>
          </div>

          {/* 오른쪽: 사진 · 재료 */}
          <aside className="space-y-6 lg:sticky lg:top-28 lg:self-start">
            <ImageField value={form.imageUrl} disabled={isSaving} onChange={(imageUrl) => set({ imageUrl })} square />

            <section className="rounded-3xl bg-cream-deep/70 p-5">
              <div className="mb-4 flex items-baseline justify-between">
                <h2 className="text-lg font-bold">재료</h2>
                <span className="text-xs text-muted">재료명은 식재료함 추천에 쓰여요</span>
              </div>
              <ul className="space-y-2">
                {form.items.map((item, index) => (
                  <li key={item.key} className="flex items-center gap-2">
                    <input
                      aria-label={`${index + 1}번째 재료명`}
                      value={item.name}
                      disabled={isSaving}
                      maxLength={20}
                      onChange={(e) => updateItem(item.key, { name: e.target.value })}
                      onKeyDown={(e) => { if (!isComposing(e) && e.key === 'Enter') { e.preventDefault(); addItem(); } }}
                      placeholder="재료 (예: 김치)"
                      className="input min-w-0 flex-[1.4] py-2.5 text-sm"
                    />
                    <input
                      aria-label={`${index + 1}번째 재료 분량`}
                      value={item.amount}
                      disabled={isSaving}
                      maxLength={20}
                      onChange={(e) => updateItem(item.key, { amount: e.target.value })}
                      onKeyDown={(e) => { if (!isComposing(e) && e.key === 'Enter') { e.preventDefault(); addItem(); } }}
                      placeholder="분량 (1컵)"
                      className="input min-w-0 flex-1 py-2.5 text-sm"
                    />
                    <button type="button" onClick={() => removeItem(item.key)} disabled={isSaving} aria-label={`${index + 1}번째 재료 삭제`} className="icon-btn shrink-0 hover:text-danger"><X size={16} /></button>
                  </li>
                ))}
              </ul>
              <button type="button" onClick={addItem} disabled={isSaving || form.items.length >= 30} className="btn mt-4 w-full rounded-2xl border border-dashed border-ink/20 text-ink hover:bg-paper">
                <Plus size={16} /> 재료 추가
              </button>
            </section>
          </aside>
        </div>
      ) : (
        <div className="mx-auto mt-8 max-w-3xl space-y-6">
          <TitleInput value={form.title} disabled={isSaving} onChange={(title) => set({ title })} placeholder="제목을 입력하세요" />
          <div>
            <label htmlFor="post-content" className="field-label">본문</label>
            <textarea
              id="post-content"
              value={form.content}
              disabled={isSaving}
              onChange={(e) => set({ content: e.target.value })}
              maxLength={20000}
              placeholder="자취 꿀팁, 고민, 일상 이야기를 자유롭게 나눠주세요."
              className="input h-72 resize-y leading-relaxed"
            />
          </div>
          <ImageField value={form.imageUrl} disabled={isSaving} onChange={(imageUrl) => set({ imageUrl })} />
        </div>
      )}

      {/* 저장 버튼 */}
      <div className="sticky bottom-4 z-20 mt-10 flex items-center justify-end gap-3 rounded-full border border-line bg-paper/90 p-2 pl-5 shadow-lift backdrop-blur">
        {saveError
          ? <p role="alert" className="mr-auto text-sm text-danger">{saveError}</p>
          : <p className="mr-auto hidden text-sm text-muted sm:block">{isRecipe ? '레시피 글' : '자유게시판 글'} · {form.category}</p>}
        <button type="button" onClick={() => navigate(-1)} disabled={isSaving} className="btn btn-secondary">취소</button>
        <button type="submit" disabled={isSaving} className="btn btn-primary px-7">
          {isSaving ? <><Loader2 size={16} className="animate-spin" /> 저장 중...</> : isEdit ? '수정 완료' : '등록하기'}
        </button>
      </div>
    </form>
  );
};

const CategoryChip = ({ label, active, disabled, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    disabled={disabled}
    aria-pressed={active}
    className={`rounded-full border px-4 py-2 text-sm font-medium transition-colors ${active ? 'border-espresso bg-espresso text-white' : 'border-line bg-paper text-muted hover:text-ink'}`}
  >
    {label}
  </button>
);

const TitleInput = ({ value, onChange, disabled, placeholder }) => (
  <input
    aria-label="제목"
    value={value}
    disabled={disabled}
    maxLength={45}
    onChange={(e) => onChange(e.target.value)}
    placeholder={placeholder}
    className="w-full border-b-2 border-line bg-transparent pb-3 text-3xl font-extrabold tracking-tight text-ink outline-none transition-colors placeholder:text-muted/40 focus:border-caramel sm:text-4xl"
  />
);

const SectionTitle = ({ title, hint }) => (
  <div className="mb-4 flex items-baseline justify-between">
    <h2 className="text-xl font-bold">{title}</h2>
    {hint && <span className="text-xs text-muted">{hint}</span>}
  </div>
);

const MetaInput = ({ id, label, unit, value, onChange, disabled, min = 0, max }) => (
  <label htmlFor={id} className="block rounded-2xl border border-line bg-paper px-4 py-3 focus-within:border-caramel focus-within:ring-4 focus-within:ring-butter">
    <span className="text-[11px] font-semibold text-muted">{label}</span>
    <span className="mt-0.5 flex items-baseline gap-1">
      <input
        id={id}
        type="number"
        inputMode="numeric"
        min={min}
        max={max}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
        placeholder="—"
        className="w-full min-w-0 bg-transparent text-lg font-bold text-ink outline-none placeholder:text-muted/40"
      />
      <span className="shrink-0 text-xs text-muted">{unit}</span>
    </span>
  </label>
);

// 이미지 주소 입력 + 미리보기. 주소가 깨지면 미리보기 대신 안내를 보여준다.
const ImageField = ({ value, onChange, disabled, square = false }) => {
  const [broken, setBroken] = useState(false);
  const url = value.trim();
  return (
    <div>
      <div className={`flex items-center justify-center overflow-hidden rounded-3xl border border-dashed border-line bg-paper ${square ? 'aspect-square' : 'aspect-[16/9]'}`}>
        {url && !broken ? (
          <img src={url} alt="대표 사진 미리보기" onError={() => setBroken(true)} className="h-full w-full object-cover" />
        ) : (
          <div className="flex flex-col items-center gap-2 text-muted">
            <ImageIcon size={30} strokeWidth={1.5} />
            <span className="text-xs">{url ? '이미지를 불러올 수 없어요' : '대표 사진 (선택)'}</span>
          </div>
        )}
      </div>
      <input
        type="url"
        aria-label="이미지 주소"
        value={value}
        disabled={disabled}
        maxLength={255}
        onChange={(e) => { setBroken(false); onChange(e.target.value); }}
        placeholder="https://... 이미지 주소를 붙여넣으세요"
        className="input mt-3 text-sm"
      />
    </div>
  );
};

export default PostEditor;
