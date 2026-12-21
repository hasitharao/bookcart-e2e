import { test, expect } from '../../src/fixtures';
import type { Book } from '../../src/api/bookcart-api';

/** Mirrors the app's rule: a book matches when the term appears in its title or author (case-insensitive). */
const matching = (catalog: Book[], term: string) =>
  catalog.filter((b) => b.title.toLowerCase().includes(term.toLowerCase()) || b.author.toLowerCase().includes(term.toLowerCase()));

test.describe('Search', () => {
  test.beforeEach(async ({ homePage }) => {
    await homePage.goto();
  });

  test('picking a suggestion shows the book with that title', { tag: '@smoke' }, async ({ header, homePage, catalog, page }) => {
    const book = catalog[0];

    await header.searchAndPick(book.title);

    await expect(page).toHaveURL((url) => url.pathname === '/search' && url.searchParams.get('item') === book.title.toLowerCase());
    await homePage.expectShowingOnly(matching(catalog, book.title));
  });

  test('typing an author suggests every book by that author', async ({ header, catalog, page }) => {
    // Prefer an author with several books, so the test proves the list is filtered and not just "one result".
    const book = catalog.find((b) => catalog.filter((x) => x.author === b.author).length > 1) ?? catalog[0];
    const expected = matching(catalog, book.author);

    await header.search(book.author);

    await expect(page.getByRole('option')).toHaveCount(expected.length);
    for (const b of expected) {
      await expect(header.searchOption(b.title)).toBeVisible();
    }
  });

  test('the results page lists exactly the books that match the search term', async ({ homePage, catalog, page }) => {
    const book = catalog.find((b) => catalog.filter((x) => x.author === b.author).length > 1) ?? catalog[0];

    await homePage.gotoSearch(book.author);

    await expect(page).toHaveURL((url) => url.pathname === '/search' && url.searchParams.get('item') === book.author.toLowerCase());
    await homePage.expectShowingOnly(matching(catalog, book.author));
  });

  test('a term that matches nothing shows no suggestions and an empty result page', async ({ header, homePage, catalog, page }) => {
    // Control: a real title DOES produce a suggestion. Without this, "no suggestions" could just mean "search is broken".
    await header.search(catalog[0].title);
    await expect(header.searchOption(catalog[0].title)).toBeVisible();

    await header.search('zzzz-no-such-book-zzzz');
    await expect(page.getByRole('option')).toHaveCount(0);

    await homePage.gotoSearch('zzzz-no-such-book-zzzz');
    await expect(page).toHaveURL((url) => url.pathname === '/search');
    await expect(homePage.noBooksHeading).toBeVisible();
  });

  // SUSPECTED DEFECT, not yet confirmed: the search box handles Enter (keydown.enter -> searchBooks) but also
  // (search) -> cancelSearch(). Chrome fires the `search` event after Enter in a type="search" input, so the user
  // lands on the results page and is immediately sent back to the home page. Confirm by hand, then replace
  // test.fixme with test.fail (documents the bug) or test (once it is fixed).
  test.fixme('pressing Enter searches and stays on the results page', async ({ header, homePage, catalog, page }) => {
    const book = catalog[0];

    await header.searchAndSubmit(book.title);

    await expect(page).toHaveURL((url) => url.pathname === '/search');
    await homePage.expectShowingOnly(matching(catalog, book.title));
  });
});
