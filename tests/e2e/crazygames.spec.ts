import { expect, test, type Page } from '@playwright/test';
import type {
  AdCallbacks,
  CrazyGamesSdk,
  CrazyGamesSettings,
} from '../../src/services/crazygames-sdk';
import { quickRound, ui } from './ui';

interface SdkProbe {
  sdkEvents: string[];
  sdkAdCallbacks: AdCallbacks;
  sdkSettingsChanged?: (settings: CrazyGamesSettings) => void;
}

/** Served as JavaScript to exercise the real loader without external network access. */
function sdkDouble(options: {
  environment: 'crazygames' | 'local';
  corrupt: boolean;
}) {
  const probe = window as unknown as SdkProbe;
  const events: string[] = [];
  probe.sdkEvents = events;
  const sdk: CrazyGamesSdk = {
    environment: options.environment,
    init: async () => {
      await new Promise((resolve) => setTimeout(resolve, 100));
      events.push('init');
    },
    game: {
      settings: { muteAudio: true },
      loadingStart: () => {
        events.push('loadingStart');
      },
      loadingStop: () => {
        events.push('loadingStop');
      },
      gameplayStart: () => {
        events.push('gameplayStart');
      },
      gameplayStop: () => {
        events.push('gameplayStop');
      },
      addSettingsChangeListener: (listener) => {
        probe.sdkSettingsChanged = listener;
      },
      removeSettingsChangeListener: () => {
        probe.sdkSettingsChanged = undefined;
      },
    },
    ad: {
      requestAd: (type, callbacks) => {
        events.push(type);
        probe.sdkAdCallbacks = callbacks;
      },
    },
    data: {
      getItem: (key) => {
        events.push('get:' + key);
        const value = localStorage.getItem('sdk:' + key);
        return (
          value ??
          (key.endsWith(':save')
            ? options.corrupt
              ? 'broken'
              : JSON.stringify({ version: 1, data: { best: 12, rounds: 3 } })
            : null)
        );
      },
      setItem: (key, value) => {
        events.push('set:' + key);
        localStorage.setItem('sdk:' + key, value);
      },
      removeItem: (key) => localStorage.removeItem('sdk:' + key),
    },
  };
  window.CrazyGames = { SDK: sdk };
}

async function installSdk(
  page: Page,
  environment: 'crazygames' | 'local' = 'crazygames',
  corrupt = false,
) {
  await page.route('https://sdk.crazygames.com/crazygames-sdk-v3.js', (route) =>
    route.fulfill({
      contentType: 'application/javascript',
      body: `(${sdkDouble.toString()})(${JSON.stringify({ environment, corrupt })});`,
    }),
  );
}
const events = (page: Page) =>
  page.evaluate(() => (window as unknown as SdkProbe).sdkEvents);

test('SDK initializes before Data, then reports loading, gameplay, pause, result and restart', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await installSdk(page);
  await page.goto(quickRound(2));
  await expect(ui(page).mode).toHaveText('MENU');
  await expect(ui(page).best).toHaveText('12');
  await expect(ui(page).rounds).toHaveText('3');
  await expect(ui(page).storageKind).toHaveText('CRAZYGAMES SAVE');
  await expect(ui(page).play).toBeEnabled();
  expect(await events(page)).toEqual([
    'init',
    'get:phaser-web-template:save',
    'get:phaser-web-template:settings',
    'get:phaser-web-template:purchases',
    'loadingStart',
    'loadingStop',
  ]);
  await expect(ui(page).reward).toBeHidden();
  await ui(page).play.click();
  await expect(ui(page).mode).toHaveText('PLAYING');
  await ui(page).pause.click();
  await ui(page).settings.click();
  await ui(page).settingsDone.click();
  await expect(ui(page).pauseOverlay).toBeVisible();
  await ui(page).pause.click();
  await expect(ui(page).mode).toHaveText('RESULT', {
    timeout: 15_000,
  });
  await expect(ui(page).rounds).toHaveText('4');
  const calls = await events(page);
  expect(calls.filter((event) => event.startsWith('gameplay'))).toEqual([
    'gameplayStart',
    'gameplayStop',
    'gameplayStart',
    'gameplayStop',
  ]);
  expect(calls).not.toContain('midgame');
  expect(
    await page.evaluate(() => localStorage.getItem('phaser-web-template:save')),
  ).toBeNull();
  await page.reload();
  await expect(ui(page).rounds).toHaveText('4');
  expect(errors).toEqual([]);
});

