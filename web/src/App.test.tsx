import { render, screen } from '@testing-library/react'
import App from './App'

describe('App', () => {
  afterEach(() => vi.restoreAllMocks())

  it('shows the API as up when GraphQL answers pong', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ data: { ping: 'pong' } })),
    )
    render(<App />)
    expect(await screen.findByText('API: up')).toBeInTheDocument()
  })

  it('shows the API as down when the request fails', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('offline'))
    render(<App />)
    expect(await screen.findByText('API: down')).toBeInTheDocument()
  })
})
