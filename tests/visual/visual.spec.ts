import { test, expect } from '@playwright/test';

/**
 * Visual regression: compares a screenshot with a stored "golden" image.
 *
 * We only snapshot pages whose content is static (forms). The catalogue changes whenever the shared demo
 * data changes, which would make snapshots flaky.
 *
 * Baselines are OS-specific (…-darwin.png on your Mac, …-linux.png in CI). Create yours with:
 *     npm run visual:update
 */
for (const route of ['/login', '/register']) {
  test(`layout of ${route} has not changed`, async ({ page }) => {
    await page.goto(route);
    await expect(page.getByRole('button').first()).toBeVisible();
    // Wait for web fonts (including the Material icon font) so icons are not captured as raw text like "visibility".
    await page.evaluate(() => document.fonts.ready);

    await expect(page).toHaveScreenshot(`${route.slice(1)}.png`, { fullPage: true });
  });
}
