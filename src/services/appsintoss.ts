import { browserStorage } from '../core/store';
import type { PlatformContext } from './bootstrap';
import {
  loadAppsInTossSdk,
  type AppsInTossSdk,
  type FullScreenAdEvent,
} from './appsintoss-sdk';
import { AppsInTossStorage, withTimeout } from './appsintoss-storage';
import {
  PlatformServices,
  UnavailableAdapter,
  type EntitlementResult,
  type PlatformAdapter,
  type SafeAreaInsets,
  type ServiceOptions,
  type ServiceResult,
} from './platform';

export interface AppsInTossOptions {
  enabled: boolean;
  /** 콘솔의 보상형 광고 그룹 ID. 빈 문자열이면 보상형 광고를 쓰지 않는다. */
  rewardedAdGroupId: string;
  /** 콘솔의 전면 광고 그룹 ID. 빈 문자열이면 중간 광고를 쓰지 않는다. */
  midgameAdGroupId: string;
}

export interface AppsInTossTiming {
  /** 광고가 아직 불러와지지 않았을 때 기다리는 시간. 지나면 `unavailable`. */
  loadWaitMs: number;
  /** 광고를 띄운 뒤 끝나지 않을 때의 한도. 지나면 `error`. */
  adTimeoutMs: number;
  /** 미리 불러오기 실패 후 다시 시도하기까지의 시간. */
  reloadMs: number;
  /** 보상형 광고가 닫힌 뒤 늦게 오는 보상 이벤트를 기다리는 시간. */
  rewardGraceMs: number;
}

const defaultTiming: AppsInTossTiming = {
  loadWaitMs: 5_000,
  adTimeoutMs: 180_000,
  reloadMs: 30_000,
  rewardGraceMs: 500,
};

/** 공식 테스트 광고 그룹 ID(`ait-ad-test-…`)와 문서 예제의 개발용 ID(`ait.dev.…`). 완료는 `mock: true`로 알린다. */
export function isTestAdGroup(adGroupId: string) {
  return /^(ait-ad-test-|ait\.dev\.)/.test(adGroupId);
}

type AdKind = 'rewarded' | 'midgame';

interface AdSlot {
  adGroupId: string;
  state: 'idle' | 'loading' | 'ready' | 'failed';
  unregister?: () => void;
  reloadTimer?: ReturnType<typeof setTimeout>;
  waiters: Set<(ready: boolean) => void>;
}

/**
 * 앱인토스 WebView SDK를 `PlatformAdapter` 계약에 맞춘다.
 *
 * - 광고: 종류별 광고 그룹을 시작할 때 미리 불러오고(`Ads.loadFullScreenAd`), 보여 준 뒤 다시 불러온다.
 *   보상형은 `userEarnedReward`를 받은 경우에만 `completed`, 받지 못하고 닫히면 `cancelled`다.
 * - 결제·분석은 아직 연결하지 않았다(`billing`·`analytics` false).
 * - 뒤로가기·종료·Safe Area는 SDK의 `graniteEvent`·`Screen.close`·`SafeArea`를 그대로 넘긴다.
 */
export class AppsInTossAdapter implements PlatformAdapter {
  readonly environment = 'appsintoss';
  readonly capabilities;
  private slots: Record<AdKind, AdSlot | undefined>;
  private destroyed = false;
  private adPending = false;
  private cancelAd?: () => void;

  constructor(
    private sdk: AppsInTossSdk,
    options: Pick<AppsInTossOptions, 'rewardedAdGroupId' | 'midgameAdGroupId'>,
    private timing: AppsInTossTiming = defaultTiming,
  ) {
    let adsSupported = false;
    try {
      adsSupported = sdk.ads.supported();
    } catch (error) {
      console.warn('[Apps in Toss ads]', error);
    }
    const slot = (adGroupId: string): AdSlot | undefined =>
      adsSupported && adGroupId
        ? { adGroupId, state: 'idle', waiters: new Set() }
        : undefined;
    this.slots = {
      rewarded: slot(options.rewardedAdGroupId),
      midgame: slot(options.midgameAdGroupId),
    };
    this.capabilities = {
      ads: !!(this.slots.rewarded || this.slots.midgame),
      billing: false,
      analytics: false,
    };
    for (const kind of ['rewarded', 'midgame'] as const) {
      const value = this.slots[kind];
      if (value) this.load(value);
    }
  }

