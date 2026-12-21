import { test, expect } from '../../src/fixtures';
import { buildAddress, buildUser } from '../../src/data/user.factory';
import { expectSnackbar } from '../../src/utils/network';

/**
 * The headline scenario from the brief: "a seamless user journey from search to checkout".
 * Everything the *user* does goes through the real UI. The API is only used to double-check the outcome.
 * test.step() groups the actions in the HTML report, so a failure tells you which stage broke.
 */
test('journey: register → log in → search → add to cart → check out → see order', { tag: ['@smoke', '@journey'] }, async ({
  registerPage, loginPage, header, homePage, bookDetailsPage, cartPage, checkoutPage, ordersPage, api, catalog, page,
}) => {
  const user = buildUser();
  const book = catalog[0];

  await test.step('register a new account', async () => {
    await registerPage.goto();
    const response = await registerPage.register(user);
    expect(response.ok()).toBeTruthy();
    await expect(page).toHaveURL(/\/login/);
  });

  await test.step('log in', async () => {
    await loginPage.login(user);
    await header.expectSignedIn(user.username);
  });

  await test.step('search for the book and open its details', async () => {
    await homePage.goto();
    await header.searchAndPick(book.title);
    await expect(page).toHaveURL((url) => url.pathname === '/search');
    await homePage.openBook(book.title);
    await bookDetailsPage.expectShowing(book);
  });

  await test.step('add the book to the cart', async () => {
    const response = await bookDetailsPage.addToCart();
    expect(response.ok()).toBeTruthy();
    await cartPage.goto();
    await expect(cartPage.row(book.title)).toBeVisible();
  });

  await test.step('check out', async () => {
    await cartPage.proceedToCheckout();
    const response = await checkoutPage.completeOrder(buildAddress());
    expect(response.ok()).toBeTruthy();
    await expectSnackbar(page, 'Order placed successfully!!!');
    await expect(page).toHaveURL(/\/myorders$/);
  });

  await test.step('the order shows up in My Orders', async () => {
    const session = await api.login(user);
    await expect.poll(async () => (await api.getOrders(session)).length).toBe(1);
    const [order] = await api.getOrders(session);
    expect(order.cartTotal).toBeCloseTo(book.price, 2);
    await ordersPage.expectOrder(order.orderId);
  });
});
