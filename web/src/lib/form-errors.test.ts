import { applyServerErrors } from './form-errors'

describe('applyServerErrors', () => {
  it('puts known fields on the field and everything else on the form', () => {
    const setError = vi.fn()
    applyServerErrors(
      [
        { path: ['emailAddress'], message: 'taken' },
        { path: ['somethingElse'], message: 'odd' },
        { path: null, message: 'whole form' },
      ],
      setError,
      ['emailAddress'],
    )

    expect(setError).toHaveBeenCalledWith('emailAddress', { type: 'server', message: 'taken' })
    expect(setError).toHaveBeenCalledWith('root.server', { type: 'server', message: 'odd' })
    expect(setError).toHaveBeenCalledWith('root.server', { type: 'server', message: 'whole form' })
  })
})
