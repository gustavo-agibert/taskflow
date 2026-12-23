import { useApolloClient, useSubscription } from '@apollo/client/react'
import { CLIENT_ID } from '@/lib/client-id'
import { refetchIfIncomplete, updateTaskLists } from '../cache'
import { changesForEvent } from '../liveEvents'
import {
  StatusEventsSubscription,
  StatusesQuery,
  TaskCountsQuery,
  TaskEventsSubscription,
  TaskFieldsFragment,
} from '../operations'
import { refreshTasks } from '../useStatusActions'

// Keeps this tab in step with changes made elsewhere: writes the event's
// task to the cache (so rows update on their own), places it in, or takes
// it out of, each cached list, then refreshes what's stale.
//
// Events this tab caused are skipped: it applied them already, and an echo
// arriving while a newer change of its own is still pending would briefly
// put the older state back. That is also why Apollo doesn't write events to
// the cache itself (no-cache): this decides first.
export function LiveSync() {
  const client = useApolloClient()

  useSubscription(TaskEventsSubscription, {
    fetchPolicy: 'no-cache',
    onData: ({ data }) => {
      const event = data.data?.taskEvents
      if (!event || event.origin === CLIENT_ID) return

      const id = client.cache.identify(event.task)
      if (!id) return
      client.cache.writeFragment({ fragment: TaskFieldsFragment, data: event.task })

      void client.refetchQueries({
        updateCache: (cache) =>
          changesForEvent(event, { __ref: id }).forEach((change) => updateTaskLists(cache, change)),
        include: [TaskCountsQuery],
        onQueryUpdated: refetchIfIncomplete,
      })
    },
  })

  // Statuses changed elsewhere: take the new list, and since tasks may have
  // moved or (un)completed with them, refetch tasks and counts.
  useSubscription(StatusEventsSubscription, {
    fetchPolicy: 'no-cache',
    onData: ({ data }) => {
      const event = data.data?.statusEvents
      if (!event || event.origin === CLIENT_ID) return
      client.cache.writeQuery({ query: StatusesQuery, data: { statuses: event.statuses } })
      refreshTasks(client)
    },
  })

  return null
}