test('local demo ads block interaction, recover from failure, and keep demo completion marked mock', async ({
  page,
}) => {
  await installSdk(page, 'local');
  await page.goto('/');
  const request = ui(page).reward;
  await request.click();
  await expect(ui(page).play).toBeDisabled();
  await expect(ui(page).settings).toBeDisabled();
  await page.evaluate(() =>
    (window as unknown as SdkProbe).sdkAdCallbacks.adError({
      code: 'unfilled',
      message: '',
    }),
  );
  await expect(ui(page).notice).toContainText('unavailable');
  await expect(request).toBeEnabled();
  await request.click();
  await page.evaluate(() => {
    const { sdkAdCallbacks } = window as unknown as SdkProbe;
    sdkAdCallbacks.adStarted();
    sdkAdCallbacks.adFinished();
    sdkAdCallbacks.adFinished();
  });
  await expect(ui(page).notice).toContainText(/completed \(Mock/);
  await expect(ui(page).play).toBeEnabled();
});

test('SDK cloud corruption remains protected through gameplay', async ({
  page,
}) => {
  await installSdk(page, 'crazygames', true);
  await page.goto(quickRound(1));
  await expect(ui(page).storageStatus).toContainText('corrupt');
  await ui(page).play.click();
  await expect(ui(page).mode).toHaveText('RESULT', {
    timeout: 15_000,
  });
  expect(await events(page)).not.toContain('set:phaser-web-template:save');
});

test('failed SDK loading leaves a playable session without overwriting local progress', async ({
  page,
}) => {
  await page.route('https://sdk.crazygames.com/crazygames-sdk-v3.js', (route) =>
    route.abort(),
  );
  await page.addInitScript(() =>
    localStorage.setItem('phaser-web-template:save', 'original'),
  );
  await page.goto(quickRound(1));
  await expect(ui(page).storageStatus).toHaveAttribute(
    'data-state',
    'platform-unavailable',
  );
  await ui(page).play.click();
  await expect(ui(page).mode).toHaveText('RESULT', {
    timeout: 15_000,
  });
  expect(
    await page.evaluate(() => localStorage.getItem('phaser-web-template:save')),
  ).toBe('original');
});

for (const kind of ['exception', 'rejection'] as const) {
  test(`${kind} during gameplay stops the round, SDK events, and saving until reload`, async ({
    page,
  }) => {
    await installSdk(page);
    await page.goto(quickRound(3));
    await ui(page).play.click();
    await expect(ui(page).mode).toHaveText('PLAYING');
    await page.evaluate((failure) => {
      setTimeout(() => {
        if (failure === 'rejection')
          void Promise.reject(new Error('fatal review'));
        else throw new Error('fatal review');
      });
    }, kind);
    await expect(ui(page).errorOverlay).toContainText('fatal review');
    await expect(ui(page).mode).toHaveText('PAUSED');
    const controls = ui(page);
    for (const key of [
      'play',
      'pause',
      'home',
      'settings',
      'reward',
      'purchase',
      'fullscreen',
    ] as const) {
      await expect(controls[key]).toBeDisabled();
    }
    await page.keyboard.press('Escape');
    await page.waitForTimeout(3_500);
    await expect(ui(page).mode).toHaveText('PAUSED');
    await expect(ui(page).rounds).toHaveText('3');
    expect(
      (await events(page)).filter((event) => event.startsWith('gameplay')),
    ).toEqual(['gameplayStart', 'gameplayStop']);
    expect(
      (await events(page)).filter((event) => event.startsWith('set:')),
    ).toEqual([]);
    await ui(page).reload.click();
    await expect(ui(page).mode).toHaveText('MENU');
    await expect(ui(page).errorOverlay).toBeHidden();
    await expect(ui(page).play).toBeEnabled();
  });
}

test('a fatal error closes settings so recovery remains accessible', async ({
  page,
}) => {
  await installSdk(page);
  await page.goto('/');
  await ui(page).play.click();
  await ui(page).settings.click();
  await expect(ui(page).settingsDialog).toBeVisible();
  await page.evaluate(() => {
    setTimeout(() => {
      throw new Error('fatal settings');
    });
  });
  await expect(ui(page).errorOverlay).toContainText('fatal settings');
  await expect(ui(page).settingsDialog).not.toBeVisible();
  await expect(ui(page).mode).toHaveText('PAUSED');
  await ui(page).reload.click();
  await expect(ui(page).mode).toHaveText('MENU');
});
