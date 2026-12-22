import type { FieldValues, Path, UseFormSetError } from 'react-hook-form'

export type UserError = { path?: ReadonlyArray<string> | null; message: string }

// Maps the API's errors-as-data ({ path: ["emailAddress"], message }) onto
// form fields. Errors without a known field go to the form-level "root".
export function applyServerErrors<T extends FieldValues>(
  errors: ReadonlyArray<UserError>,
  setError: UseFormSetError<T>,
  fields: ReadonlyArray<Path<T>>,
) {
  for (const error of errors) {
    const field = error.path?.[0] as Path<T> | undefined
    if (field && fields.includes(field)) {
      setError(field, { type: 'server', message: error.message })
    } else {
      setError('root.server' as Path<T>, { type: 'server', message: error.message })
    }
  }
}
