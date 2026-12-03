import assert from 'node:assert/strict'
import { after, afterEach, test } from 'node:test'
import { createRequire, Module } from 'node:module'
import { dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { buildSync } from 'esbuild'
import { JSDOM } from 'jsdom'
import React from 'react'

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/' })
globalThis.window = dom.window
globalThis.document = dom.window.document
globalThis.HTMLElement = dom.window.HTMLElement
globalThis.IS_REACT_ACT_ENVIRONMENT = true
const { render, screen, fireEvent, within, cleanup } = await import('@testing-library/react')
const originalFetch = globalThis.fetch
afterEach(() => { cleanup(); globalThis.fetch = originalFetch })
after(() => dom.window.close())

// Compile the actual pages with the project's esbuild, without creating test artifacts.
function component(path) {
  const filename = fileURLToPath(import.meta.url)
  const { outputFiles } = buildSync({
    entryPoints: [fileURLToPath(new URL(path, import.meta.url))], bundle: true,
    write: false, platform: 'node', format: 'cjs', packages: 'external',
    jsx: 'automatic', loader: { '.css': 'empty' },
  })
  const loaded = new Module(filename)
  loaded.filename = filename
  loaded.paths = Module._nodeModulePaths(dirname(filename))
  loaded.require = createRequire(import.meta.url)
  loaded._compile(outputFiles[0].text, filename)
  return loaded.exports.default
}

const Budgets = component('../src/pages/Budgets.jsx')
const Transactions = component('../src/pages/Transactions.jsx')
const Accounts = component('../src/pages/Accounts.jsx')

// The API's DTOs use snake_case and decimal strings (pft/api/*.py); these are the shapes the
// clients in src/api/ turn back into what the screens render.
const ACCOUNTS = [
  { id: 1, name: 'Bank', type: 'bank', opening_balance: '100.00', balance: '67.50', currency: 'EUR', transaction_count: 2 },
]
const TRANSACTIONS = [
  { id: 1, account_id: 1, kind: 'expense', amount: '12.50', currency: 'EUR', date: '2026-11-15', category: 'food', note: 'Lunch with team', transfer_id: '', direction: '' },
]
const NET_WORTH = { currency: 'EUR', net_worth: '67.50', account_count: 1 }

const monthOf = (url) => new URL(url, 'http://localhost').searchParams.get('month')

const budgetsPayload = (url) => {
  const month = monthOf(url)
  return {
    month,
    thresholds: { warning: 80, exceeded: 100 },
    budgets: [
      { category: 'food', month, limit: '200.00', spent: '50.00', remaining: '150.00', usage_percent: 25, status: 'ok' },
    ],
    warnings: [],
  }
}

const reportPayload = (url) => ({
  month: monthOf(url),
  rows: [],
  totals: { planned: '0.00', actual: '0.00', difference: '0.00' },
})

// What pft/api turns a FinanceError into: { code, message, field } with a non-2xx status.
// src/api/http.js rethrows the message on error.message, which is what PageError shows.
const serverError = (message) => Response.json({ code: 'server_error', message }, { status: 500 })

// The retry button must sit in the error block and the API's own text must survive the trip.
function assertAlertShows(alert, message) {
  assert.equal(alert.querySelector('h3').textContent, 'Something went wrong')
  assert.equal(alert.querySelector('p').textContent, message)
  assert.ok(alert.textContent.includes(message))
}

const BUDGETS_ERROR = 'Budgets are temporarily unavailable.'
const TRANSACTIONS_ERROR = 'The transaction list could not be built.'
const ACCOUNTS_ERROR = 'The accounts service is unavailable.'

test('Budgets: a failed list load shows the API message under the shared error heading', async () => {
  globalThis.fetch = async (url) => {
    if (url.startsWith('/api/budgets?')) return serverError(BUDGETS_ERROR)
    if (url.startsWith('/api/reports/budget?')) return Response.json(reportPayload(url))
    if (url === '/api/accounts') return Response.json([])
    assert.fail(`Unexpected request: ${url}`)
  }

  render(React.createElement(Budgets))

  assertAlertShows(await screen.findByRole('alert'), BUDGETS_ERROR)
})

test('Transactions: a failed list load shows the API message under the shared error heading', async () => {
  globalThis.fetch = async (url) => {
    if (url === '/api/accounts') return Response.json(ACCOUNTS)
    if (url === '/api/recurring') return Response.json([])
    if (url.startsWith('/api/transactions')) return serverError(TRANSACTIONS_ERROR)
    assert.fail(`Unexpected request: ${url}`)
  }

  render(React.createElement(Transactions))

  assertAlertShows(await screen.findByRole('alert'), TRANSACTIONS_ERROR)
})

test('Accounts: a failed list load shows the API message under the shared error heading', async () => {
  globalThis.fetch = async (url) => {
    if (url === '/api/accounts') return serverError(ACCOUNTS_ERROR)
    if (url === '/api/net-worth') return Response.json(NET_WORTH)
    assert.fail(`Unexpected request: ${url}`)
  }

  render(React.createElement(Accounts))

  assertAlertShows(await screen.findByRole('alert'), ACCOUNTS_ERROR)
})

test('Budgets: Try again refetches the list and replaces the error with the budgets', async () => {
  let budgetCalls = 0
  globalThis.fetch = async (url) => {
    if (url.startsWith('/api/budgets?')) {
      budgetCalls += 1
      return budgetCalls === 1 ? serverError(BUDGETS_ERROR) : Response.json(budgetsPayload(url))
    }
    if (url.startsWith('/api/reports/budget?')) return Response.json(reportPayload(url))
    if (url === '/api/accounts') return Response.json([])
    assert.fail(`Unexpected request: ${url}`)
  }

  render(React.createElement(Budgets))

  const alert = await screen.findByRole('alert')
  assertAlertShows(alert, BUDGETS_ERROR)
  fireEvent.click(within(alert).getByRole('button', { name: 'Try again' }))

  assert.ok(await screen.findByRole('heading', { level: 3, name: 'Food' }))
  assert.equal(screen.queryByRole('alert'), null)
  assert.equal(budgetCalls, 2)
})

test('Transactions: Try again refetches the rows and replaces the error with them', async () => {
  let transactionCalls = 0
  globalThis.fetch = async (url) => {
    if (url === '/api/accounts') return Response.json(ACCOUNTS)
    if (url === '/api/recurring') return Response.json([])
    if (url.startsWith('/api/transactions')) {
      transactionCalls += 1
      return transactionCalls === 1 ? serverError(TRANSACTIONS_ERROR) : Response.json(TRANSACTIONS)
    }
    assert.fail(`Unexpected request: ${url}`)
  }

  render(React.createElement(Transactions))

  const alert = await screen.findByRole('alert')
  assertAlertShows(alert, TRANSACTIONS_ERROR)
  fireEvent.click(within(alert).getByRole('button', { name: 'Try again' }))

  assert.ok(await screen.findByText('Lunch with team'))
  assert.equal(screen.queryByRole('alert'), null)
  assert.equal(transactionCalls, 2)
})

test('Accounts: Try again refetches the accounts and replaces the error with them', async () => {
  let accountCalls = 0
  globalThis.fetch = async (url) => {
    if (url === '/api/accounts') {
      accountCalls += 1
      return accountCalls === 1 ? serverError(ACCOUNTS_ERROR) : Response.json(ACCOUNTS)
    }
    if (url === '/api/net-worth') return Response.json(NET_WORTH)
    assert.fail(`Unexpected request: ${url}`)
  }

  render(React.createElement(Accounts))

  const alert = await screen.findByRole('alert')
  assertAlertShows(alert, ACCOUNTS_ERROR)
  fireEvent.click(within(alert).getByRole('button', { name: 'Try again' }))

  assert.ok(await screen.findByRole('rowheader', { name: 'Bank' }))
  assert.equal(screen.queryByRole('alert'), null)
  assert.equal(accountCalls, 2)
})

test('Budgets: a pending list load shows the loading status with its label', async () => {
  // Every request hangs, as on a slow or offline network.
  globalThis.fetch = () => new Promise(() => {})

  render(React.createElement(Budgets))

  // All three screens keep a live region of their own (SaveStatus), and Budgets adds the
  // report's placeholder, so the loading region is the one holding this page's label.
  const label = await screen.findByText('Loading budgets…')
  assert.equal(label.className, 'sr-only')
  const status = label.closest('[role="status"]')
  assert.ok(status, 'the label sits inside a status region')
  const withLabel = screen.getAllByRole('status').filter((region) => region.textContent.includes('Loading budgets…'))
  assert.equal(withLabel.length, 1)
  assert.equal(withLabel[0], status)
  assert.ok(status.querySelector('.skeleton[aria-hidden="true"]'))
})
