import { test, expect } from '../../src/fixtures';
import { buildUser } from '../../src/data/user.factory';
import { expectSnackbar } from '../../src/utils/network';

test.describe('Registration', () => {
  test.beforeEach(async ({ registerPage }) => {
    await registerPage.goto();
  });

  test('a new user can register and then log in with the new account', { tag: '@smoke' }, async ({ registerPage, loginPage, header, page }) => {
    const user = buildUser();

    const response = await registerPage.register(user);

    expect(response.ok()).toBeTruthy();
    await expectSnackbar(page, 'Registration successful');
    await expect(page).toHaveURL(/\/login/);

    await loginPage.login(user);
    await header.expectSignedIn(user.username);
  });

  test('refuses a username that is already taken', async ({ registerPage, newUser, page }) => {
    // newUser already exists, so re-using its username must be rejected by the async validator.
    await registerPage.fillForm({ ...buildUser(), username: newUser.username });

    await expect(page.getByText('User Name is not available')).toBeVisible();
  });

  test('refuses mismatching passwords', async ({ registerPage, page }) => {
    await registerPage.fillForm(buildUser(), 'Different-Passw0rd');

    await expect(page.getByText('Password do not match')).toBeVisible();
  });

  test('refuses a weak password', async ({ registerPage, page }) => {
    await registerPage.fillForm(buildUser({ password: 'abc' }));

    await expect(page.getByText(/Password should have minimum 8 characters/)).toBeVisible();
  });
});
