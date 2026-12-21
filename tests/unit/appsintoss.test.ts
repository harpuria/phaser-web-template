import { afterEach, describe, expect, it, vi } from 'vitest';
import { Store, type StoragePort } from '../../src/core/store';
import { decideBack } from '../../src/core/backNavigation';
import { progressSchema } from '../../src/game/save';
import {
  AppsInTossAdapter,
  createAppsInTossPlatform,
  isTestAdGroup,
} from '../../src/services/appsintoss';
import {
  wrapAppsInTossSdk,
  type AppsInTossSdk,
  type FullScreenAdEvent,
} from '../../src/services/appsintoss-sdk';
import { AppsInTossStorage } from '../../src/services/appsintoss-storage';
import {
  PlatformServices,
  type SafeAreaInsets,
} from '../../src/services/platform';

const services = {
  development: false,
  mock: true,
  ads: true,
  billing: true,
  analytics: true,
};
const adIds = {
  rewardedAdGroupId: 'rewarded-live',
  midgameAdGroupId: 'interstitial-live',
};
const timing = {
  loadWaitMs: 1_000,
  adTimeoutMs: 10_000,
  reloadMs: 5_000,
  rewardGraceMs: 300,
};

type ShowHandlers = {
  onEvent(event: FullScreenAdEvent): void;
  onError(error: Error): void;
};

function fakeSdk() {
  const values = new Map<string, string>();
  const loads = new Map<
    string,
    { onEvent(event: { type: 'loaded' }): void; onError(error: Error): void }
  >();
  const shows = new Map<string, ShowHandlers>();
  let back: (() => void) | undefined;
  let safeArea: ((insets: SafeAreaInsets) => void) | undefined;
  const sdk = {
    environment: 'toss' as const,
    storage: {
      getItem: vi.fn(async (key: string) => values.get(key) ?? null),
      setItem: vi.fn(async (key: string, value: string) => {
        values.set(key, value);
      }),
      removeItem: vi.fn(async (key: string) => {
        values.delete(key);
      }),
    },
    ads: {
      supported: vi.fn(() => true),
      load: vi.fn((params: Parameters<AppsInTossSdk['ads']['load']>[0]) => {
        loads.set(params.options.adGroupId, params);
        return vi.fn();
      }),
      show: vi.fn((params: Parameters<AppsInTossSdk['ads']['show']>[0]) => {
        shows.set(params.options.adGroupId, params);
        return vi.fn();
      }),
    },
    listenBack: vi.fn((listener: () => void) => {
      back = listener;
      return () => (back = undefined);
    }),
    close: vi.fn(async () => {}),
    safeArea: {
      get: vi.fn(() => ({ top: 44, right: 0, bottom: 34, left: 0 })),
      subscribe: vi.fn((listener: typeof safeArea) => {
        safeArea = listener;
        return () => (safeArea = undefined);
      }),
    },
    anonymousKey: vi.fn(async (): Promise<string | undefined> => 'user-hash'),
  } satisfies AppsInTossSdk;
  return {
    sdk,
    values,
    loaded: (id: string) => loads.get(id)!.onEvent({ type: 'loaded' }),
    loadFailed: (id: string) => loads.get(id)!.onError(new Error('no fill')),
    show: (id: string) => shows.get(id)!,
    back: () => back?.(),
    safeArea: (insets: SafeAreaInsets) => safeArea?.(insets),
  };
}

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('Apps in Toss SDK wrapper', () => {
  it('reports no SDK outside the Toss WebView', () => {
    const module = {
      Environment: {
        get environment(): never {
          throw new TypeError('window.__appsInTossConstants is undefined');
        },
      },
    } as unknown as Parameters<typeof wrapAppsInTossSdk>[0];
    expect(wrapAppsInTossSdk(module)).toBeUndefined();
  });
});

