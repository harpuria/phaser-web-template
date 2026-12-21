import { version } from '../../package.json';
import { resolvePlatformTarget } from './platform';

const platform = resolvePlatformTarget(import.meta.env.VITE_PLATFORM);

export const gameConfig = {
  title: 'Phaser Web Template',
  /** 템플릿·게임 버전. 원본은 package.json의 version이다. */
  version,
  platform,
  /** 'auto'는 브라우저 언어에서 지원 언어를 고르고, 없으면 fallbackLocale을 쓴다. 문구는 src/game/strings.ts. */
  locale: 'auto' as 'auto' | 'ko' | 'en',
  fallbackLocale: 'en' as 'ko' | 'en',
  storagePrefix: 'phaser-web-template', // 새 게임마다 고유한 값으로 변경
  width: 960,
  height: 540,
  background: '#101827',
  /**
   * 픽셀 아트 모드(스튜디오 기본). true면 텍스처를 nearest로 그리고 좌표를 정수로 맞추며,
   * 렌더 배율을 정수(1·2·3)로만 골라 도트 크기가 고르게 보인다. PNG는 원본 크기 그대로 쓴다(`setScale(1)`).
   * 고해상도 일러스트·벡터 게임은 false로 바꾼다(소수 배율 허용, 텍스처 보간).
   */
  pixelArt: true,
  /** 전체화면에서 시도할 방향 고정. 지원하지 않는 브라우저는 안내만 표시한다. */
  orientation: 'landscape' as 'landscape' | 'portrait',
  /**
   * 고해상도 화면에서 선명하게 그리기 위한 렌더 배율 상한. 2면 GPU가 칠하는 화소가 최대 4배.
   * 저가 휴대폰에서 프레임이 떨어지면 mobile 값을 낮춘다(1이면 기본 해상도 그대로).
   * pixelArt가 true면 상한을 정수로 올려 쓴다(1.5 → 2).
   */
  maxRenderScale: { desktop: 2, mobile: 1.5 },
  startScene: 'Menu',
  /** 일시정지 이유가 있는 동안 멈출 장면. 메뉴 연출처럼 계속 움직여도 되는 장면은 넣지 않는다. */
  pausableScenes: ['Game'],
  autosaveMs: 15_000,
  transitionMs: 180,
  services: {
    mock: true,
    ads: true,
    billing: true,
    /** '광고 제거' 상품 id. 실제 결제를 연결하면 플랫폼(예: Xsolla)에 등록한 SKU로 바꾼다. */
    removeAdsProduct: 'remove_ads',
    analytics: true,
    crazyGames: {
      enabled: platform === 'crazygames',
      /** Full Launch 승인 후 'full'로 변경. local 환경은 데모 광고를 허용한다. */
      launch: 'basic' as 'basic' | 'full',
    },
    appsInToss: {
      enabled: platform === 'appsintoss',
      /**
       * 앱인토스 콘솔에서 만든 광고 그룹 ID. 빈 문자열이면 그 광고를 쓰지 않는다.
       * 개발 중에는 공식 테스트 ID(`ait-ad-test-…`)를 쓰고, 출시 전에 콘솔의 실제 ID로 바꾼다.
       * 테스트 ID의 광고 완료는 `mock: true`라 저장하는 보상에 쓰이지 않는다.
       */
      rewardedAdGroupId: 'ait-ad-test-rewarded-id',
      midgameAdGroupId: 'ait-ad-test-interstitial-id',
    },
  },
} as const;
