import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MeQuery, SignInMutation, SignOutMutation, SignUpMutation } from './operations'
import { renderApp } from '@/test/render'
import { signedIn, signedOut, user } from '@/test/mocks'

const payload = (fields: object) => ({ __typename: 'SignUpPayload', ...fields })

describe('route guards', () => {
  it('sends signed-out visitors to sign in', async () => {
    const { router } = renderApp('/tasks', [signedOut])

    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/sign-in')
  })

  it('sends signed-in users away from the auth pages', async () => {
    const { router } = renderApp('/sign-in', [signedIn])

    expect(await screen.findByRole('heading', { name: 'Tasks' })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/tasks')
  })
})

describe('session errors', () => {
  it("shows a retry state instead of 'signed out' when the session can't be checked", async () => {
    const { router } = renderApp('/tasks', [
      { request: { query: MeQuery }, error: new Error('Failed to fetch') },
      signedIn,
    ])

    expect(await screen.findByRole('alert')).toHaveTextContent("We couldn't check your session")
    expect(router.state.location.pathname).toBe('/tasks')

    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByRole('heading', { name: 'Tasks' })).toBeInTheDocument()
  })
})

describe('sign up', () => {
  it('shows top-level errors such as rate limiting', async () => {
    const variables = {
      emailAddress: 'ada@example.com',
      password: 's3cret-pass',
      passwordConfirmation: 's3cret-pass',
    }
    renderApp('/sign-up', [
      signedOut,
      {
        request: { query: SignUpMutation, variables },
        result: {
          errors: [
            { message: 'Too many attempts, try again later', extensions: { code: 'RATE_LIMITED' } },
          ],
        },
      },
    ])
    await userEvent.type(await screen.findByLabelText('Email address'), variables.emailAddress)
    await userEvent.type(screen.getByLabelText('Password'), variables.password)
    await userEvent.type(screen.getByLabelText('Confirm password'), variables.passwordConfirmation)
    await userEvent.click(screen.getByRole('button', { name: 'Create account' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Too many attempts')
  })

  it('validates on the client before calling the API', async () => {
    renderApp('/sign-up', [signedOut])
    await userEvent.click(await screen.findByRole('button', { name: 'Create account' }))

    expect(await screen.findByText('Enter a valid email address')).toBeInTheDocument()
    expect(screen.getByText('Use at least 8 characters')).toBeInTheDocument()
    expect(screen.getByLabelText('Email address')).toHaveAttribute('aria-invalid', 'true')
  })

  it("flags passwords that don't match", async () => {
    renderApp('/sign-up', [signedOut])
    await userEvent.type(await screen.findByLabelText('Email address'), 'ada@example.com')
    await userEvent.type(screen.getByLabelText('Password'), 's3cret-pass')
    await userEvent.type(screen.getByLabelText('Confirm password'), 'other-pass')
    await userEvent.click(screen.getByRole('button', { name: 'Create account' }))

    expect(await screen.findByText("Passwords don't match")).toBeInTheDocument()
  })

  it('shows server validation errors on the matching field', async () => {
    const variables = {
      emailAddress: 'taken@example.com',
      password: 's3cret-pass',
      passwordConfirmation: 's3cret-pass',
    }
    renderApp('/sign-up', [
      signedOut,
      {
        request: { query: SignUpMutation, variables },
        result: {
          data: {
            signUp: payload({
              user: null,
              errors: [
                {
                  __typename: 'UserError',
                  path: ['emailAddress'],
                  message: 'Email address has already been taken',
                },
              ],
            }),
          },
        },
      },
    ])
    await userEvent.type(await screen.findByLabelText('Email address'), variables.emailAddress)
    await userEvent.type(screen.getByLabelText('Password'), variables.password)
    await userEvent.type(screen.getByLabelText('Confirm password'), variables.passwordConfirmation)
    await userEvent.click(screen.getByRole('button', { name: 'Create account' }))

    expect(await screen.findByText('Email address has already been taken')).toBeInTheDocument()
  })

  it('goes to sign in (with the email filled in) after creating the account', async () => {
    const variables = {
      emailAddress: 'ada@example.com',
      password: 's3cret-pass',
      passwordConfirmation: 's3cret-pass',
    }
    const { router } = renderApp('/sign-up', [
      signedOut,
      {
        request: { query: SignUpMutation, variables },
        result: {
          data: { signUp: payload({ user: { __typename: 'User', id: user.id }, errors: [] }) },
        },
      },
    ])
    await userEvent.type(await screen.findByLabelText('Email address'), variables.emailAddress)
    await userEvent.type(screen.getByLabelText('Password'), variables.password)
    await userEvent.type(screen.getByLabelText('Confirm password'), variables.passwordConfirmation)
    await userEvent.click(screen.getByRole('button', { name: 'Create account' }))

    expect(await screen.findByText('Account created. Please sign in.')).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/sign-in')
    expect(screen.getByLabelText('Email address')).toHaveValue('ada@example.com')

    // Once they try to sign in, the notice goes (no "created" next to an error).
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }))
    await waitFor(() =>
      expect(screen.queryByText('Account created. Please sign in.')).not.toBeInTheDocument(),
    )
  })
})