describe('Apps in Toss storage', () => {
  it('preloads keys and serves them synchronously to Store', async () => {
    const { sdk, values } = fakeSdk();
    values.set(
      'u:save',
      JSON.stringify({ version: 1, data: { best: 3, rounds: 2 } }),
    );
    const storage = await AppsInTossStorage.open(sdk.storage, ['save'], {
      namespace: 'u:',
    });
    const save = new Store(storage, 'save', progressSchema);
    expect(save.data).toEqual({ best: 3, rounds: 2 });
    save.update((data) => ({ ...data, rounds: 9 }));
    expect(save.flush()).toBe(true);
    expect(await storage.whenWritten()).toBe(true);
    expect(JSON.parse(values.get('u:save')!).data.rounds).toBe(9);
  });
  it('protects unlisted keys instead of guessing an empty save', async () => {
    const { sdk } = fakeSdk();
    const storage = await AppsInTossStorage.open(sdk.storage, ['save']);
    const other = new Store(storage, 'other', progressSchema);
    expect(other.status).toBe('unavailable');
    other.update(() => ({ best: 1, rounds: 1 }));
    expect(other.flush()).toBe(false);
    expect(sdk.storage.setItem).not.toHaveBeenCalled();
  });
  it('fails to open when a preload read fails or never answers', async () => {
    vi.useFakeTimers();
    const { sdk } = fakeSdk();
    sdk.storage.getItem.mockImplementationOnce(() => new Promise(() => {}));
    const pending = AppsInTossStorage.open(sdk.storage, ['save'], {
      timeoutMs: 1_000,
    });
    const assertion = expect(pending).rejects.toThrow('timed out');
    await vi.advanceTimersByTimeAsync(1_000);
    await assertion;
    sdk.storage.getItem.mockRejectedValueOnce(new Error('bridge'));
    await expect(AppsInTossStorage.open(sdk.storage, ['save'])).rejects.toThrow(
      'bridge',
    );
  });
  it('sends writes in order and keeps only the newest value per key', async () => {
    const { sdk, values } = fakeSdk();
    let release!: () => void;
    sdk.storage.setItem.mockImplementationOnce(
      (key, value) =>
        new Promise<void>((resolve) => {
          release = () => {
            values.set(key, value);
            resolve();
          };
        }),
    );
    const storage = await AppsInTossStorage.open(sdk.storage, ['a', 'b']);
    storage.setItem('a', '1');
    storage.setItem('a', '2');
    storage.setItem('a', '3');
    storage.removeItem('b');
    expect(storage.getItem('a')).toBe('3');
    expect(storage.getItem('b')).toBeNull();
    release();
    expect(await storage.whenWritten()).toBe(true);
    expect(sdk.storage.setItem.mock.calls.map(([, value]) => value)).toEqual([
      '1',
      '3',
    ]);
    expect(sdk.storage.removeItem).toHaveBeenCalledWith('b');
    expect(values.get('a')).toBe('3');
  });
  it('reports a failed background write once and retries it', async () => {
    vi.useFakeTimers();
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { sdk, values } = fakeSdk();
    sdk.storage.setItem.mockRejectedValueOnce(new Error('disk'));
    const storage = await AppsInTossStorage.open(sdk.storage, ['save']);
    const save = new Store(storage, 'save', progressSchema);
    save.update(() => ({ best: 1, rounds: 1 }));
    expect(save.flush()).toBe(true);
    await vi.advanceTimersByTimeAsync(0);
    expect(storage.hasPendingWrites).toBe(true);
    // 다음 쓰기가 실패를 알리고, Store는 재시도 가능 상태가 된다.
    save.update(() => ({ best: 2, rounds: 2 }));
    expect(save.flush()).toBe(false);
    expect(save.canRetry).toBe(true);
    expect(save.flush()).toBe(true);
    expect(await storage.whenWritten()).toBe(true);
    expect(JSON.parse(values.get('save')!).data).toEqual({
      best: 2,
      rounds: 2,
    });
  });
  it('retries a failed write by itself when no new write arrives', async () => {
    vi.useFakeTimers();
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { sdk, values } = fakeSdk();
    sdk.storage.setItem.mockRejectedValueOnce(new Error('disk'));
    const storage = await AppsInTossStorage.open(sdk.storage, ['save']);
    storage.setItem('save', 'x');
    await vi.advanceTimersByTimeAsync(0);
    expect(values.has('save')).toBe(false);
    await vi.advanceTimersByTimeAsync(2_000);
    expect(values.get('save')).toBe('x');
    expect(storage.hasPendingWrites).toBe(false);
  });
});

