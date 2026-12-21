import { browserStorage, type StoragePort } from '../core/store';
import type { AppsInTossOptions } from './appsintoss';
import { CrazyGamesAdapter } from './crazygames';
import { initializeCrazyGames } from './crazygames-sdk';
import {
  PlatformServices,
  UnavailableAdapter,
  type ServiceOptions,
} from './platform';

export interface PlatformContext {
  platform: PlatformServices;
  storage: StoragePort | undefined;
  storageKind: 'local' | 'crazygames' | 'appsintoss' | 'unavailable';
  /** 사용자에게 알릴 플랫폼 문제. 문구는 UI가 정한다(`'platform-unavailable'`: SDK 연결 실패로 저장 불가). */
  warning: '' | 'platform-unavailable';
}

export interface PlatformOptions extends ServiceOptions {
  crazyGames: { enabled: boolean; launch: 'basic' | 'full' };
  appsInToss?: AppsInTossOptions;
  /** 시작 전에 미리 읽을 저장 키. 비동기 저장소(앱인토스)만 쓴다. */
  storageKeys?: readonly string[];
}

/**
 * Initialize before constructing stores: SDKs preload saved progress here.
 *
 * 배포 대상 분기는 빌드 상수(`import.meta.env.VITE_PLATFORM`)로 한다. 다른 대상의 분기는 빌드에서
 * 지워지므로 CrazyGames·standalone 번들에는 토스 SDK가, 앱인토스·standalone 번들에는 CrazyGames 로더가
 * 들어가지 않는다(`npm run build:verify`가 확인).
 */
export async function createPlatform(
  options: PlatformOptions,
  initialize?: typeof initializeCrazyGames,
): Promise<PlatformContext> {
  if (import.meta.env.VITE_PLATFORM === 'appsintoss') {
    if (!options.appsInToss?.enabled) return standalone(options);
    const { createAppsInTossPlatform } = await import('./appsintoss');
    return createAppsInTossPlatform({
      ...options,
      appsInToss: options.appsInToss,
      storageKeys: options.storageKeys ?? [],
    });
  }
  if (import.meta.env.VITE_PLATFORM === 'crazygames')
    return createCrazyGamesPlatform(
      options,
      initialize ?? initializeCrazyGames,
    );
  return standalone(options);
}

function standalone(options: ServiceOptions): PlatformContext {
  return {
    platform: new PlatformServices(options),
    storage: browserStorage(),
    storageKind: 'local',
    warning: '',
  };
}

/** CrazyGames 빌드의 플랫폼 준비. 테스트는 빌드 상수와 무관하게 이 함수를 직접 부른다. */
export async function createCrazyGamesPlatform(
  options: PlatformOptions,
  initialize: typeof initializeCrazyGames,
): Promise<PlatformContext> {
  if (!options.crazyGames.enabled) return standalone(options);
  try {
    const sdk = await initialize();
    if (sdk.environment === 'disabled') return standalone(options);
    const adapter = new CrazyGamesAdapter(sdk, options.crazyGames.launch);
    return {
      platform: new PlatformServices(options, adapter),
      storage: adapter.storage,
      storageKind: 'crazygames',
      warning: '',
    };
  } catch (error) {
    console.warn('[CrazyGames initialization]', error);
    return {
      platform: new PlatformServices(options, new UnavailableAdapter()),
      storage: undefined,
      storageKind: 'unavailable',
      warning: 'platform-unavailable',
    };
  }
}
