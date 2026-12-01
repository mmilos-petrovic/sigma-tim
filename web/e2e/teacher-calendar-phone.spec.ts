import { expect, test } from '@playwright/test'
import { signInAs } from './helpers.ts'

// The calendar of a teacher on a phone (a narrow screen on the desktop project): four days, or one day by the button.
test.use({ viewport: { width: 390, height: 800 }, hasTouch: true })

test.describe('the calendar of a teacher on a phone', () => {
  test('shows four days, and one day on the button, and the arrows then move one day', async ({
    page,
  }) => {
    await signInAs(page, 'Nastavnik')
    await expect(page.getByRole('heading', { name: 'Moj raspored', level: 1 })).toBeVisible()
    const heads = page.locator('.week-calendar').getByRole('columnheader')
    const oneDay = page.getByRole('button', { name: 'Prikaži samo jedan dan' })
    const fourDays = page.getByRole('button', { name: 'Prikaži četiri dana' })

    await expect(oneDay).toBeVisible()
    await expect(heads).toHaveCount(4)

    await oneDay.click()
    await expect(fourDays).toBeVisible()
    await expect(heads).toHaveCount(1)
    const first = await heads.first().innerText()

    // the arrows move one day now
    await page.getByRole('button', { name: 'Sledeći dan' }).click()
    await expect.poll(() => heads.first().innerText()).not.toBe(first)
    await page.getByRole('button', { name: 'Prethodni dan' }).click()
    await expect.poll(() => heads.first().innerText()).toBe(first)

    // the choice is kept for the next visit, and the button brings the four days back
    await page.reload()
    await expect(fourDays).toBeVisible()
    await expect(heads).toHaveCount(1)
    await fourDays.click()
    await expect(oneDay).toBeVisible()
    await expect(heads).toHaveCount(4)
  })
})
