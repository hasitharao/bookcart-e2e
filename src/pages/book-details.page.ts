import { expect, type Locator, type Page, type Response } from '@playwright/test';
import type { Book } from '../api/bookcart-api';
import { apiCall } from '../utils/network';

export class BookDetailsPage {
  readonly page: Page;
  readonly detailsCard: Locator;
  readonly addToCartButton: Locator;

  constructor(page: Page) {
    this.page = page;
    // The page also lists "similar books", each with its own Add to Cart button, so scope to the details card.
    this.detailsCard = page.locator('mat-card').filter({ has: page.getByText('Book Details', { exact: true }) }).first();
    this.addToCartButton = this.detailsCard.getByRole('button', { name: /add to cart/i });
  }

  async goto(book: Book): Promise<void> {
    await this.page.goto(`/books/details/${book.bookId}`);
    await this.expectShowing(book);
  }

  async expectShowing(book: Book): Promise<void> {
    await expect(this.page).toHaveURL(new RegExp(`/books/details/${book.bookId}$`));
    await expect(this.detailsCard.getByRole('cell', { name: book.title, exact: true })).toBeVisible();
    await expect(this.detailsCard.getByRole('cell', { name: book.author, exact: true })).toBeVisible();
    await expect(this.addToCartButton).toBeVisible();
  }

  async addToCart(): Promise<Response> {
    const [response] = await Promise.all([
      this.page.waitForResponse(apiCall('POST', '/api/shoppingcart/addtocart')),
      this.addToCartButton.click(),
    ]);
    return response;
  }
}
