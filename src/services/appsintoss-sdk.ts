/**
 * 템플릿이 쓰는 `@apps-in-toss/web-framework`(WebView SDK 3.x) 표면만 감싼 타입과 로더.
 * 이름은 3.13.0 타입 정의 기준이다(`Ads.loadFullScreenAd`, `Screen.close`, `SafeArea` 등. 예전 이름
 * `loadFullScreenAd`·`closeView`·`SafeAreaInsets`는 3.x에서 사용 중단 표시). 공식 문서에 없는 API는 쓰지 않는다.
 */
import type { SafeAreaInsets } from './platform';

export type FullScreenAdEvent =
  | {
      type:
        | 'requested'
        | 'show'
        | 'impression'
        | 'clicked'
        | 'dismissed'
        | 'failedToShow';
    }
  | {
      type: 'userEarnedReward';
      data: { unitType: string; unitAmount: number };
    };

export interface AppsInTossStorageApi {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
}

/** 토스 앱 WebView 안에서만 만들어진다. 바깥(일반 브라우저)에서는 `loadAppsInTossSdk()`가 `undefined`를 돌려준다. */
export interface AppsInTossSdk {
  /** 운영 환경. 콘솔 QR 테스트는 `toss`, 샌드박스 앱은 `sandbox`. */
  readonly environment: 'toss' | 'sandbox';
  readonly storage: AppsInTossStorageApi;
  readonly ads: {
    /** 전면·보상형 광고를 지원하는 토스 앱 버전인지. */
    supported(): boolean;
    /** 미리 불러오기. 반환 함수는 콜백 등록을 해제한다. */
    load(params: {
      options: { adGroupId: string };
      onEvent(event: { type: 'loaded' }): void;
      onError(error: Error): void;
    }): () => void;
    /** 미리 불러온 광고 표시. 반환 함수는 콜백 등록을 해제한다. */
    show(params: {
      options: { adGroupId: string };
      onEvent(event: FullScreenAdEvent): void;
      onError(error: Error): void;
    }): () => void;
  };
  /** 시스템 뒤로가기. 등록하는 동안 기본 동작(화면 닫기)이 막힌다. 반환 함수로 해제한다. */
  listenBack(listener: () => void): () => void;
  /** 미니앱 화면을 닫는다. */
  close(): Promise<void>;
  readonly safeArea: {
    get(): SafeAreaInsets;
    subscribe(listener: (insets: SafeAreaInsets) => void): () => void;
  };
  /** 이 미니앱에서의 사용자 고유 키(hash). 지원하지 않는 토스 앱 버전이면 `undefined`. */
  anonymousKey(): Promise<string | undefined>;
}

type WebFramework = typeof import('@apps-in-toss/web-framework');

/** SDK 모듈을 감싼다. 토스 WebView가 아니면(호스트 상수가 없으면) `undefined`. */
export function wrapAppsInTossSdk(
  sdk: WebFramework,
): AppsInTossSdk | undefined {
  let environment: unknown;
  try {
    // 토스 앱이 페이지보다 먼저 넣어 주는 상수를 읽는다. 일반 브라우저에서는 예외가 난다.
    environment = sdk.Environment.environment;
  } catch {
    return undefined;
  }
  if (environment !== 'toss' && environment !== 'sandbox') return undefined;
  return {
    environment,
    storage: {
      getItem: (key) => sdk.Storage.getItem(key),
      setItem: (key, value) => sdk.Storage.setItem(key, value),
      removeItem: (key) => sdk.Storage.removeItem(key),
    },
    ads: {
      supported: () =>
        sdk.Ads.loadFullScreenAd.isSupported() &&
        sdk.Ads.showFullScreenAd.isSupported(),
      load: (params) => sdk.Ads.loadFullScreenAd(params),
      show: (params) => sdk.Ads.showFullScreenAd(params),
    },
    listenBack: (listener) =>
      sdk.graniteEvent.addEventListener('backEvent', {
        onEvent: listener,
        onError: (error) => console.warn('[Apps in Toss backEvent]', error),
      }),
    close: () => sdk.Screen.close(),
    safeArea: {
      get: () => sdk.SafeArea.get(),
      subscribe: (listener) => sdk.SafeArea.subscribe({ onEvent: listener }),
    },
    anonymousKey: async () => {
      if (!sdk.User.getAnonymousKey.isSupported()) return undefined;
      const result = await sdk.User.getAnonymousKey();
      return result.type === 'HASH' && result.hash ? result.hash : undefined;
    },
  };
}

/** SDK를 동적 import로 불러온다(앱인토스 빌드에서만 호출되어 다른 대상의 번들에는 들어가지 않는다). */
export async function loadAppsInTossSdk(): Promise<AppsInTossSdk | undefined> {
  return wrapAppsInTossSdk(await import('@apps-in-toss/web-framework'));
}
