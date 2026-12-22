import { gql } from '@apollo/client'
import { createApolloClient } from '@/lib/apollo'
import { MeQuery } from './operations'
import { endSession } from './session'

const json = (body: unknown) =>
  new Response(JSON.stringify(body), { headers: { 'Content-Type': 'application/json' } })

afterEach(() => vi.restoreAllMocks())

describe('endSession', () => {
  it('clears cached data without refetching and records that nobody is signed in', async () => {
    const fetch = vi.spyOn(globalThis, 'fetch')
    const client = createApolloClient({ onUnauthenticated: () => {} })
    client.cache.writeQuery({
      query: gql`
        {
          me {
            id
            emailAddress
            sortMode
          }
          ping
        }
      `,
      data: {
        me: { __typename: 'User', id: '1', emailAddress: 'a@b.c', sortMode: 'NEWEST' },
        ping: 'pong',
      },
    })

    await endSession(client)

    expect(client.readQuery({ query: MeQuery })).toEqual({ me: null })
    expect(client.cache.extract()).toEqual({ ROOT_QUERY: { me: null } })
    expect(fetch).not.toHaveBeenCalled()
  })

  it('runs once even when called many times at once', async () => {
    const client = createApolloClient({ onUnauthenticated: () => {} })
    const gc = vi.spyOn(client.cache, 'gc')

    await Promise.all([endSession(client), endSession(client), endSession(client)])

    expect(gc).toHaveBeenCalledTimes(1)
  })
})

describe('createApolloClient', () => {
  it('calls onUnauthenticated when the API says the session is gone', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      json({
        data: null,
        errors: [{ message: 'You must be signed in', extensions: { code: 'UNAUTHENTICATED' } }],
      }),
    )
    const onUnauthenticated = vi.fn()
    const client = createApolloClient({ onUnauthenticated })

    await client
      .query({
        query: gql`
          {
            ping
          }
        `,
      })
      .catch(() => {})

    expect(onUnauthenticated).toHaveBeenCalledOnce()
  })

  it('ignores other errors', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      json({ data: null, errors: [{ message: 'boom' }] }),
    )
    const onUnauthenticated = vi.fn()
    const client = createApolloClient({ onUnauthenticated })

    await client
      .query({
        query: gql`
          {
            ping
          }
        `,
      })
      .catch(() => {})

    expect(onUnauthenticated).not.toHaveBeenCalled()
  })
})
