<!-- BEGIN MA KAN LIAO ASSESSOR GUIDE -->
# Makan Liao â€” Quick Start & Assessment Guide

Makan Liao is a campus food pre-ordering and pickup application for Singapore Polytechnic. It uses HTML, CSS and vanilla JavaScript, a Node.js/Express backend and PostgreSQL. All commands below are for the **local development/demo environment**, not production.

## 1. Start the application (existing configured database)

Open the **repository root** in VS Code (the folder containing `cicd-project/` and the root `package.json`). Use the latest merged `main` branch. From a clean local checkout:

```powershell
git switch main
git pull --ff-only origin main
npm install
npm run dev
```

Wait for `App listening on port 3000`, then open **[http://localhost:3000/index.html](http://localhost:3000/index.html)**. Keep the terminal running. Use `Ctrl+C` to stop the server. On subsequent launches, only `npm run dev` is needed.

If this is a fresh checkout without a configured database, complete Section 2 once. Do not double-click the physical HTML file: the pages require the running API server.

## 2. First-time local database setup (once only)

Prerequisites: Git, Node.js 24 LTS with npm, PostgreSQL running locally, and a browser. A PostgreSQL administrator or local development user must be able to create and populate a database.

1. Clone the repository if not already cloned:

   ```powershell
   git clone https://github.com/gjr190905-spec/ay2627s2-classDITFT2B06-group3.git
   cd ay2627s2-classDITFT2B06-group3
   npm install
   ```

2. In pgAdmin, create a **new, empty, dedicated local assessment database** named `makan_liao_assessment`. Use your own local PostgreSQL account and password. Do not reuse a database containing important records.
3. Create `cicd-project/.env.dev` with the following settings. Replace the example username, password and port with your actual local PostgreSQL settings (default port is 5432; some team machines use 5434). URL-encode special characters in the password. Do not commit this file.

   ```dotenv
   NODE_ENV=development
   PORT=3000
   DATABASE_URL=postgresql://YOUR_USERNAME:YOUR_PASSWORD@localhost:5432/makan_liao_assessment
   ```

   The development launcher generates a local JWT secret when a valid one is absent. Do not copy another user's secret.
4. Initialise the **new empty assessment database only**. Confirm `.env.dev` targets that database and no conflicting `DATABASE_URL` environment override is set. The reset script drops the target database's `public` schema, recreates it and seeds the catalogue; never use this command on an existing database with data you need.

   ```powershell
   npm --prefix cicd-project run migration:reset
   ```

5. Launch from the repository root:

   ```powershell
   npm run dev
   ```

   The launcher checks/creates the local demo accounts and initialises the How It Works guide. A successful demo-account check reports `8/8 demo accounts verified in the authentication database. No reset performed.` Open the URL in Section 1.

## 3. Demo accounts

These are deliberately seeded **local demonstration accounts**, not personal or production credentials.

| Role / stall | Email | Password |
| --- | --- | --- |
| Customer (Demo Student) | `student.fc6@demo.makanliao.test` | `MakanStudent!2026` |
| Vendor (Canopy Greens) | `stall17@demo.makanliao.test` | `DemoPass!2026` |
| Vendor (Foodgonomy) | `foodgonomy@demo.makanliao.test` | `Foodgonomy@2026` |
| Admin | `admin.fc6@demo.makanliao.test` | `MakanAdmin!2026` |

Sign out before switching roles. To test multiple roles concurrently, use separate browser profiles or separate private browsing sessions. The same stall must be used throughout an order/review workflow. Existing accounts with a changed password or a stall assigned to another owner are not silently overwritten by the demo seeder.

## 4. Quick page access

| Page | URL | Access |
| --- | --- | --- |
| Main application / sign-in | http://localhost:3000/index.html | All roles |
| Create customer account | http://localhost:3000/index.html#signup | Signed-out user |
| Personal account details | http://localhost:3000/index.html#profile | Signed-in account |
| Notification centre | http://localhost:3000/index.html#notifications | Signed-in account |
| How It Works | http://localhost:3000/index.html#how | Shared instructions; edit as admin |
| Customer order history | http://localhost:3000/customer/orders.html | Customer |
| Vendor desk | http://localhost:3000/vendor/home.html | Assigned vendor |
| Vendor reviews | http://localhost:3000/vendor/reviews.html | Assigned vendor |
| Admin dashboard | http://localhost:3000/admin.html | Admin |
| Review moderation | http://localhost:3000/admin.html#reviews | Admin |

Use the visible navigation when possible. Protected pages require the correct authenticated role. The main application and standalone portals are served by the same server.

## 5. Suggested manual assessment sequence

These are test instructions and expected outcomes, not a claim that the current build has passed every test.

| Feature | Steps | Expected result |
| --- | --- | --- |
| Authentication | Create a customer account with a unique email and a valid password; sign out; sign in again. Try incorrect credentials and duplicate registration. | Valid accounts authenticate; invalid requests are rejected. Successful authentication through the main sign-in/sign-up flow shows the branded transition. |
| Profile management | Open My Profile, change a display name or phone number, save, refresh. Try the profile photo control. | Valid changes persist after refresh; role and assigned stall are shown where applicable. |
| Catalogue discovery | Open the customer home page and Food Stalls; if the search restoration is merged, search `yogurt`, select Asian cuisine, try a nonexistent term and clear filters. | Foodgonomy matches the dish search; appropriate cuisine results and an empty-result state appear. If search is not exposed, record this as a scope/integration issue rather than assuming success. |
| Customer ordering | Browse Canopy Greens, select a menu item, choose a pickup window and follow the application's checkout flow. | An order is recorded and is visible in the customer order history and assigned vendor portal. |
| Vendor fulfilment | Sign in as Canopy Greens; open its dashboard and advance the test order through the supported status actions. Use the collection scanner where appropriate. | The customer's order status updates. QR collection should be verified through the actual scanner workflow; do not assume it passes. |
| Notifications | Open the bell or notification centre after an order status or review event. Try mark-as-read and dismiss. | Relevant events are displayed for the intended account; read/dismiss state persists. |
| Review moderation | Submit a rating and comment on an eligible collected customer order. Sign in as admin, open Review Moderation, approve the review; then sign in as the corresponding vendor. | Customer sees moderation status; approved review appears anonymously for the assigned vendor. Pending/rejected reviews must not appear in the approved vendor list. Use a separate eligible review to test rejection. |
| How It Works | Sign in as admin, open How It Works, select Edit Instructions, make a small test edit, save and refresh. Sign in as customer/vendor and reopen the guide. | Published text persists and is visible to other roles without editing controls. Restore the original text after testing if desired. |
| Role access | Sign in as customer and attempt to open admin/vendor-only pages. | Restricted resources do not expose protected data to the wrong role. |

Review and notification lists may initially be empty on a fresh database. Create genuine test orders/events to demonstrate those workflows; do not assume prior screenshots' data exists in a new database.

## 6. Troubleshooting (preserve existing data)

| Symptom | Action |
| --- | --- |
| `ENOENT` / package.json not found | Open the repository root containing the root `package.json`, or open `cicd-project/` and run `npm run dev` there. |
| Database connection error | Check PostgreSQL is running and the host, port, credentials and database in `.env.dev` are correct. |
| Missing-table or review/profile/notification internal server error | Pull latest main; inspect the server terminal. For an existing local database with the base schema already installed, apply the additive feature migrations below. Do not reset existing data. |
| Demo account blocked | Read the seeder's reason. It intentionally refuses to overwrite an existing changed password, incompatible role or different stall owner. Use a fresh dedicated assessment database if necessary. |
| Port 3000 in use | Stop the previous development server; start one instance only. |
| Old navigation or styling | Refresh with `Ctrl+F5` after pulling the latest code; confirm the server is serving the intended checkout. |

If the server reports a missing feature table or column on an existing local development database, stop the server. From the repository root, after checking that `.env.dev` points to the intended local database and no conflicting `DATABASE_URL` is set:

```powershell
node --env-file=cicd-project/.env.dev cicd-project/scripts/apply-feature-migrations.cjs
npm run dev
```

The additive migration helper installs the included feature schema in a transaction. It is not a database reset and does not replace the base schema. If this fails, retain the error output and investigate the actual database issue rather than repeatedly resetting. The currently inspected startup script automatically installs the guide table, not all feature migrations.

## 7. Automated testing (optional)

Run tests against a **separate disposable local PostgreSQL database**. Never point `.env.test` at your development/assessment database: integration and Playwright setup explicitly reset the target schema. Make sure there is no conflicting `DATABASE_URL` environment override and configure `.env.test` to use the disposable database, with `NODE_ENV=test` and `PORT=3001` for browser tests. Stop any existing test server on port 3001 before E2E runs. Supply a local test JWT secret of at least 32 characters if required by the test configuration.

```powershell
npm --prefix cicd-project run test:unit
npm --prefix cicd-project run test:integration
cd cicd-project
npx playwright install chromium
npm run test:e2e
```

Recorded pre-final-integration regression (30 November 2026): 833/838 unit tests and 182/189 integration tests passed. The outstanding failures were in pickup QR issuance/JWT handling and catalogue discovery. This is historical evidence, not the final build's test result. Re-run on the current commit before claiming those issues are resolved. The prior installation also reported 19 moderate dependency audit findings; investigate separately rather than running a forced dependency upgrade before assessment.

<!-- END MA KAN LIAO ASSESSOR GUIDE -->

---

