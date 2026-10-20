import { useCallback, useEffect, useState } from 'react';

// 휴대폰·PC에 앱(PWA)으로 설치하기.
//   - 안드로이드·PC 크롬/엣지: 브라우저가 주는 beforeinstallprompt 이벤트를 받아 두었다가
//     버튼을 누르면 설치 창을 띄운다. (설치 조건을 갖춘 HTTPS 주소에서만 이벤트가 온다)
//   - 아이폰·아이패드: 설치 창을 띄우는 기능이 없어 '홈 화면에 추가' 방법을 안내한다.
//   - 이벤트가 없는 그 밖의 경우: 브라우저 메뉴로 설치하는 방법을 안내한다.
//   - 이미 설치한 앱으로 열었으면 아무것도 보여 주지 않는다.

// 이벤트가 화면이 그려지기 전에 올 수도 있어서, 이 파일을 불러오는 순간부터 받아 둔다.
let deferredPrompt = null;
const listeners = new Set();
const notify = () => listeners.forEach((listener) => listener());

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault(); // 브라우저 기본 설치 배너 대신 우리 버튼으로 띄운다.
    deferredPrompt = event;
    notify();
  });
  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    notify();
  });
}

const isStandalone = () =>
  window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true;

// iPadOS는 PC(Mac)처럼 보이므로 터치 지원 여부로 함께 판단한다.
const isIos = () =>
  /iphone|ipad|ipod/i.test(window.navigator.userAgent)
  || (window.navigator.platform === 'MacIntel' && window.navigator.maxTouchPoints > 1);

export function useInstallPrompt() {
  const [canPrompt, setCanPrompt] = useState(() => deferredPrompt !== null);
  const [installed, setInstalled] = useState(isStandalone);

  useEffect(() => {
    const update = () => {
      setCanPrompt(deferredPrompt !== null);
      setInstalled(isStandalone());
    };
    listeners.add(update);
    return () => listeners.delete(update);
  }, []);

  // 설치 창을 띄우고, 설치했으면 true를 돌려준다. (이벤트는 한 번만 쓸 수 있다)
  const promptInstall = useCallback(async () => {
    if (!deferredPrompt) return false;
    const event = deferredPrompt;
    deferredPrompt = null;
    notify();
    await event.prompt();
    const { outcome } = await event.userChoice;
    return outcome === 'accepted';
  }, []);

  // 설치 이벤트가 아직 안 왔거나(개발 서버, 이미 설치한 PC 등) 지원하지 않는 브라우저에서도
  // 버튼은 보여 주고, 누르면 브라우저 메뉴로 설치하는 방법을 안내한다.
  return {
    canInstall: !installed,
    guide: canPrompt ? null : isIos() ? 'ios' : 'browser',
    promptInstall,
  };
}
