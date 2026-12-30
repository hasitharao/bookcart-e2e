# BookCart E2E: Playwright + TypeScript

End-to-end, API and visual tests for the BookCart online book store
(roadmap.sh project "e2e test an e-commerce app"), plus a one-command local environment to run them against.

> **Why a local environment?** The public demo (`bookcart.azurewebsites.net`) no longer resolves in DNS, so the tests
> target a copy of the open-source app ([AnkitSharma-007/BookCart](https://github.com/AnkitSharma-007/BookCart))
> that `npm run env:up` builds and starts on `http://localhost:5073`. Same setup on your Mac and in GitHub Actions.

## Prerequisites (macOS)

```bash
brew install node git
brew install --cask docker dotnet-sdk    # Docker Desktop + the .NET SDK
```
Docker Desktop settings: Virtual Machine Manager = *Apple Virtualization framework* and
**"Use Rosetta for x86_64/amd64 emulation"** ticked (SQL Server only ships for Intel chips).
Give Docker at least 4 GB of memory (Settings → Resources).

## Quick start

```bash
npm ci                    # test project dependencies
npx playwright install    # browsers (one time)

npm run env:db            # SQL Server container + database + sample books (about 14 books)
npm run env:app           # builds and runs BookCart on http://localhost:5073 (leave this terminal open)
```

In a **second terminal tab**:

```bash
npm run test:api          # fast sanity check: talks to the API only
npm run test:smoke        # the @smoke tests in Chromium
npm run test:ui           # Playwright UI mode: watch, time-travel, pick locators
```

First `env:app` run: 1 to 3 minutes (Angular build + .NET build). Later runs start in seconds.

| Command | What it does |
|---|---|
| `npm run env:up` | DB + app in the background (what CI uses) |
| `npm run env:down` | Stop the app |
| `npm run env:reset` | Stop the app **and delete the database container** (all test users and orders) |
| `npm test` | Chromium UI tests + API tests |
| `npm run test:cross` | Chromium + Firefox + WebKit |
| `npm run visual:update` / `test:visual` | Create / compare visual baselines |
| `npm run report` | Open the HTML report |
| `npm run codegen` | Record a test by clicking through the app |
| `BASE_URL=http://host:port npm test` | Run against another instance |

## Layout

```
local-env/                 test environment as code
  db-up.sh                 SQL Server in Docker, database, schema, sample books (idempotent)
  app-up.sh                builds + serves Angular front end and ASP.NET Core API on one URL
  apply-fixes.sh           small idempotent patches for upstream defects (see Findings)
  seed-books.sql           the upstream schema script has no books, so we seed our own
src/
  api/bookcart-api.ts      typed API client (register, login, books, cart, checkout, orders)
  fixtures/index.ts        custom `test`: page objects, newUser, session, shopper, catalog, diagnostics
  pages/                   Page Objects: the ONLY place that knows selectors
  data/  utils/  config/   user factory, network helpers, BASE_URL
tests/
  auth/  catalog/  cart/  checkout/  journey/   UI tests
  api/                                          back-end tests (no browser)
  visual/                                       screenshot tests
.github/workflows/e2e.yml  CI: starts the environment from code, then runs every project
```

## How each requirement from the brief is met

| Requirement | Where |
|---|---|
| Login + registration | `tests/auth/` |
| Search by title/author, browse by category | `tests/catalog/` |
| Add / remove / change quantity / clear | `tests/cart/cart.spec.ts` |
| Checkout | `tests/checkout/`, `tests/journey/` |
| Meaningful assertions | URL (including query strings), visibility, exact error and success messages, **HTTP status of the call behind each click**, and server-side state read back through the API (order total and lines, cart contents) |
| Selectors | `getByRole`, `getByLabel`, `getByPlaceholder`, `getByText`. The app has no `data-testid`. Only two Angular Material tag names (`mat-card`, `mat-card-actions`, `mat-list`) are used, never CSS classes or XPath. One state check reads Angular's `ng-valid` class (see `register.page.ts`) |
| Hooks | `test.beforeEach` in specs, `beforeAll/afterAll` in the API spec, fixtures (set-up before `use()`, tear-down after) and an auto fixture that attaches debugging info on failure |
| No flakiness | Zero `sleep`/`waitForTimeout`. Waits are auto-retrying `expect(...)`, `waitForResponse` started *before* the click, and `expect.poll` against the API |
| Independence | Each test registers its own unique user, so carts and orders never overlap. Everything runs fully in parallel |
| Reporting | Native HTML reporter + JUnit XML |
| CI/CD | `.github/workflows/e2e.yml` |
| API tests | `tests/api/` |
| Cross-browser | projects `chromium`, `firefox`, `webkit` |
| Visual testing | `tests/visual/` (project `visual`) |

## What is verified and what is not

Selectors, routes, API paths, request/response shapes, validation rules and UI messages were checked **by reading the
BookCart source** (Angular templates, controllers, DTOs). The TypeScript compiles, all 50 tests are discovered (one is a skipped placeholder for a suspected defect), the shell
scripts parse, and the Angular client installs and builds.

Not yet exercised end to end on a real run: the Docker/SQL Server steps, the .NET build and the tests against a
running instance. Expect to fix small things on the first run, and use UI mode: click the failing test, look at the
screenshot and trace, use the locator picker, and change the page object, never the test.

## Findings (bugs found in the app under test)

| Defect | Evidence | What we do |
|---|---|---|
| **`POST /api/User` returns 200 before the user is saved.** `UserController.Post` calls the async `RegisterUser()` without `await`, so the database write races the end of the request and is often lost (worse on a slow database). Symptoms: a freshly registered user cannot log in, and `validateUserName` still says the name is free. | `Controllers/UserController.cs` (`_userService.RegisterUser(user);` then `return Ok();`). Test: *a user can log in the moment registration returns 200* | `local-env/apply-fixes.sh` patches the two lines in our own copy (idempotent). The test keeps documenting the defect: it fails on an unpatched build. Worth reporting upstream |
| **The category list never loads.** `book.service.ts` builds the URL `"/api/book/" + "/GetCategoriesList"`, i.e. **`/api/book//GetCategoriesList`** (double slash). IIS (the original host) collapsed it; Kestrel answers 404, so the sidebar shows only "All Categories". Same for "similar books". | Playwright trace: sidebar empty. Test: *the double-slash URLs the Angular client really calls are answered* | `local-env/apply-fixes.sh` adds a middleware that collapses duplicate slashes. Worth reporting upstream |
| The database script `DBScript/BookDB.txt` starts with a PowerShell `Scaffold-DbContext` line, never selects a database, and seeds no books. | Running it with `sqlcmd` | `db-up.sh` strips that line, creates `BookStore`, and loads `seed-books.sql` |
| `npm ci` for the Angular client fails on a peer-dependency conflict (NgRx 19 with Angular 20). | `ERESOLVE` | `--legacy-peer-deps` in `app-up.sh` |
| The project folder contains a stray `BookCart.sln` with wrong relative paths. | `MSB3202` with a doubled `BookCart/BookCart` path | `app-up.sh` builds the `.csproj` directly |

## Troubleshooting

| Symptom | Cause / fix |
|---|---|
| `ERR_CONNECTION_REFUSED` in every test | The app is not running. Start `npm run env:app` in another terminal |
| `npm ci` in `ClientApp` fails with `ERESOLVE` | Upstream version mismatch (NgRx 19 vs Angular 20). The script already passes `--legacy-peer-deps` |
| "You must install or update .NET to run this application" | Needs the .NET 9 runtime. The scripts set `DOTNET_ROLL_FORWARD=Major` so a newer runtime works; if that fails, install .NET 9 |
| SQL Server container exits right after start | Rosetta emulation off, or Docker has too little memory. Check `docker logs bookcart-sql` |
| `MSB3202: The project file ... BookCart/BookCart/BookCart.csproj was not found` | The project folder contains a stray `.sln`. `app-up.sh` now builds the `.csproj` directly; make sure you have the latest scripts |
| Catalogue is empty / tests say "fewer than 2 books" | Run `npm run env:db` (it seeds the sample books) |
| Port 5073 or 1433 in use | `APP_PORT=5080 npm run env:app`, and run tests with `BASE_URL=http://localhost:5080` |

## Notes

* **Test data accumulates.** BookCart has no delete-user endpoint; `npm run env:reset` wipes the database container.
* **Visual baselines are per OS.** `npm run visual:update` on your Mac creates `*-darwin.png`. CI is Linux, so the `visual` project is not in the CI run; generate Linux baselines in the official Playwright Docker image to add it.
* **Allure** (optional): `npm i -D allure-playwright`, add `['allure-playwright']` to `reporter`, `brew install allure`.
* **Next steps for an AWS DevOps portfolio:** containerise the app (Dockerfile + docker compose), run it as a CI service container, deploy it to ECS or EC2, and publish the HTML report to S3 + CloudFront using GitHub's OIDC login.

Project page: https://roadmap.sh/projects/e2e-test-ecommerce-app
