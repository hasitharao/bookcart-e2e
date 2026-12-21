import { test, expect, type APIRequestContext } from '@playwright/test';
import { BookCartApi, cartTotal, decodeJwtPayload, type AuthSession, type Book } from '../../src/api/bookcart-api';
import { BASE_URL } from '../../src/config/env';
import { buildUser } from '../../src/data/user.factory';

/**
 * Back-end tests: no browser, so they run in about a second each.
 * They also act as an early-warning system: if one of these fails, the UI tests will fail too,
 * and you already know the cause is the server and not a selector.
 *
 * Hooks used: beforeAll / afterAll for the read-only data shared by the whole file.
 * Anything that changes data (register, cart, orders) creates its own user inside the test.
 */
let context: APIRequestContext;
let api: BookCartApi;
let books: Book[];

test.beforeAll(async ({ playwright }) => {
  context = await playwright.request.newContext({ baseURL: BASE_URL });
  api = new BookCartApi(context);
  books = await api.getBooks();
});

test.afterAll(async () => {
  await context.dispose();
});

/** A fresh, registered and logged-in user. */
async function newSession(): Promise<AuthSession> {
  const user = buildUser();
  await api.register(user);
  return api.login(user);
}

test.describe('Catalogue', () => {
  test('GET /api/Book returns books with the expected shape', async () => {
    expect(books.length).toBeGreaterThan(1);
    expect(books[0]).toMatchObject({
      bookId: expect.any(Number),
      title: expect.any(String),
      author: expect.any(String),
      category: expect.any(String),
      price: expect.any(Number),
    });
  });

  test('GET /api/Book/{id} returns the same book as the list', async () => {
    const expected = books[0];

    const response = await api.getBookRaw(expected.bookId);

    expect(response.status()).toBe(200);
    expect(await response.json()).toMatchObject({ bookId: expected.bookId, title: expected.title });
  });

  test('GET /api/Book/{id} answers 404 for a book that does not exist', async () => {
    const response = await api.getBookRaw(999_999);

    expect(response.status()).toBe(404);
  });

  test('every category used by a book is in the category list', async () => {
    const response = await api.getCategoriesRaw();

    expect(response.status()).toBe(200);
    const categories: { categoryName: string }[] = await response.json();
    const names = categories.map((c) => c.categoryName.toLowerCase());
    for (const book of books) {
      expect(names, `category of "${book.title}"`).toContain(book.category.toLowerCase());
    }
  });
});

test.describe('Client URL quirks', () => {
  test('the double-slash URLs the Angular client really calls are answered', async ({}, testInfo) => {
    // Regression test for an upstream defect: book.service.ts builds "/api/book/" + "/GetCategoriesList".
    // IIS collapsed the double slash; Kestrel answers 404 and the category sidebar stays empty.
    // The local environment adds a small middleware that collapses duplicate slashes.
    testInfo.annotations.push({ type: 'defect', description: 'client requests /api/book//GetCategoriesList' });

    const categories = await api.getRaw('/api/book//GetCategoriesList');
    expect(categories.status()).toBe(200);
    expect((await categories.json()).length).toBeGreaterThan(0);

    const similar = await api.getRaw(`/api/book//GetSimilarBooks/${books[0].bookId}`);
    expect(similar.status()).toBe(200);
  });
});

