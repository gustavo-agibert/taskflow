import type { ErrorEvent } from '@sentry/react'
import { scrub } from './sentry'

it('drops request bodies, cookies, query strings and GraphQL variables', () => {
  const event = {
    request: {
      url: '/tasks',
      data: '{"title":"Call my doctor"}',
      cookies: { a: 'b' },
      query_string: 'q=doctor',
    },
    extra: { variables: { title: 'Call my doctor' }, operation: 'UpdateTask' },
  } as unknown as ErrorEvent

  expect(scrub(event)).toEqual({ request: { url: '/tasks' }, extra: { operation: 'UpdateTask' } })
})
