/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SENTRY_DSN?: string
  readonly VITE_SENTRY_TRACES_SAMPLE_RATE?: string
  /** The deployed commit, so Sentry groups errors by release. */
  readonly VITE_GIT_SHA?: string
}
