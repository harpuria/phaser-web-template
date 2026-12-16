import { afterEach, describe, expect, it, vi } from 'vitest';
import { Store, type StoragePort } from '../../src/core/store';
import {
  MockAdapter,
  PlatformServices,
  type EntitlementResult,
  type PlatformAdapter,
  type ServiceResult,
} from '../../src/services/platform';
import { purchasesSchema, RemoveAds } from '../../src/services/removeAds';

const options = {
  development: false,
  mock: false,
  ads: true,
  billing: true,
  analytics: false,
};
const key = 'game:purchases';

function memory(initial?: string): StoragePort & { data: Map<string, string> } {
  const data = new Map<string, string>();
  if (initial) data.set(key, initial);
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
    removeItem: (k) => void data.delete(k),
  };
}

/** 실제 플랫폼을 흉내 내는 Adapter: 결과는 mock: false다. */
function realAdapter(
  purchase: ServiceResult = { status: 'completed', mock: false },
  entitlements: EntitlementResult = {
    status: 'completed',
    mock: false,
    products: [],
  },
) {
  const midgame = vi.fn(async (started: () => void): Promise<ServiceResult> => {
    started();
    return { status: 'completed', mock: false };
  });
  const adapter: PlatformAdapter = {
    environment: 'crazygames',
    capabilities: { ads: true, billing: true, analytics: false },
    rewarded: midgame,
    midgame,
    purchase: async () => purchase,
    entitlements: async () => entitlements,
    track() {},
  };
  return { adapter, midgame };
}

function setup(adapter: PlatformAdapter, storage = memory()) {
  const platform = new PlatformServices(options, adapter);
  const store = new Store(storage, key, purchasesSchema);
  const removeAds = new RemoveAds(platform, store, 'remove_ads');
  return { platform, removeAds, storage };
}

afterEach(() => vi.useRealTimers());

describe('remove ads', () => {
  it('a real purchase removes midgame ads, keeps rewarded ads and is saved', async () => {
    const { adapter, midgame } = realAdapter();
    const { platform, removeAds, storage } = setup(adapter);
    const onChange = vi.fn();
    removeAds.onChange = onChange;
    expect(await removeAds.buy()).toEqual({ status: 'completed', mock: false });
    expect(removeAds.owned).toBe(true);
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(JSON.parse(storage.data.get(key)!)).toEqual({
      version: 1,
      data: { removeAds: true },
    });
    expect(await platform.midgame()).toEqual({ status: 'unavailable' });
    expect(midgame).not.toHaveBeenCalled();
    platform.consent = true;
    expect((await platform.rewarded()).status).toBe('completed');
  });

  it('applies the saved purchase before the platform answers', async () => {
    const storage = memory('{"version":1,"data":{"removeAds":true}}');
    const { adapter, midgame } = realAdapter(undefined, { status: 'error' });
    const { platform, removeAds } = setup(adapter, storage);
    expect(removeAds.owned).toBe(true);
    expect(await platform.midgame()).toEqual({ status: 'unavailable' });
    // A failed lookup (offline) keeps the cached purchase.
    await removeAds.restore();
    expect(removeAds.owned).toBe(true);
    expect(midgame).not.toHaveBeenCalled();
  });

  it('a real entitlement lookup wins over the cache (restore and refund)', async () => {
    const restored = setup(
      realAdapter(undefined, {
        status: 'completed',
        mock: false,
        products: ['remove_ads'],
      }).adapter,
    );
    await restored.removeAds.restore();
    expect(restored.removeAds.owned).toBe(true);
    expect(restored.storage.data.get(key)).toContain('"removeAds":true');

    const refunded = setup(
      realAdapter().adapter,
      memory('{"version":1,"data":{"removeAds":true}}'),
    );
    await refunded.removeAds.restore();
    expect(refunded.removeAds.owned).toBe(false);
    expect(refunded.storage.data.get(key)).toContain('"removeAds":false');
  });

  it.each(['cancelled', 'error', 'unavailable'] as const)(
    'a %s purchase changes nothing',
    async (status) => {
      const { platform, removeAds, storage } = setup(
        realAdapter({ status }).adapter,
      );
      expect(await removeAds.buy()).toEqual({ status });
      expect(removeAds.owned).toBe(false);
      expect(storage.data.has(key)).toBe(false);
      expect((await platform.midgame()).status).toBe('completed');
    },
  );

  it('a mock purchase lasts for the session only and is never saved', async () => {
    vi.useFakeTimers();
    const storage = memory();
    const platform = new PlatformServices({
      ...options,
      development: true,
      mock: true,
    });
    expect(platform.adapter).toBeInstanceOf(MockAdapter);
    const removeAds = new RemoveAds(
      platform,
      new Store(storage, key, purchasesSchema),
      'remove_ads',
    );
    const pending = removeAds.buy();
    await vi.runAllTimersAsync();
    expect(await pending).toEqual({ status: 'completed', mock: true });
    expect(removeAds.owned).toBe(true);
    expect(await removeAds.restore()).toEqual({
      status: 'completed',
      mock: true,
      products: ['remove_ads'],
    });
    expect(storage.data.has(key)).toBe(false);
  });

  it('is unavailable without billing (production default and CrazyGames today)', async () => {
    const platform = new PlatformServices(options);
    const removeAds = new RemoveAds(
      platform,
      new Store(memory(), key, purchasesSchema),
      'remove_ads',
    );
    expect(await removeAds.buy()).toEqual({ status: 'unavailable' });
    expect(await removeAds.restore()).toEqual({ status: 'unavailable' });
    expect(removeAds.owned).toBe(false);
  });
});
