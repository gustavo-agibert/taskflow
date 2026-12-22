import { CombinedGraphQLErrors } from '@apollo/client/errors'
import { applyServerErrors, submitMutation } from './form-errors'

describe('applyServerErrors', () => {
  it('puts known fields on the field (focusing the first) and everything else on the form', () => {
    const setError = vi.fn()
    applyServerErrors(
      [
        { path: ['emailAddress'], message: 'taken' },
        { path: ['password'], message: 'short' },
        { path: ['somethingElse'], message: 'odd' },
        { path: null, message: 'whole form' },
      ],
      setError,
      ['emailAddress', 'password'],
    )

    expect(setError).toHaveBeenCalledWith(
      'emailAddress',
      { type: 'server', message: 'taken' },
      { shouldFocus: true },
    )
    expect(setError).toHaveBeenCalledWith(
      'password',
      { type: 'server', message: 'short' },
      { shouldFocus: false },
    )
    expect(setError).toHaveBeenCalledWith('root.server', { type: 'server', message: 'odd' })
    expect(setError).toHaveBeenCalledWith('root.server', { type: 'server', message: 'whole form' })
  })
})

describe('submitMutation', () => {
  it('returns the payload on success', async () => {
    const payload = { errors: [], user: { id: '1' } }
    expect(await submitMutation(async () => payload, vi.fn(), [])).toBe(payload)
  })

  it('maps errors-as-data and returns null', async () => {
    const setError = vi.fn()
    const result = await submitMutation(
      async () => ({ errors: [{ path: null, message: 'nope' }] }),
      setError,
      [],
    )

    expect(result).toBeNull()
    expect(setError).toHaveBeenCalledWith('root.server', { type: 'server', message: 'nope' })
  })

  it("shows the API's message for GraphQL errors", async () => {
    const setError = vi.fn()
    const error = new CombinedGraphQLErrors({ errors: [{ message: 'Too many attempts' }] })
    await submitMutation(() => Promise.reject(error), setError, [])

    expect(setError).toHaveBeenCalledWith('root.server', {
      type: 'server',
      message: 'Too many attempts',
    })
  })

  it('hides raw network errors behind a friendly message', async () => {
    const setError = vi.fn()
    await submitMutation(() => Promise.reject(new TypeError('Failed to fetch')), setError, [])

    expect(setError).toHaveBeenCalledWith('root.server', {
      type: 'server',
      message: expect.stringContaining('Could not reach the server'),
    })
  })

  it('treats a missing payload as a failure', async () => {
    const setError = vi.fn()
    expect(await submitMutation(async () => null, setError, [])).toBeNull()
    expect(setError).toHaveBeenCalledWith(
      'root.server',
      expect.objectContaining({ type: 'server' }),
    )
  })
})