  rewarded(onStarted: () => void) {
    return this.requestAd('rewarded', onStarted);
  }
  midgame(onStarted: () => void) {
    return this.requestAd('midgame', onStarted);
  }
  /** 결제 어댑터는 다음 단계에서 연결한다(`IAP`). 그 전까지 `unavailable`. */
  async purchase(): Promise<ServiceResult> {
    return { status: 'unavailable' };
  }
  async entitlements(): Promise<EntitlementResult> {
    return { status: 'unavailable' };
  }
  track() {}

  listenBack(listener: () => void) {
    try {
      const unsubscribe = this.sdk.listenBack(listener);
      return () => this.call(unsubscribe);
    } catch (error) {
      console.warn('[Apps in Toss backEvent]', error);
      return () => {};
    }
  }
  exit() {
    return this.sdk.close();
  }
  listenSafeArea(listener: (insets: SafeAreaInsets) => void) {
    try {
      listener(this.sdk.safeArea.get());
      const unsubscribe = this.sdk.safeArea.subscribe(listener);
      return () => this.call(unsubscribe);
    } catch (error) {
      console.warn('[Apps in Toss SafeArea]', error);
      return () => {};
    }
  }

  destroy() {
    this.destroyed = true;
    this.cancelAd?.();
    for (const slot of Object.values(this.slots)) {
      if (!slot) continue;
      clearTimeout(slot.reloadTimer);
      if (slot.unregister) this.call(slot.unregister);
      slot.unregister = undefined;
      this.notify(slot, false);
    }
  }

  private call(action: () => void) {
    try {
      action();
    } catch (error) {
      console.warn('[Apps in Toss SDK]', error);
    }
  }
  private notify(slot: AdSlot, ready: boolean) {
    const waiters = [...slot.waiters];
    slot.waiters.clear();
    waiters.forEach((resolve) => resolve(ready));
  }

  /** 미리 불러오기. 이미 불러오는 중이거나 준비됐으면 아무것도 하지 않는다. */
  private load(slot: AdSlot) {
    if (this.destroyed || slot.state === 'loading' || slot.state === 'ready')
      return;
    clearTimeout(slot.reloadTimer);
    slot.reloadTimer = undefined;
    if (slot.unregister) this.call(slot.unregister);
    slot.state = 'loading';
    const fail = (error: unknown) => {
      if (this.destroyed || slot.state !== 'loading') return;
      console.warn('[Apps in Toss ad load]', error);
      slot.state = 'failed';
      this.notify(slot, false);
      slot.reloadTimer = setTimeout(
        () => this.load(slot),
        this.timing.reloadMs,
      );
    };
    try {
      slot.unregister = this.sdk.ads.load({
        options: { adGroupId: slot.adGroupId },
        onEvent: (event) => {
          if (this.destroyed || event.type !== 'loaded') return;
          slot.state = 'ready';
          this.notify(slot, true);
        },
        onError: fail,
      });
    } catch (error) {
      fail(error);
    }
  }

  /** 준비될 때까지 `loadWaitMs`만큼 기다린다. 실패했던 광고는 다시 불러 본다. */
  private waitReady(slot: AdSlot): Promise<boolean> {
    if (slot.state === 'ready') return Promise.resolve(true);
    if (slot.state !== 'loading') this.load(slot);
    if (slot.state !== 'loading') return Promise.resolve(false);
    return new Promise((resolve) => {
      const done = (ready: boolean) => {
        clearTimeout(timer);
        slot.waiters.delete(done);
        resolve(ready);
      };
      const timer = setTimeout(() => done(false), this.timing.loadWaitMs);
      slot.waiters.add(done);
    });
  }

  private async requestAd(
    kind: AdKind,
    onStarted: () => void,
  ): Promise<ServiceResult> {
    const slot = this.slots[kind];
    if (this.destroyed || !slot) return { status: 'unavailable' };
    if (this.adPending) return { status: 'busy' };
    this.adPending = true;
    let cancelled = false;
    this.cancelAd = () => {
      cancelled = true;
    };
    const ready = await this.waitReady(slot);
    if (cancelled || this.destroyed) {
      this.adPending = false;
      return { status: 'cancelled' };
    }
    if (!ready) {
      this.adPending = false;
      this.cancelAd = undefined;
      return { status: 'unavailable' };
    }
    return this.show(kind, slot, onStarted);
  }

