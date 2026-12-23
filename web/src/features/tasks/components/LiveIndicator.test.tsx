import { act, render, screen } from '@testing-library/react'
import { setLiveStatus } from '@/lib/live-status'
import { LiveIndicator } from './LiveIndicator'

afterEach(() => setLiveStatus('connecting'))

it('shows on every screen size, with the word for screen readers', () => {
  render(<LiveIndicator />)
  const status = screen.getByRole('status')
  expect(status).not.toHaveClass('hidden')
  expect(status).toHaveTextContent('Connecting…')

  act(() => setLiveStatus('live'))
  expect(status).toHaveTextContent('Live')
  // Visually just the dot on narrow screens, the word from `sm` up.
  expect(screen.getByText('Live')).toHaveClass('sr-only', 'sm:not-sr-only')
  // Sighted users get the word on hover too.
  expect(status).toHaveAttribute('title', 'Live')
})
