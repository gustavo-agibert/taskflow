import { render, screen } from '@testing-library/react'
import { AppErrorBoundary } from './AppErrorBoundary'

function Broken(): never {
  throw new Error('render failed')
}

it('shows a friendly page instead of a blank one when rendering fails', () => {
  vi.spyOn(console, 'error').mockImplementation(() => {}) // React logs the error
  render(
    <AppErrorBoundary>
      <Broken />
    </AppErrorBoundary>,
  )

  expect(screen.getByRole('alert')).toHaveTextContent('Something went wrong')
  expect(screen.getByRole('button', { name: 'Reload' })).toBeInTheDocument()
})
