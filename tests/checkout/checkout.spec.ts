import { test, expect } from '../../src/fixtures';
import { buildAddress } from '../../src/data/user.factory';
import { expectSnackbar } from '../../src/utils/network';

test.describe('Checkout', () => {
  test('placing an order records it, empties the cart and shows it in My Orders', { tag: '@smoke' }, async ({
    shopper, cartPage, checkoutPage, ordersPage, api, session, catalog, page,
  }) => {
    const [first, second] = catalog;
    await api.addToCart(session, first.bookId, 2); // arrange through the API
    await api.addToCart(session, second.bookId);
    const expectedTotal = first.price * 2 + second.price;
    await cartPage.goto();
    await expect(cartPage.row(first.title)).toBeVisible();

    await cartPage.proceedToCheckout();
    await expect(checkoutPage.summaryItem(first.title)).toBeVisible();
    await expect(checkoutPage.summaryItem(second.title)).toBeVisible();
    const response = await checkoutPage.completeOrder(buildAddress());

    expect(response.ok()).toBeTruthy();
    await expectSnackbar(page, 'Order placed successfully!!!');
    await expect(page).toHaveURL(/\/myorders$/);

    // What the server stored must match what the user bought.
    await expect.poll(async () => (await api.getOrders(session)).length).toBe(1);
    const [order] = await api.getOrders(session);
    expect(order.cartTotal).toBeCloseTo(expectedTotal, 2);
    expect(order.orderDetails.map((line) => [line.book.bookId, line.quantity]).sort()).toEqual(
      [[first.bookId, 2], [second.bookId, 1]].sort(),
    );
    await expect.poll(async () => (await api.getCart(session)).length).toBe(0); // cart was emptied

    await ordersPage.expectOrder(order.orderId);
  });

  test('a user with no purchases sees the empty My Orders page', async ({ shopper, ordersPage, page }) => {
    await ordersPage.goto();

    await ordersPage.expectEmpty();
    await ordersPage.startShopping.click();
    await expect(page).toHaveURL((url) => url.pathname === '/');
  });

  test('the form is locked while the cart is empty', async ({ shopper, checkoutPage }) => {
    // The app calls checkOutForm.disable() when the cart has loaded and is empty.
    await checkoutPage.goto();

    await expect(checkoutPage.name).toBeDisabled();
    await expect(checkoutPage.placeOrderButton).toBeDisabled();
  });

  test('the checkout form rejects a pincode that starts with zero', async ({ shopper, checkoutPage, api, session, catalog, page }) => {
    await api.addToCart(session, catalog[0].bookId); // with an empty cart the form is locked, so give it an item
    await checkoutPage.goto();
    await expect(checkoutPage.summaryItem(catalog[0].title)).toBeVisible(); // the cart has loaded
    await expect(checkoutPage.pincode).toBeEnabled();

    await checkoutPage.pincode.fill('012345');
    await checkoutPage.state.click(); // moving focus marks the pincode field as touched

    await expect(page.getByText('Pincode must have 6 digits only and cannot start with 0')).toBeVisible();
  });
});
