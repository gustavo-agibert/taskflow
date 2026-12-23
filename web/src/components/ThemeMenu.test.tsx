import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ThemeMenu } from './ThemeMenu'

afterEach(() => localStorage.clear()) // runs even when an assertion fails

it('closes once a theme is picked, so the page is usable again', async () => {
  render(<ThemeMenu />)
  await userEvent.click(screen.getByRole('button', { name: /^Theme:/ }))
  await userEvent.click(await screen.findByRole('menuitemradio', { name: 'Dark' }))

  await waitFor(() => expect(screen.queryByRole('menu')).not.toBeInTheDocument())
  expect(screen.getByRole('button', { name: 'Theme: dark' })).toBeInTheDocument()
})