describe('Apps in Toss platform setup', () => {
  const setup = {
    ...services,
    appsInToss: { enabled: true, ...adIds },
    storageKeys: ['game:save', 'game:settings'],
  };
  it('checks the user key, then preloads namespaced storage', async () => {
    const { sdk, values } = fakeSdk();
    values.set('user-hash:game:save', 'saved');
    const context = await createAppsInTossPlatform(setup, async () => sdk);
    expect(sdk.anonymousKey).toHaveBeenCalled();
    expect(context.storageKind).toBe('appsintoss');
    expect(context.warning).toBe('');
    expect(context.storage?.getItem('game:save')).toBe('saved');
    expect(context.storage?.getItem('game:settings')).toBeNull();
    expect(context.platform.environment).toBe('appsintoss');
    expect(context.platform.adsAvailable).toBe(true);
    expect(context.platform.billingAvailable).toBe(false);
    expect(context.platform.canExit).toBe(true);
    expect(context.platform.handlesBack).toBe(true);
    context.platform.destroy();
  });
  it('runs like standalone outside the Toss WebView', async () => {
    const storage: StoragePort = {
      getItem: vi.fn(() => null),
      setItem: vi.fn(),
      removeItem: vi.fn(),
    };
    vi.stubGlobal('window', { localStorage: storage });
    vi.spyOn(console, 'info').mockImplementation(() => {});
    const context = await createAppsInTossPlatform(
      { ...setup, development: true },
      async () => undefined,
    );
    expect(context.storage).toBe(storage);
    expect(context.storageKind).toBe('local');
    expect(context.platform.isMock).toBe(true);
    expect(context.platform.canExit).toBe(false);
  });
  it.each([
    [
      'the user key is missing',
      (sdk: AppsInTossSdk) => {
        vi.mocked(sdk.anonymousKey).mockResolvedValue(undefined);
      },
    ],
    [
      'the user key fails',
      (sdk: AppsInTossSdk) => {
        vi.mocked(sdk.anonymousKey).mockRejectedValue(
          new Error('UNKNOWN_ERROR'),
        );
      },
    ],
    [
      'a save cannot be read',
      (sdk: AppsInTossSdk) => {
        vi.mocked(sdk.storage.getItem).mockRejectedValue(new Error('bridge'));
      },
    ],
  ])('protects progress when %s', async (_name, breakSdk) => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { sdk } = fakeSdk();
    breakSdk(sdk);
    const context = await createAppsInTossPlatform(
      { ...setup, development: true },
      async () => sdk,
    );
    expect(context.storage).toBeUndefined();
    expect(context.storageKind).toBe('unavailable');
    expect(context.warning).toBe('platform-unavailable');
    expect(context.platform.isMock).toBe(false);
  });
  it('gives up when the SDK never loads', async () => {
    vi.useFakeTimers();
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const pending = createAppsInTossPlatform(
      setup,
      () => new Promise(() => {}),
      1_000,
    );
    await vi.advanceTimersByTimeAsync(1_000);
    expect((await pending).storageKind).toBe('unavailable');
  });
});

