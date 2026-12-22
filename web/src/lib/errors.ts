import { CombinedGraphQLErrors } from '@apollo/client/errors'

// What to show a person for an unexpected failure: the API's own message
// for GraphQL errors (e.g. "Too many attempts"), never raw transport noise
// like "Failed to fetch".
export function friendlyErrorMessage(error: unknown): string {
  if (CombinedGraphQLErrors.is(error) && error.errors[0]?.message) return error.errors[0].message
  return 'Could not reach the server. Check your connection and try again.'
}
