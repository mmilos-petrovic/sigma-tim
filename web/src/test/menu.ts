import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

/** Opens the menu in the header of a student or a parent, and returns its items. */
export async function openMenu() {
  await userEvent.click(await screen.findByRole('button', { name: 'Meni' }))
  return within(await screen.findByRole('navigation', { name: 'Meni' }))
}
