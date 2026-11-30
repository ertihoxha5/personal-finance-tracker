// Run against a disposable, seeded FastAPI database. Never use a personal-data API.
// Start that API on port 8015, then run: node scripts/verify-redesign.mjs
import assert from 'node:assert/strict'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'
import { createServer } from 'vite'
import react from '@vitejs/plugin-react'

const root = fileURLToPath(new URL('../', import.meta.url))
const output = fileURLToPath(new URL('../../output/redesign/', import.meta.url))
const api = 'http://127.0.0.1:8015/api'
await mkdir(output, { recursive: true })
async function json(path, body, method = 'POST') {
  const response = await fetch(api + path, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  assert.ok(response.ok, `${path}: ${await response.clone().text()}`)
  return response.json()
}

// Make repeated runs against this disposable database deterministic.
const existing = await (await fetch(api + '/transactions')).json()
for (const row of existing.filter((item) =>
  ['Lunch review sample', 'Lunch edited sample'].includes(item.note),
)) {
  await json(
    `/accounts/${row.account_id}/transactions/${row.id}`,
    undefined,
    'DELETE',
  )
}
for (const [category, limit] of [
  ['food', '200.00'],
  ['rent', '800.00'],
  ['transport', '100.00'],
]) {
  await json('/budgets', { category, month: '2026-11', limit }, 'PUT')
}
const sample = await json('/transactions', {
  kind: 'expense',
  account_id: 1,
  amount: '15.00',
  date: '2026-11-15',
  category: 'food',
  note: 'Lunch review sample',
})
const server = await createServer({
  root,
  configFile: false,
  plugins: [react()],
  server: {
    host: '127.0.0.1',
    port: 5175,
    strictPort: true,
    proxy: { '/api': 'http://127.0.0.1:8015' },
  },
})
await server.listen()
let browser
const results = []
try {
  browser = await chromium.launch({ channel: 'chrome', headless: true })
  const page = await browser.newPage({
    viewport: { width: 1440, height: 1000 },
  })
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  for (const width of [1440, 768, 375]) {
    await page.setViewportSize({ width, height: width === 375 ? 812 : 1000 })
    for (const [name, route] of [
      ['dashboard', '/'],
      ['transactions', '/transactions'],
      ['budgets', '/budgets'],
      ['accounts', '/accounts'],
    ]) {
      await page.goto(`http://127.0.0.1:5175${route}`)
      await page.waitForLoadState('networkidle')
      await page.screenshot({
        path: `${output}${name}-${width}.png`,
        fullPage: true,
        animations: 'disabled',
      })
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > innerWidth,
      )
      assert.equal(overflow, false, `${name} has page overflow at ${width}px`)
      results.push(`${name}: ${width}px, no page overflow`)
    }
  }
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.goto('http://127.0.0.1:5175/')
  await page.getByRole('link', { name: 'Add transaction', exact: true }).click()
  await page.getByRole('heading', { name: 'New transaction' }).waitFor()
  results.push('Dashboard add action opens the real transaction form')
  await page.goto('http://127.0.0.1:5175/transactions')
  await page
    .getByRole('searchbox', { name: 'Search notes' })
    .fill('Lunch review sample')
  await page
    .getByRole('button', { name: 'Edit transaction ' + sample.id })
    .waitFor()
  await page
    .getByRole('button', { name: 'Edit transaction ' + sample.id })
    .click()
  const editor = page.getByRole('dialog')
  await editor.getByLabel('Note', { exact: true }).fill('Lunch edited sample')
  await page.route(`**/api/accounts/1/transactions/${sample.id}`, (route) =>
    route.fulfill({
      status: 422,
      contentType: 'application/json',
      body: JSON.stringify({
        code: 'invalid_amount',
        field: 'amount',
        message: 'Review the amount.',
      }),
    }),
  )
  await editor.getByRole('button', { name: 'Save changes' }).click()
  await editor.getByText('Review the amount.', { exact: true }).waitFor()
  assert.equal(
    await editor.getByLabel('Note', { exact: true }).inputValue(),
    'Lunch edited sample',
  )
  await page.unroute(`**/api/accounts/1/transactions/${sample.id}`)
  await editor.getByRole('button', { name: 'Save changes' }).click()
  await editor.waitFor({ state: 'hidden' })
  await page
    .getByRole('searchbox', { name: 'Search notes' })
    .fill('Lunch edited sample')
  const exportButton = page.getByRole('button', {
    name: 'Download transactions JSON',
  })
  await page.getByLabel('Export format').selectOption('json')
  await exportButton.waitFor()
  const downloaded = page.waitForEvent('download')
  await exportButton.click()
  const download = await downloaded
  await download.saveAs(`${output}filtered-transactions.json`)
  const rows = JSON.parse(
    await readFile(`${output}filtered-transactions.json`, 'utf8'),
  )
  assert.equal(rows.length, 1)
  assert.equal(rows[0].note, 'Lunch edited sample')
  results.push(
    'Editing retains fields on failure, retries and persists; filtered JSON download matches',
  )
  await page
    .getByRole('button', { name: 'Delete transaction ' + sample.id })
    .click()
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Cancel', exact: true })
    .click()
  assert.equal(
    await page
      .getByRole('button', { name: 'Delete transaction ' + sample.id })
      .evaluate((element) => element === document.activeElement),
    true,
  )
  await page
    .getByRole('button', { name: 'Edit transaction ' + sample.id })
    .waitFor()
  results.push('Transaction delete can be cancelled; dialog returns focus')
  await page.goto('http://127.0.0.1:5175/budgets')
  await page
    .locator('.budget-card')
    .filter({ has: page.getByRole('heading', { name: 'Food', exact: true }) })
    .getByRole('button', { name: 'Edit', exact: true })
    .click()
  const budgetEditor = page.getByRole('dialog')
  assert.equal(
    await budgetEditor.getByLabel('Monthly limit').inputValue(),
    '200.00',
  )
  await budgetEditor.getByLabel('Monthly limit').fill('225.00')
  await budgetEditor.getByRole('button', { name: 'Save budget' }).click()
  await budgetEditor.waitFor({ state: 'hidden' })
  await page.getByRole('button', { name: 'Remove the Food budget' }).click()
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Cancel', exact: true })
    .click()
  results.push(
    'Budget edit is prefilled and saves; deletion requires confirmation',
  )
  await page.goto('http://127.0.0.1:5175/accounts')
  await page.getByRole('button', { name: 'Transfer', exact: true }).click()
  await page.getByLabel('Amount', { exact: true }).fill('10.00')
  await page.getByRole('button', { name: 'Review transfer' }).click()
  await page.getByRole('region', { name: 'Transfer summary' }).waitFor()
  await page.getByRole('button', { name: 'Confirm transfer' }).click()
  await page.getByText(/Moved .* from/).waitFor()
  results.push('Transfer review and atomic backend submission succeed')
  // A failed read must show an error, never an empty state.
  await page.route('**/api/accounts', (route) =>
    route.fulfill({
      status: 500,
      contentType: 'application/json',
      body: JSON.stringify({ message: 'Accounts unavailable for test.' }),
    }),
  )
  await page.goto('http://127.0.0.1:5175/accounts')
  await page
    .getByText('Accounts unavailable for test.', { exact: true })
    .waitFor()
  assert.equal(
    await page.getByText('No accounts yet', { exact: true }).count(),
    0,
  )
  await page.unroute('**/api/accounts')
  await page.getByRole('button', { name: 'Try again', exact: true }).click()
  await page.getByRole('table').first().waitFor()
  results.push('Failed reads are distinct from empty data; retry succeeds')
  assert.deepEqual(errors, [], 'Unexpected browser errors')
  await writeFile(
    `${output}verification.json`,
    JSON.stringify({ results, browserErrors: errors }, null, 2),
  )
  console.log(results.join('\n'))
} finally {
  await browser?.close()
  await server.close()
}
