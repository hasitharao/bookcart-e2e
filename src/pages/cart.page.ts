import { expect, type Locator, type Page, type Response } from '@playwright/test';
import { apiWrite } from '../utils/network';

export class CartPage {
  readonly page: Page;
  readonly emptyMessage: Locator;
  readonly clearButton: Locator;

  constructor(page: Page) {
    this.page = page;
    this.emptyMessage = page.getByText('Your shopping cart is empty.');
    this.clearButton = page.getByRole('button', { name: 'Clear cart' });
  }

  async goto(): Promise<void> {
    await this.page.goto('/shopping-cart');
  }

  /** One <tr> per cart line (a real table, so the row role works). */
  row(title: string): Locator {
    return this.page.getByRole('row').filter({ has: this.page.getByText(title, { exact: true }) });
  }

  /**
   * The +, - and delete controls are icon-only buttons without aria-labels, so they have no accessible name.
   * Their visible text is the Material icon name, which is the best user-facing handle we have.
   * (If the team adds aria-labels, switch these to getByRole('button', { name: ... }).)
   */
  increaseButton(title: string): Locator {
    return this.row(title).locator('button').filter({ hasText: 'add_circle' });
  }

  decreaseButton(title: string): Locator {
    return this.row(title).locator('button').filter({ hasText: 'remove_circle' });
  }

  deleteButton(title: string): Locator {
    return this.row(title).locator('button').filter({ hasText: 'delete' });
  }

  quantity(title: string): Locator {
    return this.row(title).getByText(/^\s*\d+\s*$/);
  }

  /* ---- actions: each returns the API response so the test can assert on it ---- */
  async increase(title: string): Promise<Response> {
    const [response] = await Promise.all([
      this.page.waitForResponse(apiWrite('/api/shoppingcart')),
      this.increaseButton(title).click(),
    ]);
    return response;
  }

  async decrease(title: string): Promise<Response> {
    const [response] = await Promise.all([
      this.page.waitForResponse(apiWrite('/api/shoppingcart')),
      this.decreaseButton(title).click(),
    ]);
    return response;
  }

  async remove(title: string): Promise<Response> {
    const [response] = await Promise.all([
      this.page.waitForResponse(apiWrite('/api/shoppingcart')),
      this.deleteButton(title).click(),
    ]);
    return response;
  }

  async clear(): Promise<Response> {
    const [response] = await Promise.all([
      this.page.waitForResponse(apiWrite('/api/shoppingcart')),
      this.clearButton.click(),
    ]);
    return response;
  }

  async proceedToCheckout(): Promise<void> {
    await this.page.getByRole('button', { name: 'CheckOut' }).click();
    await expect(this.page).toHaveURL(/\/checkout/);
  }
}
