/**
 * One place for environment-specific settings.
 *
 * The public demo (bookcart.azurewebsites.net) no longer exists, so the default target is a local copy
 * started with `npm run env:up`. Override from the terminal:
 *     BASE_URL=http://localhost:5073 npx playwright test
 */
export const BASE_URL = process.env.BASE_URL ?? 'http://localhost:5073';