test.describe('Users and authentication', () => {
  test('a registered user can log in and receives a JWT that identifies them', async () => {
    const user = buildUser();
    await api.register(user);

    const response = await api.loginRaw(user.username, user.password);

    expect(response.status()).toBe(200);
    const body = await response.json();
    expect(body.token).toMatch(/^[\w-]+\.[\w-]+\.[\w-]+$/); // header.payload.signature
    expect(body.userDetails).toMatchObject({ username: user.username, userId: expect.any(Number) });
    expect(Number(decodeJwtPayload(body.token).userId)).toBe(body.userDetails.userId);
  });

  test('a user can log in the moment registration returns 200 (the user is already saved)', async ({}, testInfo) => {
    // Regression test for an upstream defect: POST /api/User used to return 200 before the INSERT finished
    // (the controller did not `await` RegisterUser). The local environment patches it; against an unpatched
    // build this test fails, which is exactly what a durable-registration check should do.
    testInfo.annotations.push({ type: 'defect', description: 'UserController.Post does not await RegisterUser()' });
    const user = buildUser();

    const registered = await api.registerRaw(user);
    expect(registered.status()).toBe(200);

    // No polling and no retries on purpose: the data must exist at the instant the 200 arrives.
    expect(await (await api.validateUserNameRaw(user.username)).json()).toBe(false); // name is now taken
    expect((await api.loginRaw(user.username, user.password)).status()).toBe(200);
  });

  test('a wrong password is rejected with 401', async () => {
    const user = buildUser();
    await api.register(user);

    const response = await api.loginRaw(user.username, 'Wrong-Password-1');

    expect(response.status()).toBe(401);
  });

  test('an unknown user is rejected with 401', async () => {
    const response = await api.loginRaw(buildUser().username, 'Passw0rd1');

    expect(response.status()).toBe(401);
  });

  test('registration refuses a weak password', async () => {
    const response = await api.registerRaw(buildUser({ password: 'abc' }), { confirmPassword: 'abc' });

    expect(response.status()).toBe(400);
  });

  test('registration refuses mismatching passwords', async () => {
    const response = await api.registerRaw(buildUser(), { confirmPassword: 'Different-Passw0rd1' });

    expect(response.status()).toBe(400);
  });

  test('the username check says "free" for a new name and "taken" for an existing one', async () => {
    const taken = buildUser();
    await api.register(taken);
    const free = buildUser();

    expect(await (await api.validateUserNameRaw(free.username)).json()).toBe(true);
    expect(await (await api.validateUserNameRaw(taken.username)).json()).toBe(false);
  });
});

test.describe('Protected endpoints', () => {
  test('order history requires a token', async () => {
    const session = await newSession();

    expect((await api.getOrdersRaw(session.userId)).status()).toBe(401); // no token
    const withToken = await api.getOrdersRaw(session.userId, session);
    expect(withToken.status()).toBe(200);
    expect(await withToken.json()).toEqual([]); // a new user has no orders
  });

  test('checkout requires a token', async () => {
    const session = await newSession();
    await api.addToCart(session, books[0].bookId);
    const items = await api.getCart(session);

    const response = await api.checkoutRaw(session.userId, items, cartTotal(items)); // no token

    expect(response.status()).toBe(401);
  });
});

test.describe('Shopping cart', () => {
  test('adding the same book twice increases its quantity', async () => {
    const session = await newSession();
    const book = books[0];

    expect((await api.addToCartRaw(session, book.bookId)).ok()).toBe(true);
    expect(await api.getCartQuantity(session, book.bookId)).toBe(1);

    expect((await api.addToCartRaw(session, book.bookId)).ok()).toBe(true);
    expect(await api.getCartQuantity(session, book.bookId)).toBe(2);
  });

  test('decreasing reduces the quantity by one', async () => {
    const session = await newSession();
    const book = books[0];
    await api.addToCart(session, book.bookId, 2);

    expect((await api.decreaseInCartRaw(session, book.bookId)).ok()).toBe(true);

    expect(await api.getCartQuantity(session, book.bookId)).toBe(1);
  });

  test('removing deletes one line and leaves the others', async () => {
    const session = await newSession();
    const [keep, drop] = books;
    await api.addToCart(session, keep.bookId);
    await api.addToCart(session, drop.bookId);

    expect((await api.removeFromCartRaw(session, drop.bookId)).ok()).toBe(true);

    expect(await api.getCartQuantity(session, drop.bookId)).toBe(0);
    expect(await api.getCartQuantity(session, keep.bookId)).toBe(1);
  });

  test('clearing empties the whole cart', async () => {
    const session = await newSession();
    await api.addToCart(session, books[0].bookId);
    await api.addToCart(session, books[1].bookId);

    expect((await api.clearCartRaw(session)).ok()).toBe(true);

    expect(await api.getCart(session)).toEqual([]);
  });
});

test.describe('Orders', () => {
  test('an authenticated checkout stores an order with the right total', async () => {
    const session = await newSession();
    await api.addToCart(session, books[0].bookId, 2);
    await api.addToCart(session, books[1].bookId);
    const items = await api.getCart(session);
    const total = cartTotal(items);

    const response = await api.checkoutRaw(session.userId, items, total, session);

    expect(response.status()).toBe(200);
    const orders = await api.getOrders(session);
    expect(orders).toHaveLength(1);
    expect(orders[0].cartTotal).toBeCloseTo(total, 2);
    expect(orders[0].orderDetails).toHaveLength(2);
    expect(orders[0].orderId).toMatch(/^\d{3}-\d{6}$/);
  });
});
