import { test, expect } from '../../src/fixtures';

test.describe('Browse by category', () => {
  test.beforeEach(async ({ homePage }) => {
    await homePage.goto();
  });

  test('choosing a category shows exactly the books of that category', { tag: '@smoke' }, async ({ homePage, catalog }) => {
    // Expected data comes from the API, so the test survives catalogue changes (no hard-coded titles).
    const categories = [...new Set(catalog.map((book) => book.category))];
    test.skip(categories.length < 2, 'Needs at least two categories in the catalogue');
    const [first, second] = categories;
    const inFirst = catalog.filter((book) => book.category === first);
    const inSecond = catalog.filter((book) => book.category === second);

    await homePage.openCategory(first);
    await homePage.expectShowingOnly(inFirst);

    await homePage.openCategory(second);
    await homePage.expectShowingOnly(inSecond);
    await expect(homePage.bookTitle(inFirst[0].title)).toBeHidden();
  });

  test('“All Categories” brings the whole catalogue back', async ({ homePage, catalog, page }) => {
    await homePage.openCategory(catalog[0].category);

    await homePage.categoryItem('All Categories').click();

    await expect(page).toHaveURL((url) => url.pathname === '/');
    await expect(homePage.addToCartButtons).toHaveCount(catalog.length);
  });
});
