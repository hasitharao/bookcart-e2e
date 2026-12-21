import { expect, type Locator, type Page, type Response } from '@playwright/test';
import type { ShippingAddress } from '../data/user.factory';
import { apiCall } from '../utils/network';

export class CheckoutPage {
  readonly page: Page;
  readonly name: Locator;
  readonly addressLine1: Locator;
  readonly addressLine2: Locator;
  readonly pincode: Locator;
  readonly state: Locator;
  readonly placeOrderButton: Locator;

  constructor(page: Page) {
    this.page = page;
    this.name = page.getByLabel('Name');
    this.addressLine1 = page.getByLabel('Address Line 1');
    this.addressLine2 = page.getByLabel('Address Line 2');
    this.pincode = page.getByLabel('Pincode');
    this.state = page.getByLabel('State');
    this.placeOrderButton = page.getByRole('button', { name: 'Place Order' });
  }

  async goto(): Promise<void> {
    await this.page.goto('/checkout');
    await expect(this.placeOrderButton).toBeVisible();
  }

  /** The order summary table next to the form lists every item that will be ordered. */
  summaryItem(title: string): Locator {
    return this.page.getByRole('cell', { name: title, exact: true });
  }

  async fillAddress(address: ShippingAddress): Promise<void> {
    await this.name.fill(address.name);
    await this.addressLine1.fill(address.line1);
    await this.addressLine2.fill(address.line2);
    await this.pincode.fill(address.pincode);
    await this.state.fill(address.state);
  }

  /** Fills the address, places the order, returns the checkout API response. */
  async completeOrder(address: ShippingAddress): Promise<Response> {
    await this.fillAddress(address);
    const [response] = await Promise.all([
      this.page.waitForResponse(apiCall('POST', '/api/checkout')),
      this.placeOrderButton.click(),
    ]);
    return response;
  }
}
