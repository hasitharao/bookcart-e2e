import { expect, type Locator, type Page, type Response } from '@playwright/test';
import type { TestUser } from '../data/user.factory';
import { apiCall } from '../utils/network';

export class RegisterPage {
  readonly page: Page;
  readonly firstName: Locator;
  readonly lastName: Locator;
  readonly username: Locator;
  readonly password: Locator;
  readonly confirmPassword: Locator;
  readonly submit: Locator;

  constructor(page: Page) {
    this.page = page;
    this.firstName = page.getByLabel('First name');
    this.lastName = page.getByLabel('Last name');
    this.username = page.getByLabel('User name');
    // ^ anchors matter: "Password" must not also match "Confirm Password".
    this.password = page.getByLabel(/^password/i);
    this.confirmPassword = page.getByLabel('Confirm Password');
    this.submit = page.locator('mat-card-actions').getByRole('button', { name: 'Register' });
  }

  async goto(): Promise<void> {
    await this.page.goto('/register');
    await expect(this.username).toBeVisible();
  }

  async fillForm(user: TestUser, confirmPassword: string = user.password): Promise<void> {
    await this.firstName.fill(user.firstName);
    await this.lastName.fill(user.lastName);
    await this.username.fill(user.username);
    await this.password.fill(user.password);
    await this.confirmPassword.fill(confirmPassword);
    // exact: true because "Male" is a substring of "Female".
    await this.page.getByRole('radio', { name: user.gender, exact: true }).check();
  }

  /** Fills the form, submits, returns the registration API response. */
  async register(user: TestUser): Promise<Response> {
    await this.fillForm(user);
    // The Register button is never disabled: the form silently ignores a submit until it is valid, and the
    // "is this username free?" check runs asynchronously (about 2 s of debounce plus a request).
    // Angular marks the field with the ng-valid class once every validator has finished, so we wait for that
    // state (auto-retrying assertion, not a sleep) before clicking.
    await expect(this.username).toHaveClass(/\bng-valid\b/);
    const [response] = await Promise.all([
      this.page.waitForResponse(apiCall('POST', '/api/user', { exact: true })),
      this.submit.click(),
    ]);
    return response;
  }
}
