import { defineConfig } from '@apps-in-toss/web-framework/config';

/**
 * 앱인토스 빌드 설정(`npm run build:appsintoss`의 `ait build`가 읽는다). 형식은 SDK 3.x 공식 문서 기준.
 * 새 게임마다 appName을 앱인토스 콘솔에 등록한 앱 이름으로 바꾼다. 자세한 내용은 docs/APPSINTOSS.md.
 */
export default defineConfig({
  appName: 'phaser-web-template',
  permissions: [],
  webBundleDir: 'dist',
});
