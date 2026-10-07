import { defineConfig, minimal2023Preset } from '@vite-pwa/assets-generator/config';

// 앱 아이콘을 public/favicon.svg(쌀알 로고)에서 만든다. 로고를 바꾸면 `npm run icons`로 다시 만든다.
// 안드로이드 둥근 아이콘(maskable)과 아이폰 홈 화면 아이콘은 로고 원 배경과 같은 연노랑으로 채운다.
export default defineConfig({
  headLinkOptions: { preset: '2023' },
  preset: {
    ...minimal2023Preset,
    maskable: { ...minimal2023Preset.maskable, resizeOptions: { background: '#FFF1C2' } },
    apple: { ...minimal2023Preset.apple, resizeOptions: { background: '#FFF1C2' } },
  },
  images: ['public/favicon.svg'],
});
