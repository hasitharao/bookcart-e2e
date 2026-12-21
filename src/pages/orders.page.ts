import { expect, type Locator, type Page } from '@playwright/test';
import { apiCall } from '../utils/network';

export class OrdersPage {
  readonly page: Page;
  readonly emptyMessage: Locator;
  readonly startShopping: Locator;

  constructor(page: Page) {
    this.page = page;
    this.emptyMessage = page.getByText('Looks like you have not placed any orders !!!');
    this.startShopping = page.getByRole('button', { name: 'Start shopping' });
  }

  /** Opens My Orders and waits for the orders request, so the checks that follow see rendered data. */
  async goto(): Promise<void> {
    await Promise.all([
      this.page.waitForResponse(apiCall('GET', '/api/order')),
      this.page.goto('/myorders'),
    ]);
  }

  async expectEmpty(): Promise<void> {
    await expect(this.emptyMessage).toBeVisible();
    await expect(this.startShopping).toBeVisible();
  }

  /**
   * Each order renders as two table rows (summary + collapsed detail), so counting rows would be misleading.
   * The order id is unique, so we look for its cell instead.
   */
  async expectOrder(orderId: string): Promise<void> {
    await expect(this.page.getByRole('cell', { name: orderId, exact: true })).toBeVisible();
    await expect(this.emptyMessage).toBeHidden();
  }
}