describe('sign in', () => {
  const variables = { emailAddress: 'ada@example.com', password: 's3cret-pass' }
  const signInWith = (signIn: object) => ({
    request: { query: SignInMutation, variables },
    result: { data: { signIn: { __typename: 'SignInPayload', ...signIn } } },
  })

  async function submit() {
    await userEvent.type(await screen.findByLabelText('Email address'), variables.emailAddress)
    await userEvent.type(screen.getByLabelText('Password'), variables.password)
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }))
  }

  it('shows the generic error for bad credentials', async () => {
    renderApp('/sign-in', [
      signedOut,
      signInWith({
        user: null,
        errors: [
          { __typename: 'UserError', path: null, message: 'Invalid email address or password' },
        ],
      }),
    ])
    await submit()

    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid email address or password')
  })

  it('signs in, lands on tasks and can sign out again', async () => {
    const { router } = renderApp('/sign-in', [
      signedOut,
      signInWith({ user, errors: [] }),
      {
        request: { query: SignOutMutation },
        result: { data: { signOut: { __typename: 'SignOutPayload', success: true } } },
      },
    ])
    await submit()

    expect(await screen.findByText('ada@example.com')).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/tasks')

    await userEvent.click(screen.getByRole('button', { name: 'Sign out' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/sign-in'))
  })

  it('returns to the page the user was originally going to', async () => {
    const { router } = renderApp('/tasks?status=S-doing', [
      signedOut,
      signInWith({ user, errors: [] }),
    ])
    await submit()

    await waitFor(() => expect(router.state.location.pathname).toBe('/tasks'))
    expect(router.state.location.search).toBe('?status=S-doing')
  })

  it('ignores a redirect target that leaves the app', async () => {
    const { router } = renderApp(
      { pathname: '/sign-in', state: { from: '//evil.example/phish' } },
      [signedOut, signInWith({ user, errors: [] })],
    )
    await submit()

    await waitFor(() => expect(router.state.location.pathname).toBe('/tasks'))
  })

  it('stays signed in and says so when signing out fails', async () => {
    const { router } = renderApp('/tasks', [
      signedIn,
      { request: { query: SignOutMutation }, error: new Error('Failed to fetch') },
    ])
    await userEvent.click(await screen.findByRole('button', { name: 'Sign out' }))

    expect(await screen.findByText(/Sign out failed/)).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/tasks')
    expect(screen.getByRole('button', { name: 'Sign out' })).toBeEnabled()
  })

  it('shows top-level errors such as rate limiting', async () => {
    renderApp('/sign-in', [
      signedOut,
      {
        request: { query: SignInMutation, variables },
        result: {
          errors: [
            { message: 'Too many attempts, try again later', extensions: { code: 'RATE_LIMITED' } },
          ],
        },
      },
    ])
    await submit()

    expect(await screen.findByRole('alert')).toHaveTextContent('Too many attempts')
  })
})
