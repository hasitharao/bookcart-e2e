import { expect, type Locator, type Page } from '@playwright/test';

/** The toolbar on every page: search box, Login button (anonymous only), user menu (signed in only). */
export class Header {
  readonly page: Page;
  readonly loginButton: Locator;
  readonly searchBox: Locator;

  constructor(page: Page) {
    this.page = page;
    // The toolbar is first in the DOM, so .first() is safe even on /login, which has a second "Login" button.
    this.loginButton = page.getByRole('button', { name: 'Login' }).first();
    this.searchBox = page.getByPlaceholder('Search books or authors');
  }

  /**
   * The user menu is an <a> without href, so it has no button/link role. We find it by the visible user name.
   * (Clicking the text opens the menu because the click bubbles up to the anchor.)
   */
  userMenu(username: string): Locator {
    return this.page.getByText(username, { exact: true });
  }

  async expectSignedIn(username: string): Promise<void> {
    await expect(this.userMenu(username)).toBeVisible();
    await expect(this.loginButton).toBeHidden();
  }

  async logout(username: string): Promise<void> {
    await this.userMenu(username).click();
    await this.page.getByRole('menuitem', { name: 'Logout' }).click();
    await expect(this.page).toHaveURL(/\/login/);
    await expect(this.loginButton).toBeVisible();
  }

  /* ---- search: suggestions are computed in the browser from the loaded catalogue ---- */
  async search(term: string): Promise<void> {
    await this.searchBox.fill(term);
  }

  searchOption(title: string): Locator {
    return this.page.getByRole('option', { name: title, exact: true });
  }

  /** Choosing a suggestion fills the box with the title and navigates to /search?item=<title>. */
  async searchAndPick(title: string): Promise<void> {
    await this.search(title);
    await this.searchOption(title).click();
  }

  /** Pressing Enter searches for whatever is typed (titles AND authors). */
  async searchAndSubmit(term: string): Promise<void> {
    await this.search(term);
    await this.searchBox.press('Enter');
  }
}
