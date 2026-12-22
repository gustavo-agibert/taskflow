import { useApolloClient, useSubscription } from '@apollo/client/react'
import { CLIENT_ID } from '@/lib/client-id'
import { refetchIfIncomplete, updateTaskLists } from '../cache'
import { changeForEvent } from '../liveEvents'
import { TaskCountsQuery, TaskEventsSubscription, TaskFieldsFragment } from '../operations'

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
        updateCache: (cache) => updateTaskLists(cache, changeForEvent(event, { __ref: id })),
        include: [TaskCountsQuery],
        onQueryUpdated: refetchIfIncomplete,
      })
    },
  })

  return null
}
