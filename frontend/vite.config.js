import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    // 휴대폰 홈 화면에 앱처럼 설치할 수 있게 한다(PWA). 설치는 HTTPS 주소나 localhost에서만 된다.
    VitePWA({
      // 새 버전을 배포하면 다음에 열 때 자동으로 바뀐다.
      registerType: 'autoUpdate',
      // 아이콘은 pwa-assets.config.js 설정으로 public/에 만들어 둔다. (`npm run icons`)
      includeAssets: ['favicon.ico', 'favicon.svg', 'apple-touch-icon-180x180.png'],
      manifest: {
        name: '자취영양사',
        short_name: '자취영양사',
        description: '영수증 한 장으로 식재료를 정리하고, 가진 재료로 만들 레시피를 추천받는 자취생 식단 앱',
        lang: 'ko',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        orientation: 'portrait',
        theme_color: '#3B2A1E', // 상단 메뉴(espresso) 색
        background_color: '#F8F1E4', // 앱이 열리는 동안 보이는 바탕(cream) 색
        icons: [
          { src: 'pwa-64x64.png', sizes: '64x64', type: 'image/png' },
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          { src: 'maskable-icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // 화면 파일(HTML·JS·CSS·아이콘)만 저장해 두고, 백엔드 API 응답은 저장하지 않는다.
        // 그래서 식재료·게시글은 항상 서버의 최신 내용을 보여 준다.
        globPatterns: ['**/*.{js,css,html,svg,png,ico}'],
        navigateFallback: '/index.html',
      },
    }),
  ],
})
