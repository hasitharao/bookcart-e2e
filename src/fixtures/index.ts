import { test as base, expect } from '@playwright/test';
import { BookCartApi, type AuthSession, type Book } from '../api/bookcart-api';
import { buildUser, type TestUser } from '../data/user.factory';
import { BookDetailsPage } from '../pages/book-details.page';
import { CartPage } from '../pages/cart.page';
import { CheckoutPage } from '../pages/checkout.page';
import { Header } from '../pages/header.component';
import { HomePage } from '../pages/home.page';
import { LoginPage } from '../pages/login.page';
import { OrdersPage } from '../pages/orders.page';
import { RegisterPage } from '../pages/register.page';

type TestFixtures = {
  // page objects
  header: Header;
  loginPage: LoginPage;
  registerPage: RegisterPage;
  homePage: HomePage;
  bookDetailsPage: BookDetailsPage;
  cartPage: CartPage;
  checkoutPage: CheckoutPage;
  ordersPage: OrdersPage;
  // test data / state
  api: BookCartApi;
  /** A brand-new account created through the API (fast). Not logged in in the browser. */
  newUser: TestUser;
  /** API login for `newUser`: gives tests a token + user id for seeding and verifying state. */
  session: AuthSession;
  /** `newUser`, already logged in through the real login form in the browser. */
  shopper: TestUser;
  /** Auto fixture: runs for every test, attaches debugging info when the test fails. */
  diagnostics: void;
};

type WorkerFixtures = {
  /** The book catalogue, loaded once per worker (read-only, so safe to share). */
  catalog: Book[];
};

export const test = base.extend<TestFixtures, WorkerFixtures>({
  /* ---------------- worker-scoped: set up once per worker process ---------------- */
  catalog: [
    async ({ playwright }, use, workerInfo) => {
      const context = await playwright.request.newContext({ baseURL: workerInfo.project.use.baseURL });
      const books = await new BookCartApi(context).getBooks();
      if (books.length < 2) throw new Error('The catalogue returned fewer than 2 books; tests need at least 2.');
      await use(books);
      await context.dispose(); // teardown = "afterAll"
    },
    { scope: 'worker' },
  ],

  /* ---------------- page objects ---------------- */
  header: async ({ page }, use) => { await use(new Header(page)); },
  loginPage: async ({ page }, use) => { await use(new LoginPage(page)); },
  registerPage: async ({ page }, use) => { await use(new RegisterPage(page)); },
  homePage: async ({ page }, use) => { await use(new HomePage(page)); },
  bookDetailsPage: async ({ page }, use) => { await use(new BookDetailsPage(page)); },
  cartPage: async ({ page }, use) => { await use(new CartPage(page)); },
  checkoutPage: async ({ page }, use) => { await use(new CheckoutPage(page)); },
  ordersPage: async ({ page }, use) => { await use(new OrdersPage(page)); },

  /* ---------------- per-test state (set up before, torn down after, every test) ---------------- */
  api: async ({ request }, use) => {
    await use(new BookCartApi(request));
  },

  newUser: async ({ api }, use) => {
    const user = buildUser();
    await api.register(user); // "beforeEach": create a fresh account
    await use(user);
    // "afterEach": BookCart has no delete-user endpoint, so there is nothing to clean up.
    // Independence comes from every test owning a unique user, not from deleting data afterwards.
  },

  session: async ({ api, newUser }, use) => {
    await use(await api.login(newUser));
  },

  shopper: async ({ newUser, loginPage, header }, use) => {
    await loginPage.goto();
    await loginPage.login(newUser);
    await header.expectSignedIn(newUser.username);
    await use(newUser);
  },

  diagnostics: [
    async ({ page }, use, testInfo) => {
      const consoleErrors: string[] = [];
      const serverErrors: string[] = [];
      page.on('console', (message) => {
        if (message.type() === 'error') consoleErrors.push(message.text());
      });
      page.on('response', (response) => {
        if (response.status() >= 500) {
          serverErrors.push(`${response.status()} ${response.request().method()} ${response.url()}`);
        }
      });

      await use();

      // "afterEach": only on failure, attach what a human needs to debug without re-running.
      if (testInfo.status !== testInfo.expectedStatus) {
        await testInfo.attach('final-url', { body: page.url(), contentType: 'text/plain' });
        await testInfo.attach('browser-console-errors', { body: consoleErrors.join('\n') || '(none)', contentType: 'text/plain' });
        await testInfo.attach('server-5xx-responses', { body: serverErrors.join('\n') || '(none)', contentType: 'text/plain' });
      }
    },
    { auto: true },
  ],
});

export { expect };
