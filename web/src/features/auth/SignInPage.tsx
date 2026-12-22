import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation } from '@apollo/client/react'
import { useForm } from 'react-hook-form'
import { Link, useLocation, useNavigate } from 'react-router'
import { z } from 'zod'
import { Button } from '@/components/ui/button'
import { applyServerErrors } from '@/lib/form-errors'
import { AuthLayout } from './AuthLayout'
import { FormError, FormField } from './FormField'
import { MeQuery, SignInMutation } from './operations'

const schema = z.object({
  emailAddress: z.email('Enter a valid email address'),
  password: z.string().min(1, 'Enter your password'),
})

type Values = z.infer<typeof schema>
type LocationState = { email?: string; notice?: string; from?: string } | null

export function SignInPage() {
  const navigate = useNavigate()
  const state = useLocation().state as LocationState
  const [signIn] = useMutation(SignInMutation, {
    // Put the signed-in user straight into `me`, so guards flip without a refetch.
    update(cache, { data }) {
      const user = data?.signIn?.user
      if (user) cache.writeQuery({ query: MeQuery, data: { me: user } })
    },
  })
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { emailAddress: state?.email ?? '' },
  })

  const onSubmit = handleSubmit(async (values) => {
    try {
      const { data } = await signIn({ variables: values })
      const result = data?.signIn
      if (!result) return setError('root.server', { message: 'Something went wrong, try again' })
      if (result.errors.length) return applyServerErrors(result.errors, setError, [])

      navigate(state?.from ?? '/tasks', { replace: true })
    } catch (error) {
      // e.g. RATE_LIMITED comes back as a top-level GraphQL error.
      setError('root.server', {
        message: error instanceof Error ? error.message : 'Sign in failed',
      })
    }
  })

  return (
    <AuthLayout
      title="Sign in"
      description="Welcome back."
      footer={
        <>
          New here?{' '}
          <Link to="/sign-up" className="text-foreground underline underline-offset-4">
            Create an account
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} noValidate className="space-y-4" data-test="sign-in-form">
        {state?.notice && (
          <p role="status" className="bg-muted rounded-md px-3 py-2 text-sm">
            {state.notice}
          </p>
        )}
        <FormError message={errors.root?.server?.message} />
        <FormField
          label="Email address"
          type="email"
          autoComplete="email"
          autoFocus={!state?.email}
          error={errors.emailAddress?.message}
          {...register('emailAddress')}
        />
        <FormField
          label="Password"
          type="password"
          autoComplete="current-password"
          autoFocus={Boolean(state?.email)}
          error={errors.password?.message}
          {...register('password')}
        />
        <Button type="submit" className="w-full" disabled={isSubmitting}>
          {isSubmitting ? 'Signing in…' : 'Sign in'}
        </Button>
      </form>
    </AuthLayout>
  )
}
