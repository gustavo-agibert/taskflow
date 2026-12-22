import type { FieldValues, Path, UseFormSetError } from 'react-hook-form'
import { friendlyErrorMessage } from './errors'

export type UserError = { path?: ReadonlyArray<string> | null; message: string }

const ROOT = 'root.server'

// Maps the API's errors-as-data ({ path: ["emailAddress"], message }) onto
// form fields, focusing the first one. Errors without a known field go to
// the form-level "root" error.
export function applyServerErrors<T extends FieldValues>(
  errors: ReadonlyArray<UserError>,
  setError: UseFormSetError<T>,
  fields: ReadonlyArray<Path<T>>,
) {
  let focused = false
  for (const error of errors) {
    const field = error.path?.[0] as Path<T> | undefined
    if (field && fields.includes(field)) {
      setError(field, { type: 'server', message: error.message }, { shouldFocus: !focused })
      focused = true
    } else {
      setError(ROOT as Path<T>, { type: 'server', message: error.message })
    }
  }
}

// The one way forms run a mutation:
// - thrown errors (network, RATE_LIMITED, ...) -> form-level message
// - errors-as-data -> the matching fields
// Returns the payload only on success, so callers just check for null.
export async function submitMutation<
  T extends FieldValues,
  P extends { errors: ReadonlyArray<UserError> },
>(
  run: () => Promise<P | null | undefined>,
  setError: UseFormSetError<T>,
  fields: ReadonlyArray<Path<T>>,
): Promise<P | null> {
  try {
    const payload = await run()
    if (!payload) {
      setError(ROOT as Path<T>, { type: 'server', message: 'Something went wrong, try again.' })
      return null
    }
    if (payload.errors.length) {
      applyServerErrors(payload.errors, setError, fields)
      return null
    }
    return payload
  } catch (error) {
    setError(ROOT as Path<T>, { type: 'server', message: friendlyErrorMessage(error) })
    return null
  }
}
