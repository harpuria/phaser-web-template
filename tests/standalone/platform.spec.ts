import { expect, test } from '@playwright/test';

test('standalone saves and restores progress without requesting the SDK', async ({
  page,
}) => {
  const sdkRequests: string[] = [];
  const errors: string[] = [];
  await page.route('https://sdk.crazygames.com/**', (route) => {
    sdkRequests.push(route.request().url());
    return route.abort();
  });
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/?round=1');
  await expect(page.locator('#storage-kind')).toHaveText('LOCAL SAVE');
  await page.locator('#play').click();
  await expect(page.locator('#mode-label')).toHaveText('RESULT', {
    timeout: 15_000,
  });
  await expect(page.locator('#rounds')).toHaveText('1');
  await page.reload();
  await expect(page.locator('#rounds')).toHaveText('1');
  // SDK 없는 배포 빌드에는 광고가 없으므로 보상형 광고 버튼이 숨는다.
  await expect(page.locator('#reward')).toBeHidden();
  expect(sdkRequests).toEqual([]);
  expect(await page.evaluate(() => window.CrazyGames)).toBeUndefined();
  expect(errors).toEqual([]);
});
