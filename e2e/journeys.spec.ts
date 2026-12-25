import { expect, test } from '@playwright/test'
import { existsSync } from 'node:fs'
import { pages } from '../src/pages'

test.beforeEach(async ({ page }) => {
  // All features, including comparison and links, should still work when suppliers are offline.
  await page.route(/^https:\/\//, (route) => route.abort())
})

test('each bookmark has a static entry and opens independently', async ({ page }) => {
  for (const { path, title } of Object.values(pages)) {
    expect(existsSync('dist' + path + 'index.html')).toBe(true)
    await page.goto(path)
    await expect(page.getByRole('heading', { level: 1 })).toContainText(title)
    await expect(page.getByText('Loading lab…')).toHaveCount(0)
    await expect(page.locator('main > section').first()).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  }
})

test('read about a lowered car, return with Back, then cancel or confirm a reset', async ({
  page,
}) => {
  await page.goto('/')
  await page.getByRole('button', { name: /Toyota/ }).click()
  await page.getByRole('link', { name: /Looks and feel/ }).click()
  await page.getByRole('button', { name: '25 mm' }).click()
  await expect(page.getByRole('heading', { name: /31% → 70%/ })).toBeVisible()
  await page.getByRole('link', { name: 'Why the gap matters' }).click()
  await expect(page).toHaveURL(/\/learn\/#travel$/)
  await page.getByRole('slider', { name: 'Front wheel rise' }).press('ArrowRight')
  await page.goBack()
  await page.reload()
  await expect(page.locator('#lower')).toHaveValue('25')
  await page.getByRole('button', { name: 'Track', exact: true }).click()
  await page.getByRole('button', { name: 'Show the numbers' }).click()
  await page.getByRole('button', { name: 'Log this run' }).click()
  await page.getByRole('button', { name: 'Start over' }).click()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('combobox', { name: 'Test', exact: true })).toHaveValue('circuit-kerbs')
  await page.getByRole('button', { name: 'Start over' }).click()
  await page.getByRole('button', { name: 'Reset car and test' }).click()
  await expect(page.getByRole('button', { name: /Toyota/ })).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('link', { name: /Looks and feel/ }).click()
  await expect(page.locator('#lower')).toHaveValue('0')
  await expect(page.getByText('Fast Road · Undulating road · 80 km/h')).toBeVisible()
  await page.getByRole('link', { name: 'Run log' }).click()
  await expect(page.getByRole('button', { name: 'Load' })).toBeVisible()
})

test('kits keep usable source links and a per-car shortlist after a reload', async ({ page }) => {
  await page.goto('/kits/')
  const row = page.locator('.kit-list li').first()
  await expect(row.getByText('Photo offline')).toBeVisible()
  await expect(row.getByRole('link').first()).toHaveAttribute('href', /^https:\/\//)
  await row.getByRole('button', { name: /Shortlist/ }).click()
  await expect(page.locator('caption')).toContainText('1 of 3')
  await page.reload()
  await expect(page.locator('caption')).toContainText('1 of 3')
  await page.getByRole('button', { name: /Toyota/ }).click()
  await expect(page.getByText(/0\/3 shortlisted/)).toBeVisible()
  await page.getByRole('link', { name: 'Start', exact: true }).click()
  await expect(page.getByRole('link', { name: /Tune in detail/ })).toBeVisible()
})
