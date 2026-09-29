import { useCallback, useEffect, useState } from 'react';

// 라이트/다크 모드. <html data-theme="light|dark">로 적용하고 선택은 localStorage에 기억한다.
// 처음 방문하면 기기 설정(prefers-color-scheme)을 따른다.
// 페이지를 여는 순간 번쩍이지 않도록 index.html의 인라인 스크립트가 같은 규칙으로 먼저 적용해 둔다.
export const THEME_KEY = 'jachi-theme';

const readStored = () => {
  try {
    const value = localStorage.getItem(THEME_KEY);
    return value === 'light' || value === 'dark' ? value : null;
  } catch {
    return null;
  }
};

const systemTheme = () =>
  window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';

export function useTheme() {
  const [theme, setTheme] = useState(
    () => document.documentElement.dataset.theme || readStored() || systemTheme(),
  );

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  // 직접 고른 적이 없으면 기기 설정이 바뀔 때 따라간다.
  useEffect(() => {
    const media = window.matchMedia?.('(prefers-color-scheme: dark)');
    if (!media) return undefined;
    const follow = (event) => {
      if (!readStored()) setTheme(event.matches ? 'dark' : 'light');
    };
    media.addEventListener('change', follow);
    return () => media.removeEventListener('change', follow);
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((current) => {
      const next = current === 'dark' ? 'light' : 'dark';
      try {
        localStorage.setItem(THEME_KEY, next);
      } catch {
        // 저장이 막힌 브라우저에서도 이번 화면에서는 바뀐다.
      }
      return next;
    });
  }, []);

  return { theme, toggleTheme };
}
