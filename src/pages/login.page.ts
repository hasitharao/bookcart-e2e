import { expect, type Locator, type Page, type Response } from '@playwright/test';
import type { TestUser } from '../data/user.factory';
import { apiCall } from '../utils/network';

export class LoginPage {
  readonly page: Page;
  readonly username: Locator;
  readonly password: Locator;
  readonly submit: Locator;
  readonly error: Locator;

  constructor(page: Page) {
    this.page = page;
    this.username = page.getByLabel('Username');
    this.password = page.getByLabel('Password');
    // /login also has a "Login" button in the toolbar, so scope to the form's action area.
    this.submit = page.locator('mat-card-actions').getByRole('button', { name: 'Login' });
    this.error = page.getByText('Login Failed. Username or Password is incorrect.');
  }

  async goto(): Promise<void> {
    await this.page.goto('/login');
    await expect(this.submit).toBeVisible();
  }

  /** Fills the form, submits, and returns the login API response so the test can assert on it. */
  async login(credentials: Pick<TestUser, 'username' | 'password'>): Promise<Response> {
    await this.username.fill(credentials.username);
    await this.password.fill(credentials.password);
    const [response] = await Promise.all([
      this.page.waitForResponse(apiCall('POST', '/api/login')),
      this.submit.click(),
    ]);
    return response;
  }
}
