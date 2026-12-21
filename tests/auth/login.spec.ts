import { test, expect } from '../../src/fixtures';
import { buildUser } from '../../src/data/user.factory';

test.describe('Login', () => {
  // "beforeEach": every test in this block starts on the login page.
  test.beforeEach(async ({ loginPage }) => {
    await loginPage.goto();
  });

  test('a registered user can log in and sees their name in the header', { tag: '@smoke' }, async ({ loginPage, header, newUser, page }) => {
    const response = await loginPage.login(newUser);

    expect(response.status()).toBe(200);
    expect((await response.json()).token).toEqual(expect.any(String));
    await expect(page).toHaveURL((url) => url.pathname === '/'); // redirected to the home page
    await header.expectSignedIn(newUser.username);
  });

  test('rejects a wrong password and stays on the login page', async ({ loginPage, newUser, page }) => {
    const response = await loginPage.login({ username: newUser.username, password: 'Wrong-Password-1' });

    expect(response.status()).toBe(401);
    await expect(loginPage.error).toBeVisible();
    await expect(page).toHaveURL(/\/login/);
  });

  test('rejects a username that does not exist', async ({ loginPage, page }) => {
    const response = await loginPage.login(buildUser()); // never registered

    expect(response.status()).toBe(401);
    await expect(loginPage.error).toBeVisible();
    await expect(page).toHaveURL(/\/login/);
  });

  test('a logged-in user can log out', async ({ loginPage, header, newUser }) => {
    await loginPage.login(newUser);
    await header.expectSignedIn(newUser.username);

    await header.logout(newUser.username);

    await expect(header.userMenu(newUser.username)).toBeHidden();
  });
});

test.describe('Access control', () => {
  test('an anonymous visitor is sent to the login page when opening My Orders', async ({ page }) => {
    await page.goto('/myorders');

    await expect(page).toHaveURL(/\/login/);
  });

  test('after logging in the user lands on the page they originally asked for', async ({ loginPage, newUser, page }) => {
    await page.goto('/myorders');
    await expect(page).toHaveURL(/\/login\?returnUrl=/);

    await loginPage.login(newUser);

    await expect(page).toHaveURL(/\/myorders$/);
  });
});
