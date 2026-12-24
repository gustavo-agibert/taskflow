import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation } from '@apollo/client/react'
import { useForm } from 'react-hook-form'
import { Link, useLocation } from 'react-router'
import { z } from 'zod'
import { Button } from '@/components/ui/button'
import { submitMutation } from '@/lib/form-errors'
import { useSingleFlight } from '@/lib/single-flight'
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
  const state = useLocation().state as LocationState
  const [signIn] = useMutation(SignInMutation, {
    // Put the signed-in user straight into `me`. RedirectIfSignedIn reacts
    // and sends them on (to `from` or /tasks): the only redirect after sign-in.
    update(cache, { data }) {
      const user = data?.signIn?.user
      if (user) cache.writeQuery({ query: MeQuery, data: { me: user } })
    },
  })
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting, submitCount },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { emailAddress: state?.email ?? '' },
  })

  const onSubmit = useSingleFlight(
    handleSubmit(async (values) => {
      await submitMutation(
        async () => (await signIn({ variables: values })).data?.signIn,
        setError,
        [],
      )
    }),
  )

  return (
    <AuthLayout
      title="Sign in"
      description="Welcome back."
      footer={
        <>
          New here?{' '}
          <Link
            to="/sign-up"
            state={{ from: state?.from }}
            className="text-foreground underline underline-offset-4"
          >
            Create an account
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} noValidate className="space-y-4" data-test="sign-in-form">
        {/* "Account created" is about arriving here: gone once they try. */}
        {state?.notice && submitCount === 0 && (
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
