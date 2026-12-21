import { expect, type Locator, type Page, type Response } from '@playwright/test';
import { apiCall } from '../utils/network';

export class HomePage {
  readonly page: Page;
  readonly addToCartButtons: Locator;
  readonly noBooksHeading: Locator;

  constructor(page: Page) {
    this.page = page;
    this.addToCartButtons = page.getByRole('button', { name: /add to cart/i });
    this.noBooksHeading = page.getByRole('heading', { name: 'No books found.' });
  }

  async goto(): Promise<void> {
    const [catalogResponse] = await Promise.all([
      this.page.waitForResponse(apiCall('GET', '/api/book', { exact: true })),
      this.page.goto('/'),
    ]);
    expect(catalogResponse.ok()).toBeTruthy();
    await expect(this.addToCartButtons.first()).toBeVisible();
  }

  /** Opens the search results page directly (what picking a suggestion navigates to), waiting for the catalogue. */
  async gotoSearch(term: string): Promise<void> {
    const [catalogResponse] = await Promise.all([
      this.page.waitForResponse(apiCall('GET', '/api/book', { exact: true })),
      this.page.goto(`/search?item=${encodeURIComponent(term.toLowerCase())}`),
    ]);
    expect(catalogResponse.ok()).toBeTruthy();
  }

  bookTitle(title: string): Locator {
    return this.page.getByText(title, { exact: true }).first();
  }

  /** The card that holds a given title. `.last()` picks the innermost card if cards are ever nested. */
  card(title: string): Locator {
    return this.page.locator('mat-card').filter({ has: this.page.getByText(title, { exact: true }) }).last();
  }

  async openBook(title: string): Promise<void> {
    // Each card has two links (cover image and title); the title link is the one named by the title.
    await this.card(title).getByRole('link', { name: title, exact: true }).click();
  }

  async addToCart(title: string): Promise<Response> {
    const [response] = await Promise.all([
      this.page.waitForResponse(apiCall('POST', '/api/shoppingcart/addtocart')),
      this.card(title).getByRole('button', { name: /add to cart/i }).click(),
    ]);
    return response;
  }

  /** Category entries are <mat-list-item routerLink> elements (no link role), so we find them by their text. */
  categoryItem(name: string): Locator {
    return this.page.locator('mat-list').getByText(name, { exact: true });
  }

  async openCategory(name: string): Promise<void> {
    await this.categoryItem(name).click();
    await expect(this.page).toHaveURL(
      (url) => url.pathname === '/filter' && url.searchParams.get('category') === name.toLowerCase(),
    );
  }

  /** The list shows exactly these books: right count and every title visible. */
  async expectShowingOnly(books: { title: string }[]): Promise<void> {
    await expect(this.addToCartButtons).toHaveCount(books.length);
    for (const book of books) {
      await expect(this.bookTitle(book.title)).toBeVisible();
    }
  }
}
