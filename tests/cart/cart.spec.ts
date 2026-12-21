import { test, expect } from '../../src/fixtures';
import { expectSnackbar } from '../../src/utils/network';

/**
 * Pattern used here: ARRANGE through the API (fast, reliable), ACT through the UI (what we are testing),
 * ASSERT on both the screen and the API (the API is the source of truth for what was really saved).
 *
 * `shopper` logs the browser in as a brand-new user, so each test owns its cart.
 * `expect.poll` re-checks the API until the expected value arrives: dynamic waiting, never sleep().
 */
test.describe('Shopping cart', () => {
  test('adding a book from the home page puts it in the cart', { tag: '@smoke' }, async ({ shopper, homePage, cartPage, api, session, catalog, page }) => {
    const book = catalog[0];
    await homePage.goto();

    const response = await homePage.addToCart(book.title);

    expect(response.ok()).toBeTruthy();
    await expectSnackbar(page, 'One Item added to cart');
    await expect.poll(() => api.getCartQuantity(session, book.bookId)).toBe(1);
    await cartPage.goto();
    await expect(cartPage.row(book.title)).toBeVisible();
    await expect(cartPage.quantity(book.title)).toHaveText('1');
  });

  test('adding a book from its details page puts it in the cart', async ({ shopper, bookDetailsPage, cartPage, api, session, catalog }) => {
    const book = catalog[1];
    await bookDetailsPage.goto(book);

    const response = await bookDetailsPage.addToCart();

    expect(response.ok()).toBeTruthy();
    await expect.poll(() => api.getCartQuantity(session, book.bookId)).toBe(1);
    await cartPage.goto();
    await expect(cartPage.row(book.title)).toBeVisible();
  });

  test('increasing the quantity updates the cart', async ({ shopper, cartPage, api, session, catalog }) => {
    const book = catalog[0];
    await api.addToCart(session, book.bookId); // arrange: quantity 1
    await cartPage.goto();
    await expect(cartPage.quantity(book.title)).toHaveText('1');

    const response = await cartPage.increase(book.title);

    expect(response.ok()).toBeTruthy();
    await expect.poll(() => api.getCartQuantity(session, book.bookId)).toBe(2);
    await expect(cartPage.quantity(book.title)).toHaveText('2');
  });

  test('decreasing the quantity updates the cart', async ({ shopper, cartPage, api, session, catalog, page }) => {
    const book = catalog[0];
    await api.addToCart(session, book.bookId, 2); // arrange: quantity 2
    await cartPage.goto();
    await expect(cartPage.quantity(book.title)).toHaveText('2');

    const response = await cartPage.decrease(book.title);

    expect(response.ok()).toBeTruthy();
    await expectSnackbar(page, 'One item removed from cart');
    await expect.poll(() => api.getCartQuantity(session, book.bookId)).toBe(1);
    await expect(cartPage.quantity(book.title)).toHaveText('1');
  });

  test('the quantity cannot be reduced below one', async ({ shopper, cartPage, api, session, catalog }) => {
    const book = catalog[0];
    await api.addToCart(session, book.bookId); // quantity 1
    await cartPage.goto();

    await expect(cartPage.decreaseButton(book.title)).toBeDisabled();
  });

  test('removing an item takes it out of the cart', async ({ shopper, cartPage, api, session, catalog, page }) => {
    const [keep, drop] = catalog;
    await api.addToCart(session, keep.bookId);
    await api.addToCart(session, drop.bookId);
    await cartPage.goto();
    await expect(cartPage.row(drop.title)).toBeVisible();

    const response = await cartPage.remove(drop.title);

    expect(response.ok()).toBeTruthy();
    await expectSnackbar(page, 'Book removed from cart');
    await expect(cartPage.row(drop.title)).toHaveCount(0);
    await expect.poll(() => api.getCartQuantity(session, drop.bookId)).toBe(0);
    await expect(cartPage.row(keep.title)).toBeVisible(); // the other item is untouched
  });

  test('clearing the cart empties it', async ({ shopper, cartPage, api, session, catalog, page }) => {
    await api.addToCart(session, catalog[0].bookId);
    await api.addToCart(session, catalog[1].bookId);
    await cartPage.goto();
    await expect(cartPage.row(catalog[0].title)).toBeVisible();

    const response = await cartPage.clear();

    expect(response.ok()).toBeTruthy();
    await expectSnackbar(page, 'Cart cleared');
    await expect(cartPage.emptyMessage).toBeVisible();
    await expect.poll(async () => (await api.getCart(session)).length).toBe(0);
  });
});
