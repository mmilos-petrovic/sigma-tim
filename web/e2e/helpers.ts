import { expect, type APIRequestContext, type Locator, type Page } from '@playwright/test'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

/** Settings written by `npm run dev:setup` into web/.env.local. */
export function localEnv() {
  const file = join(import.meta.dirname, '..', '.env.local')
  if (!existsSync(file))
    throw new Error('web/.env.local is missing: run `npm run dev` (or `npm run dev:setup`) first.')
  const values: Record<string, string> = {}
  for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
    const match = /^([A-Z0-9_]+)=(.*)$/.exec(line)
    if (match) values[match[1]] = match[2]
  }
  return {
    url: values.VITE_SUPABASE_URL,
    key: values.VITE_SUPABASE_PUBLISHABLE_KEY,
    password: values.VITE_DEV_LOGIN_PASSWORD,
  }
}

export async function signInAs(page: Page, label: string) {
  // signing in starts on the front page (development accounts only appear there while developing)
  await page.goto('/')
  await page.getByRole('button', { name: label, exact: true }).click()
}

export async function signOut(page: Page) {
  // a student and a parent have it in the menu of the header, the others in the header itself
  const menu = page.getByRole('button', { name: 'Meni' })
  if (await menu.isVisible()) await menu.click()
  await page.getByRole('button', { name: 'Odjavi se' }).click()
  // signing out leads to the front page
  await expect(page.getByRole('heading', { name: 'Sigma tim Kruševac', level: 1 })).toBeVisible()
  await expect(page).toHaveURL(/\/$/)
}

/** The access token the app is holding, to ask the API what this account can read. */
export async function accessToken(page: Page): Promise<string> {
  const token = await page.evaluate(() => {
    const key = Object.keys(window.localStorage).find((k) => /^sb-.*-auth-token$/.test(k))
    return key
      ? (JSON.parse(window.localStorage.getItem(key) ?? 'null')?.access_token as string | undefined)
      : undefined
  })
  if (!token) throw new Error('Not signed in: no session in local storage')
  return token
}

export async function readable(
  request: APIRequestContext,
  token: string,
  table: string,
  column: string,
): Promise<string[]> {
  const { url, key } = localEnv()
  const response = await request.get(`${url}/rest/v1/${table}?select=${column}`, {
    headers: { apikey: key, Authorization: `Bearer ${token}` },
  })
  expect(response.ok(), `${table} should be readable`).toBe(true)
  const rows = (await response.json()) as Record<string, string>[]
  return rows.map((row) => row[column]).sort()
}

/** Opens the settings window of a teacher in the list (the gear in their row) and gives the window. */
export async function openTeacherSettings(row: Locator) {
  await row.getByRole('button', { name: /^Podešavanja/ }).click()
  const window = row.page().getByRole('dialog', { name: /^Podešavanja:/ })
  await expect(window).toBeVisible()
  return window
}

/** Does one of the actions in the settings window of a teacher: it opens the window of that action. */
export async function teacherAction(row: Locator, label: string) {
  const window = await openTeacherSettings(row)
  await window.getByRole('button', { name: new RegExp(`^${label}`) }).click()
}

/** Whether the settings window of a teacher has the action; the window is closed again. */
export async function hasTeacherAction(row: Locator, label: string) {
  const window = await openTeacherSettings(row)
  const found = (await window.getByRole('button', { name: new RegExp(`^${label}`) }).count()) > 0
  await row.page().keyboard.press('Escape')
  await expect(window).toBeHidden()
  return found
}
