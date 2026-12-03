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
const { render, screen, within, cleanup } = await import('@testing-library/react')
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

// The three pages share the same loading and error placeholder; these are the exact
// strings each one renders today, so the extraction cannot move the markup.
const NETWORK_MESSAGE = 'The server could not be reached. Check that the API is running.'
const pages = [
  {
    name: 'Transactions',
    page: component('../src/pages/Transactions.jsx'),
    label: 'Loading transactions…',
    errorClass: 'state-message state-error',
    skeletonClass: 'skeleton skeleton-block short',
  },
  {
    name: 'Accounts',
    page: component('../src/pages/Accounts.jsx'),
    label: 'Loading accounts…',
    errorClass: 'card state-message state-error',
    skeletonClass: 'card skeleton skeleton-block short',
  },
  {
    name: 'Budgets',
    page: component('../src/pages/Budgets.jsx'),
    label: 'Loading budgets…',
    errorClass: 'card state-message state-error',
    skeletonClass: 'card skeleton skeleton-block short',
  },
]

for (const { name, page, label, errorClass, skeletonClass } of pages) {
  test(`${name}: a failed load shows a retryable error placeholder`, async () => {
    globalThis.fetch = async () => { throw new Error('Network down') }
    render(React.createElement(page))
    // These pages have alerts of their own (accounts, net worth, report), so the
    // placeholder is found by the heading only this state renders.
    const heading = await screen.findByRole('heading', { level: 3, name: 'Something went wrong' })
    const alert = heading.closest('[role="alert"]')
    assert.ok(alert, 'the heading sits inside an alert')
    assert.equal(alert.className, errorClass)
    assert.equal(heading.textContent, 'Something went wrong')
    assert.equal(alert.querySelector('p').textContent, NETWORK_MESSAGE)
    const retry = within(alert).getByRole('button', { name: 'Try again' })
    assert.equal(retry.type, 'button')
  })

  test(`${name}: a pending load shows a labelled skeleton`, async () => {
    globalThis.fetch = () => new Promise(() => {})
    render(React.createElement(page))
    const srOnly = await screen.findByText(label)
    const status = srOnly.closest('[role="status"]')
    assert.ok(status, 'the label sits inside a status region')
    assert.equal(srOnly.className, 'sr-only')
    const skeleton = status.querySelector('[aria-hidden="true"]')
    assert.ok(skeleton, 'the status region holds the skeleton')
    assert.equal(skeleton.className, skeletonClass)
  })
}
