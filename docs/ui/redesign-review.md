# Frontend redesign

The existing React application now uses a consistent light interface. The Python
domain, FastAPI endpoints, SQLite persistence and approved optional-feature gates
are unchanged. All financial records still come from the backend.

## Screens and shared components

- Shell: white desktop sidebar, Lucide outline icons, active navigation, mobile
  navigation grid, connection status, skip link and compact workspace breadcrumb.
- Dashboard: four metrics, monthly selector, add-transaction shortcut, income and
  expense chart, category shares with accessible values and custom date range,
  recent transactions, budget progress, account balances and report exports.
- Transactions: grouped filters, category disclosure, reset, exact signed values,
  add form, edit dialog, confirmed deletion and all existing export formats.
- Budgets: period/limit/spent/remaining values, labeled thresholds, prefilled edit
  dialog, confirmed removal, planned-versus-actual report and spending form.
- Accounts: currencies, balances, account actions and history, improved transfer
  flow with a review step and client-side currency mismatch rejection.
- Shared: design tokens in frontend/src/design.css; PageHeader and AppDialog;
  consistent tables, fields, buttons, notifications, skeletons and confirmations.

Money display now formats the integer portion with BigInt and appends the exact
decimal fraction from API strings. It does not round financial values through a
JavaScript Number. Existing numeric chart coordinates are presentation only.
Form normalization remains string-based. No financial values are stored locally.

## Verification

Frontend regression tests, ESLint and the Vite production build are run for the
change. New focused tests cover currency precision and transfer review/currency
validation. The existing export/filter/validation tests remain in use.

Final result: 114 frontend tests passed; ESLint and production build passed.
All 12 screen/viewport checks passed with no page overflow and no uncaught browser
errors. All six browser workflow checks passed. Python source was unchanged.

The Playwright script in frontend/scripts/verify-redesign.mjs runs real headless
Chrome against FastAPI and a disposable SQLite database. It captures each main
screen at 375, 768 and 1440 pixels and checks for page overflow and browser errors.
It also exercises:

- Dashboard shortcut to the real add form.
- Transaction editing, retained fields on a failed request and successful retry.
- A filtered JSON download with matching content.
- Cancelled deletion and restored keyboard focus.
- Prefilled budget editing and delete confirmation.
- Transfer review followed by a persisted backend transfer.
- Read-error rendering and successful retry, distinct from empty data.

Screenshots and the machine-readable results are in output/redesign. These contain
synthetic records only. The test uses ports 8015 and 5175; the user's backend and
personal database are not used. Do not run this mutation test against personal data.

To reproduce, set PFT_DB_PATH to a disposable database in a separate PowerShell
terminal, initialize with seed=True, and start uvicorn on 8015. From frontend run
`npm run verify:redesign`; the script manages its own Vite server and Chrome.

## Existing API boundaries

- Total balance is the current net worth across accounts; monthly income,
  expenses and net follow the selected report month. No historical-balance
  endpoint was added or estimated.
- Transfers remain atomic backend operations. Cross-currency transfers and
  editing linked transfer pairs are unsupported. The UI prevents currency
  mismatches and offers paired deletion instead of unsupported transfer editing.
- Transaction editing retains account and category, matching the existing
  Accounts client contract. The API continues to validate every save.
- No authentication, external banking, AI features or backend features were added.