describe('Apps in Toss advertisements', () => {
  function platformWith(fake = fakeSdk(), ids = adIds) {
    const adapter = new AppsInTossAdapter(fake.sdk, ids, timing);
    const platform = new PlatformServices(services, adapter);
    const states: string[] = [];
    platform.onAdState = (state) => states.push(state);
    return { ...fake, adapter, platform, states };
  }

  it('preloads each ad group and grants rewards only on userEarnedReward', async () => {
    const { sdk, platform, states, loaded, show } = platformWith();
    expect(sdk.ads.load).toHaveBeenCalledTimes(2);
    loaded('rewarded-live');
    const pending = platform.rewarded();
    await Promise.resolve();
    expect(await platform.midgame()).toEqual({ status: 'busy' });
    const handlers = show('rewarded-live');
    handlers.onEvent({ type: 'requested' });
    handlers.onEvent({ type: 'show' });
    handlers.onEvent({ type: 'show' });
    expect(states).toEqual(['requesting', 'playing']);
    handlers.onEvent({
      type: 'userEarnedReward',
      data: { unitType: 'coin', unitAmount: 1 },
    });
    handlers.onEvent({ type: 'dismissed' });
    handlers.onEvent({ type: 'dismissed' });
    expect(await pending).toEqual({ status: 'completed', mock: false });
    expect(states).toEqual(['requesting', 'playing', 'idle']);
    // 보여 준 광고는 다시 불러온다.
    expect(sdk.ads.load).toHaveBeenCalledTimes(3);
  });
  it('treats closing a rewarded ad without the reward as cancelled', async () => {
    vi.useFakeTimers();
    const { platform, loaded, show } = platformWith();
    loaded('rewarded-live');
    const pending = platform.rewarded();
    await vi.advanceTimersByTimeAsync(0);
    show('rewarded-live').onEvent({ type: 'show' });
    show('rewarded-live').onEvent({ type: 'dismissed' });
    await vi.advanceTimersByTimeAsync(300);
    expect(await pending).toEqual({ status: 'cancelled' });
  });
  it('accepts a reward event that arrives just after dismissal', async () => {
    vi.useFakeTimers();
    const { platform, loaded, show } = platformWith();
    loaded('rewarded-live');
    const pending = platform.rewarded();
    await vi.advanceTimersByTimeAsync(0);
    const handlers = show('rewarded-live');
    handlers.onEvent({ type: 'dismissed' });
    await vi.advanceTimersByTimeAsync(100);
    handlers.onEvent({
      type: 'userEarnedReward',
      data: { unitType: 'coin', unitAmount: 1 },
    });
    expect(await pending).toEqual({ status: 'completed', mock: false });
  });
  it('completes an interstitial when it is dismissed', async () => {
    const { platform, loaded, show } = platformWith();
    loaded('interstitial-live');
    const pending = platform.midgame();
    await Promise.resolve();
    show('interstitial-live').onEvent({ type: 'show' });
    show('interstitial-live').onEvent({ type: 'dismissed' });
    expect(await pending).toEqual({ status: 'completed', mock: false });
  });
  it('marks test ad groups as mock so stored rewards are not granted', async () => {
    const { platform, loaded, show } = platformWith(fakeSdk(), {
      rewardedAdGroupId: 'ait-ad-test-rewarded-id',
      midgameAdGroupId: '',
    });
    expect(isTestAdGroup('ait-ad-test-rewarded-id')).toBe(true);
    expect(isTestAdGroup('ait.dev.43daa14da3ae487b')).toBe(true);
    expect(isTestAdGroup('rewarded-live')).toBe(false);
    loaded('ait-ad-test-rewarded-id');
    const pending = platform.rewarded();
    await Promise.resolve();
    const handlers = show('ait-ad-test-rewarded-id');
    handlers.onEvent({
      type: 'userEarnedReward',
      data: { unitType: 'coin', unitAmount: 1 },
    });
    handlers.onEvent({ type: 'dismissed' });
    expect(await pending).toEqual({ status: 'completed', mock: true });
    expect(await platform.midgame()).toEqual({ status: 'unavailable' });
  });
  it.each([
    ['failedToShow', (h: ShowHandlers) => h.onEvent({ type: 'failedToShow' })],
    ['onError', (h: ShowHandlers) => h.onError(new Error('bridge'))],
  ])('recovers from %s without a reward', async (_name, fail) => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { platform, states, loaded, show } = platformWith();
    loaded('rewarded-live');
    const pending = platform.rewarded();
    await Promise.resolve();
    fail(show('rewarded-live'));
    show('rewarded-live').onEvent({
      type: 'userEarnedReward',
      data: { unitType: 'coin', unitAmount: 1 },
    });
    expect(await pending).toEqual({ status: 'error' });
    expect(states).toEqual(['requesting', 'idle']);
  });
  it('returns unavailable when no ad loads in time and reloads failed ads later', async () => {
    vi.useFakeTimers();
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { sdk, platform, loadFailed } = platformWith();
    const pending = platform.rewarded();
    await vi.advanceTimersByTimeAsync(1_000);
    expect(await pending).toEqual({ status: 'unavailable' });
    expect(sdk.ads.show).not.toHaveBeenCalled();
    loadFailed('rewarded-live');
    const loads = sdk.ads.load.mock.calls.length;
    await vi.advanceTimersByTimeAsync(5_000);
    expect(sdk.ads.load.mock.calls.length).toBe(loads + 1);
  });
  it('times out an ad that never finishes', async () => {
    vi.useFakeTimers();
    const { platform, loaded } = platformWith();
    loaded('rewarded-live');
    const pending = platform.rewarded();
    await vi.advanceTimersByTimeAsync(10_000);
    expect(await pending).toEqual({ status: 'error' });
  });
  it('cancels a pending ad on destroy and ignores late callbacks', async () => {
    const { platform, loaded, show } = platformWith();
    loaded('rewarded-live');
    const pending = platform.rewarded();
    await Promise.resolve();
    const handlers = show('rewarded-live');
    platform.destroy();
    handlers.onEvent({
      type: 'userEarnedReward',
      data: { unitType: 'coin', unitAmount: 1 },
    });
    handlers.onEvent({ type: 'dismissed' });
    expect(await pending).toEqual({ status: 'cancelled' });
  });
  it('turns ads off when the Toss app is too old', async () => {
    const fake = fakeSdk();
    fake.sdk.ads.supported.mockReturnValue(false);
    const { platform, sdk } = platformWith(fake);
    expect(platform.adsAvailable).toBe(false);
    expect(sdk.ads.load).not.toHaveBeenCalled();
    expect(await platform.rewarded()).toEqual({ status: 'unavailable' });
  });
});

