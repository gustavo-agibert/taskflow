import { render, screen } from '@testing-library/react'
import { reportError } from '@/lib/sentry'
import { AppErrorBoundary } from './AppErrorBoundary'

vi.mock('@/lib/sentry', () => ({ reportError: vi.fn() }))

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
  expect(reportError).toHaveBeenCalledWith(expect.objectContaining({ message: 'render failed' }))
})
