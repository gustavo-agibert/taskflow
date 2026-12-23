import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation } from '@apollo/client/react'
import { useForm } from 'react-hook-form'
import { Link, useLocation, useNavigate } from 'react-router'
import { z } from 'zod'
import { Button } from '@/components/ui/button'
import { submitMutation } from '@/lib/form-errors'
import { useSingleFlight } from '@/lib/single-flight'
import { AuthLayout } from './AuthLayout'
import { FormError, FormField } from './FormField'
import { SignUpMutation } from './operations'

// Mirrors the API's rules for instant feedback; the API stays the source
// of truth and its errors are shown on the same fields.
const schema = z
  .object({
    emailAddress: z.email('Enter a valid email address'),
    password: z.string().min(8, 'Use at least 8 characters').max(72, 'Use at most 72 characters'),
    passwordConfirmation: z.string(),
  })
  .refine((values) => values.password === values.passwordConfirmation, {
    path: ['passwordConfirmation'],
    message: "Passwords don't match",
  })

type Values = z.infer<typeof schema>
const FIELDS = ['emailAddress', 'password', 'passwordConfirmation'] as const

export function SignUpPage() {
  const navigate = useNavigate()
  const state = useLocation().state as { from?: string } | null
  const [signUp] = useMutation(SignUpMutation)
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<Values>({ resolver: zodResolver(schema) })

  const onSubmit = useSingleFlight(
    handleSubmit(async (values) => {
      const payload = await submitMutation(
        async () => (await signUp({ variables: values })).data?.signUp,
        setError,
        FIELDS,
      )
      if (!payload) return

      // Sign up and sign in are separate steps by design. Keep `from` so the
      // user still lands where they were originally going.
      navigate('/sign-in', {
        state: {
          email: values.emailAddress,
          notice: 'Account created. Please sign in.',
          from: state?.from,
        },
      })
    }),
  )

  return (
    <AuthLayout
      title="Create an account"
      description="Start organizing your tasks."
      footer={
        <>
          Already have an account?{' '}
          <Link
            to="/sign-in"
            state={{ from: state?.from }}
            className="text-foreground underline underline-offset-4"
          >
            Sign in
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} noValidate className="space-y-4" data-test="sign-up-form">
        <FormError message={errors.root?.server?.message} />
        <FormField
          label="Email address"
          type="email"
          autoComplete="email"
          autoFocus
          error={errors.emailAddress?.message}
          {...register('emailAddress')}
        />
        <FormField
          label="Password"
          type="password"
          autoComplete="new-password"
          error={errors.password?.message}
          {...register('password')}
        />
        <FormField
          label="Confirm password"
          type="password"
          autoComplete="new-password"
          error={errors.passwordConfirmation?.message}
          {...register('passwordConfirmation')}
        />
        <Button type="submit" className="w-full" disabled={isSubmitting}>
          {isSubmitting ? 'Creating account…' : 'Create account'}
        </Button>
      </form>
    </AuthLayout>
  )
}
