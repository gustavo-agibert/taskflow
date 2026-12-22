import * as Sentry from '@sentry/react'

// Error reporting, only where a DSN is configured (VITE_SENTRY_DSN at build
// time): local development and tests send nothing. No personal data: the
// browser SDK leaves out IPs and cookies by default, and only the API
// attaches a user, by ID.
export const sentryEnabled = Boolean(import.meta.env.VITE_SENTRY_DSN)

export function initSentry() {
  if (!sentryEnabled) return
  Sentry.init({
    dsn: import.meta.env.VITE_SENTRY_DSN,
    environment: import.meta.env.MODE,
    tracesSampleRate: Number(import.meta.env.VITE_SENTRY_TRACES_SAMPLE_RATE ?? 0),
  })
}