describe('Apps in Toss back, exit and safe area', () => {
  it('passes back events, exit and safe area through the platform', async () => {
    const fake = fakeSdk();
    const platform = new PlatformServices(
      services,
      new AppsInTossAdapter(fake.sdk, adIds, timing),
    );
    const back = vi.fn();
    const stopBack = platform.listenBack(back);
    fake.back();
    expect(back).toHaveBeenCalledTimes(1);
    stopBack();
    fake.back();
    expect(back).toHaveBeenCalledTimes(1);

    const insets = vi.fn();
    const stopInsets = platform.listenSafeArea(insets);
    expect(insets).toHaveBeenLastCalledWith({
      top: 44,
      right: 0,
      bottom: 34,
      left: 0,
    });
    fake.safeArea({ top: 0, right: 44, bottom: 0, left: 44 });
    expect(insets).toHaveBeenLastCalledWith({
      top: 0,
      right: 44,
      bottom: 0,
      left: 44,
    });
    stopInsets();

    expect(await platform.exit()).toBe(true);
    expect(fake.sdk.close).toHaveBeenCalledTimes(1);
    platform.destroy();
    expect(await platform.exit()).toBe(false);
  });
  it('keeps web targets on browser behaviour', async () => {
    const platform = new PlatformServices(services);
    expect(platform.handlesBack).toBe(false);
    expect(platform.canExit).toBe(false);
    expect(await platform.exit()).toBe(false);
    expect(typeof platform.listenBack(() => {})).toBe('function');
    expect(typeof platform.listenSafeArea(() => {})).toBe('function');
  });
  it('closes dialogs, pauses play and confirms before leaving', () => {
    const idle = {
      fatal: false,
      busy: false,
      dialogOpen: false,
      playing: false,
    };
    expect(decideBack({ ...idle, fatal: true, dialogOpen: true })).toBe('exit');
    expect(decideBack({ ...idle, busy: true, playing: true })).toBe('ignore');
    expect(decideBack({ ...idle, dialogOpen: true, playing: true })).toBe(
      'close-dialog',
    );
    expect(decideBack({ ...idle, playing: true })).toBe('pause');
    expect(decideBack(idle)).toBe('confirm-exit');
  });
});
