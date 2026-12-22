import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { SignInMutation, SignOutMutation, SignUpMutation } from './operations'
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

describe('sign up', () => {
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
      signedOut, // `me` is refetched after the store reset
    ])
    await submit()

    expect(await screen.findByText('ada@example.com')).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/tasks')

    await userEvent.click(screen.getByRole('button', { name: 'Sign out' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/sign-in'))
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
