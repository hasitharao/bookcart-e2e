import type { Page, Response } from '@playwright/test';
import { expect } from '@playwright/test';

const normalise = (path: string) => path.toLowerCase().replace(/\/+$/, '');

/**
 * Predicates for page.waitForResponse().
 *
 * Why this exists: instead of "click, then sleep 3 seconds and hope the request finished",
 * we start listening for the API call *before* the click and wait for exactly that response.
 * That is dynamic waiting, and it also lets the test assert on the HTTP status.
 *
 *   const [response] = await Promise.all([
 *     page.waitForResponse(apiCall('POST', '/api/login')),
 *     button.click(),
 *   ]);
 *   expect(response.status()).toBe(200);
 */
export function apiCall(method: string, path: string, opts: { exact?: boolean } = {}) {
  const wanted = normalise(path);
  return (response: Response): boolean => {
    if (response.request().method() !== method.toUpperCase()) return false;
    const actual = normalise(new URL(response.url()).pathname);
    return opts.exact ? actual === wanted : actual.startsWith(wanted);
  };
}

/** Any non-GET call under a path (add / update / delete). */
export function apiWrite(path: string) {
  const wanted = normalise(path);
  return (response: Response): boolean =>
    response.request().method() !== 'GET' &&
    normalise(new URL(response.url()).pathname).startsWith(wanted);
}

/**
 * The app confirms most actions with a snackbar that disappears after 2 seconds.
 * Assert it immediately after the action that triggers it, before awaiting anything slow.
 */
export async function expectSnackbar(page: Page, message: string | RegExp): Promise<void> {
  await expect(page.getByText(message)).toBeVisible();
}
