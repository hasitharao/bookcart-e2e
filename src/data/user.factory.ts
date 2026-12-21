import { randomBytes } from 'node:crypto';

export interface TestUser {
  firstName: string;
  lastName: string;
  username: string;
  password: string;
  gender: 'Male' | 'Female';
}

export interface ShippingAddress {
  name: string;
  line1: string;
  line2: string;
  pincode: string;
  state: string;
}

/**
 * Every test that needs a user gets a brand-new one.
 * Unique usernames are what keep tests independent: no shared account, no leftover cart, no order-history bleed.
 */
export function buildUser(overrides: Partial<TestUser> = {}): TestUser {
  const suffix = randomBytes(4).toString('hex'); // 8 random chars
  return {
    firstName: 'Qa',
    lastName: 'Tester',
    username: `qa${suffix}`,
    // Satisfies the usual "upper + lower + digit, 5+ chars" rule.
    password: 'Passw0rd1',
    gender: 'Male',
    ...overrides,
  };
}

export function buildAddress(overrides: Partial<ShippingAddress> = {}): ShippingAddress {
  return {
    name: 'QA Tester',
    line1: '12 Test Street',
    line2: 'Automation Colony',
    pincode: '500001',
    state: 'Telangana',
    ...overrides,
  };
}
