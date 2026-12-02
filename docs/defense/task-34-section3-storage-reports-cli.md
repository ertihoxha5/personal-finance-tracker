# Task #34 – Documentation input for Section 3: storage, reports, CLI

Draft for Erti Hoxha (Implementation section). Nothing was sent or published; the file and the
screenshot are in the repository only. All data is synthetic (the built-in `init --seed` demo data
plus one expense typed during the check).

## Half-page text: Repository, atomic save, reports and CLI

The program reaches its data only through the abstract `Repository` (`load() -> Ledger`,
`save(ledger)`). Three implementations sit behind it (CSV folder, one JSON file, SQLite) and the
same parametrized tests run against all three. The API and the CLI use `SqliteRepository`. A save
is atomic: SQLite writes everything in one transaction (delete rows, insert the Ledger's rows,
commit), so any error rolls the whole save back. The file repositories write to `.tmp` files, `fsync`,
then `os.replace`, and the CSV set is swapped all-or-nothing with `.bak` recovery. Amounts are stored
as positive integer cents, never floats; the kind (and a transfer's direction) gives the sign.
Reports use the Template Method pattern: `Report.build()` fixes the order `collect()` then
`summarize()`, and `MonthlySummary`, `CategoryReport`, `TrendReport` and `BudgetReport` only fill in
those two steps; every total is computed in integer cents on the server. The CLI (`python -m pft`)
is the outermost layer: argparse parses, `match/case` dispatches, the Ledger is loaded from SQLite,
the domain and services do the work, and the Ledger is saved after a successful change. Every
`FinanceError` becomes `Error: <message>` and exit code 1, never a traceback.

## React deliverable: implementation notes

### SQLite persistence
- Schema in `pft/infrastructure/db.py`: `accounts`, `transactions`, `recurring`, `budgets`,
  `id_counters`. `amount_cents` has `CHECK (amount_cents > 0)`; `(category, month)` is the budget key.
- `LedgerStore` (`pft/api/store.py`) is the only way routes touch data: lock, `load()`, change the
  Ledger, `save()`, then answer. The HTTP response is sent after the commit, so "saved" in React
  means the data is in the file. If a change is rejected or the save fails, nothing is stored.
- `PFT_DB_PATH` selects the database file (used here to point at a throw-away seeded database).

### FastAPI routes (all under `/api`)
- Accounts: `GET/POST /accounts`, `PATCH/DELETE /accounts/{id}`, `GET /net-worth`.
- Transactions: `GET /transactions` (filters and sorting run in the Python predicates),
  `POST /transactions`, `POST /transfers`, `PUT/DELETE /accounts/{id}/transactions/{tx_id}`.
- Reports: `GET /dashboard?month=YYYY-MM`, `GET /reports/categories|budget|trend`; budgets under
  `/budgets`, recurring rules under `/recurring`, exports under `/exports`.
- Error contract (unchanged): `{code, message, field}` with 404 not found, 409 duplicate, 422 invalid,
  500 `storage_error`. A malformed body uses the same shape (`invalid_request`).

### React API client
- `frontend/src/api/http.js` exposes one `request(path, {method, body})`. It sends JSON, reads the
  JSON answer and throws `ApiError {message, field, status, code}`. Server field names are mapped to
  the form's names (`opening_balance` to `openingBalance`).
- The per-feature modules (`accounts.js`, `transactions.js`, `dashboard.js`, `budgets.js`, ...)
  convert DTOs. Amounts stay decimal strings end to end; React never sums money itself.
- The Vite dev server proxies `/api` to `127.0.0.1:8000`, so there is no CORS setup.

### Loading and error handling
- Reads use `useLoad(loader, id)`: states `loading`, `success`, `error`; a superseded response is
  dropped (`cancelled` flag), and data from one id never shows under another.
- Writes show `SaveStatus`: Saving…, All changes saved, or Not saved plus the server message.
- Screens have loading, empty and error states with Try again. Server field errors appear under
  the matching form field.

### Real integration check (Nov 15 2026, seeded synthetic database)
1. Opened Transactions, added an expense through the real form: Checking, 42,50, Food, note
   "Synthetic demo groceries". The page showed "All changes saved".
2. `GET /api/transactions?q=Synthetic` returned the stored row (`amount: "42.50"`, `kind: "expense"`).
3. Stopped the backend, reloaded: the list showed the error state with Try again. Restarted it and
   clicked Try again: the list loaded again and the new row was still there.

![Transactions screen after adding the expense; the list is served by the API from SQLite](img/task-34-integration-transactions.jpg)

Figure: the Transactions list after the add; the new 15 Nov 2026 row comes from SQLite through
`GET /api/transactions`, and "API: ok" shows in the sidebar.

## Check results (newest version of main, Nov 15 2026)
- `ruff check .`: all checks passed. `mypy pft`: no issues in 35 source files.
- `pytest --cov=pft`: 761 passed, 10 skipped, total coverage 96%.
- Frontend: `npm run lint` clean, `npm run build` succeeded, `node --test tests/*.test.mjs`: 112 passed.

## Known limits (be honest in the report)
- The 10 skipped tests need `matplotlib` (optional extra `charts`, not installed here), so
  `infrastructure/charts.py` shows only 42% coverage in this run. One more skip is by design
  (SQLite enforces a foreign key instead).
- Through the Vite proxy a stopped backend returns HTTP 500 with a plain-text body, so the page
  shows the generic "The server could not complete that request." and not the "could not be reached"
  text, which only appears when `fetch` itself fails.
- The CLI screenshots (add expense, monthly report, budget warning, export) and the coverage-report
  screenshot from the plan's steps 2 and 3 are terminal captures I cannot take from here; the commands
  are `python -m pft add expense ...`, `report monthly 2026-11`, `budget list`,
  `export transactions --format csv --out ...` and `pytest --cov=pft`.
- Whole-ledger save on each change is simple and fine at this data size, but it does not scale.