  private show(
    kind: AdKind,
    slot: AdSlot,
    onStarted: () => void,
  ): Promise<ServiceResult> {
    const mock = isTestAdGroup(slot.adGroupId);
    // 한 번 보여 준 광고는 다시 쓸 수 없으므로 끝나면 다음 광고를 불러온다.
    slot.state = 'idle';
    return new Promise((resolve) => {
      let settled = false;
      let started = false;
      let earned = false;
      let unregister: (() => void) | undefined;
      let graceTimer: ReturnType<typeof setTimeout> | undefined;
      const finish = (result: ServiceResult) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        clearTimeout(graceTimer);
        if (unregister) this.call(unregister);
        this.cancelAd = undefined;
        this.adPending = false;
        this.load(slot);
        resolve(result);
      };
      const timer = setTimeout(
        () => finish({ status: 'error' }),
        this.timing.adTimeoutMs,
      );
      this.cancelAd = () => finish({ status: 'cancelled' });
      const onEvent = (event: FullScreenAdEvent) => {
        if (settled) return;
        switch (event.type) {
          case 'show':
            if (!started) {
              started = true;
              onStarted();
            }
            break;
          case 'userEarnedReward':
            earned = true;
            // 닫힘을 이미 받았다면(늦게 온 보상) 바로 끝낸다.
            if (graceTimer) finish({ status: 'completed', mock });
            break;
          case 'dismissed':
            if (kind === 'midgame' || earned)
              finish({ status: 'completed', mock });
            else
              graceTimer ??= setTimeout(
                () => finish({ status: 'cancelled' }),
                this.timing.rewardGraceMs,
              );
            break;
          case 'failedToShow':
            finish({ status: 'error' });
            break;
        }
      };
      try {
        unregister = this.sdk.ads.show({
          options: { adGroupId: slot.adGroupId },
          onEvent,
          onError: (error) => {
            console.warn('[Apps in Toss ad show]', error);
            finish({ status: 'error' });
          },
        });
        // 콜백이 등록 함수보다 먼저 끝냈다면 여기서 해제한다.
        if (settled) this.call(unregister);
      } catch (error) {
        console.warn('[Apps in Toss ad show]', error);
        finish({ status: 'error' });
      }
    });
  }
}

export interface AppsInTossPlatformOptions extends ServiceOptions {
  appsInToss: AppsInTossOptions;
  /** 시작 전에 미리 읽을 저장 키(`App`이 쓰는 키 전부). */
  storageKeys: readonly string[];
}

/**
 * 앱인토스 빌드의 플랫폼 준비. SDK 연결 → 사용자 식별자 확인 → 저장 키 미리 읽기가 끝난 뒤에 `App`을 만든다.
 *
 * - 토스 WebView 밖(일반 브라우저에서 `dev:appsintoss` 등)은 standalone처럼 `localStorage`와 Mock을 쓴다.
 * - 토스 안에서 준비가 실패하면 저장소 없이(`unavailable`) 시작해 원본을 덮어쓰지 않는다.
 * - 저장 키는 사용자 고유 키(hash)로 나눠 같은 기기의 다른 토스 계정과 기록이 섞이지 않게 한다.
 */
export async function createAppsInTossPlatform(
  options: AppsInTossPlatformOptions,
  load: () => Promise<AppsInTossSdk | undefined> = loadAppsInTossSdk,
  timeoutMs = 10_000,
): Promise<PlatformContext> {
  try {
    const sdk = await withTimeout(load(), timeoutMs, 'Apps in Toss SDK load');
    if (!sdk) {
      if (options.development)
        console.info(
          '[Apps in Toss] 토스 앱 밖이라 브라우저 저장소와 Mock으로 실행합니다.',
        );
      return {
        platform: new PlatformServices(options),
        storage: browserStorage(),
        storageKind: 'local',
        warning: '',
      };
    }
    const userKey = await withTimeout(
      sdk.anonymousKey(),
      timeoutMs,
      'Apps in Toss User.getAnonymousKey',
    );
    if (!userKey) throw new Error('Apps in Toss user key is unavailable');
    const storage = await AppsInTossStorage.open(
      sdk.storage,
      options.storageKeys,
      { namespace: `${userKey}:`, timeoutMs },
    );
    const adapter = new AppsInTossAdapter(sdk, options.appsInToss);
    return {
      platform: new PlatformServices(options, adapter),
      storage,
      storageKind: 'appsintoss',
      warning: '',
    };
  } catch (error) {
    console.warn('[Apps in Toss initialization]', error);
    return {
      platform: new PlatformServices(options, new UnavailableAdapter()),
      storage: undefined,
      storageKind: 'unavailable',
      warning: 'platform-unavailable',
    };
  }
}
