// Error reporting, only where a DSN is configured (VITE_SENTRY_DSN at build
// time): local development and tests send nothing, and the SDK isn't even
// downloaded (it's loaded on demand, in its own chunk).
//
// No personal data: the SDK leaves out IPs and cookies by default, only the
// API attaches a user (by ID), and scrub() below drops request bodies and
// GraphQL variables, which hold passwords and task contents.
import type { ErrorEvent } from '@sentry/react'

const dsn = import.meta.env.VITE_SENTRY_DSN
export const sentryEnabled = Boolean(dsn)

let sdk: Promise<typeof import('@sentry/react')> | null = null

export function scrub(event: ErrorEvent): ErrorEvent {
  if (event.request) {
    delete event.request.data
    delete event.request.cookies
    delete event.request.query_string
  }
  if (event.extra) {
    delete event.extra.variables
  }
  return event
}

export function initSentry() {
  if (!sentryEnabled) return
  sdk = import('@sentry/react').then((Sentry) => {
    Sentry.init({
      dsn,
      environment: import.meta.env.MODE,
      release: import.meta.env.VITE_GIT_SHA,
      tracesSampleRate: Number(import.meta.env.VITE_SENTRY_TRACES_SAMPLE_RATE ?? 0),
      beforeSend: scrub,
    })
    return Sentry
  })
}

export function reportError(error: unknown) {
  void sdk?.then((Sentry) => Sentry.captureException(error))
}
