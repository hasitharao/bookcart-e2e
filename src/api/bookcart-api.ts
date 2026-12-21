import type { APIRequestContext, APIResponse } from '@playwright/test';
import type { TestUser } from '../data/user.factory';

/* ------------------------------------------------------------------------------------------------
 * Shapes and routes below were checked against the BookCart source (Controllers/*.cs, Dto/*.cs).
 * JSON is camelCase (ASP.NET Core default).
 * ---------------------------------------------------------------------------------------------- */
export interface Book {
  bookId: number;
  title: string;
  author: string;
  category: string;
  price: number;
  coverFileName?: string;
}

export interface Category {
  categoryId: number;
  categoryName: string;
}

/** CartItemDto: also the shape of order lines. */
export interface CartItem {
  book: Book;
  quantity: number;
}

export interface Order {
  orderId: string;
  orderDetails: CartItem[];
  cartTotal: number;
  orderDate: string;
}

export interface AuthSession {
  token: string;
  userId: number;
  username: string;
}

/** Fail with a message a human can act on (status, URL, first part of the body). */
export async function assertOk(response: APIResponse, action: string): Promise<void> {
  if (response.ok()) return;
  const body = (await response.text()).slice(0, 300);
  throw new Error(
    `API call failed while trying to ${action}: ${response.status()} ${response.statusText()} ` +
      `(${response.url()}) ${body}`,
  );
}

export function decodeJwtPayload(token: string): Record<string, unknown> {
  const payload = token.split('.')[1] ?? '';
  return JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
}

/**
 * A thin, typed client for the BookCart back-end.
 * Used for two jobs: (1) fast test set-up/verification, (2) the API test suite.
 * Methods ending in `Raw` return the response untouched, so tests can assert on status codes.
 */
export class BookCartApi {
  constructor(private readonly request: APIRequestContext) {}

  private auth(session?: AuthSession) {
    return session ? { Authorization: `Bearer ${session.token}` } : undefined;
  }

  /* ---------- users ---------- */
  registerRaw(user: TestUser, overrides: Record<string, unknown> = {}): Promise<APIResponse> {
    return this.request.post('/api/User', {
      data: {
        firstName: user.firstName,
        lastName: user.lastName,
        username: user.username,
        password: user.password,
        confirmPassword: user.password,
        gender: user.gender,
        ...overrides,
      },
    });
  }

  async register(user: TestUser): Promise<void> {
    await assertOk(await this.registerRaw(user), `register user "${user.username}"`);
  }

  loginRaw(username: string, password: string): Promise<APIResponse> {
    return this.request.post('/api/Login', { data: { username, password } });
  }

  async login(user: Pick<TestUser, 'username' | 'password'>): Promise<AuthSession> {
    const response = await this.loginRaw(user.username, user.password);
    await assertOk(response, `log in as "${user.username}"`);
    const body = await response.json();
    const token: string = body.token;
    // LoginController returns { token, userDetails: { userId, username, userTypeName } }
    return { token, userId: Number(body.userDetails.userId), username: user.username };
  }

  /** Returns true when the username is still FREE (see UserController.ValidateUserName). */
  validateUserNameRaw(username: string): Promise<APIResponse> {
    return this.request.get(`/api/User/validateUserName/${encodeURIComponent(username)}`);
  }

  /* ---------- catalogue ---------- */
  async getBooks(): Promise<Book[]> {
    const response = await this.request.get('/api/Book');
    await assertOk(response, 'load the book catalogue');
    return response.json();
  }

  getBookRaw(bookId: number): Promise<APIResponse> {
    return this.request.get(`/api/Book/${bookId}`);
  }

  getCategoriesRaw(): Promise<APIResponse> {
    return this.request.get('/api/Book/GetCategoriesList');
  }

  /** GET an arbitrary path exactly as given (used to reproduce the client's double-slash URLs). */
  getRaw(path: string): Promise<APIResponse> {
    return this.request.get(path);
  }

  /* ---------- cart (ShoppingCartController; these routes are not [Authorize]d) ---------- */
  addToCartRaw(session: AuthSession, bookId: number): Promise<APIResponse> {
    return this.request.post(`/api/ShoppingCart/AddToCart/${session.userId}/${bookId}`, { headers: this.auth(session) });
  }

  async addToCart(session: AuthSession, bookId: number, times = 1): Promise<void> {
    for (let i = 0; i < times; i++) {
      await assertOk(await this.addToCartRaw(session, bookId), `add book ${bookId} to the cart`);
    }
  }

  /** PUT reduces the quantity by one. */
  decreaseInCartRaw(session: AuthSession, bookId: number): Promise<APIResponse> {
    return this.request.put(`/api/ShoppingCart/${session.userId}/${bookId}`, { headers: this.auth(session) });
  }

  removeFromCartRaw(session: AuthSession, bookId: number): Promise<APIResponse> {
    return this.request.delete(`/api/ShoppingCart/${session.userId}/${bookId}`, { headers: this.auth(session) });
  }

  clearCartRaw(session: AuthSession): Promise<APIResponse> {
    return this.request.delete(`/api/ShoppingCart/${session.userId}`, { headers: this.auth(session) });
  }

  async getCart(session: AuthSession): Promise<CartItem[]> {
    const response = await this.request.get(`/api/ShoppingCart/${session.userId}`, { headers: this.auth(session) });
    await assertOk(response, 'read the cart');
    return response.json();
  }

  async getCartQuantity(session: AuthSession, bookId: number): Promise<number> {
    const items = await this.getCart(session);
    return items.find((item) => item.book.bookId === bookId)?.quantity ?? 0;
  }

  /* ---------- checkout + orders (both [Authorize]d) ---------- */
  checkoutRaw(userId: number, items: CartItem[], cartTotal: number, session?: AuthSession): Promise<APIResponse> {
    return this.request.post(`/api/CheckOut/${userId}`, {
      data: { orderDetails: items, cartTotal },
      headers: this.auth(session),
    });
  }

  getOrdersRaw(userId: number, session?: AuthSession): Promise<APIResponse> {
    return this.request.get(`/api/Order/${userId}`, { headers: this.auth(session) });
  }

  async getOrders(session: AuthSession): Promise<Order[]> {
    const response = await this.getOrdersRaw(session.userId, session);
    await assertOk(response, 'read the order history');
    return response.json();
  }
}

/** Sum of price × quantity, rounded to 2 decimals like the app does. */
export function cartTotal(items: CartItem[]): number {
  return Math.round(items.reduce((sum, item) => sum + item.book.price * item.quantity, 0) * 100) / 100;
}
