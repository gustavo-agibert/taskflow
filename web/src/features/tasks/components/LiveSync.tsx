import { useApolloClient, useSubscription } from '@apollo/client/react'
import { refetchIfIncomplete, updateTaskLists } from '../cache'
import { changeForEvent } from '../liveEvents'
import { TaskCountsQuery, TaskEventsSubscription } from '../operations'

// Keeps this tab in step with changes made elsewhere. The event's task is
// written to the cache by Apollo (so rows update on their own); this places
// it in, or takes it out of, each cached list, then refreshes what's stale.
export function LiveSync() {
  const client = useApolloClient()

  useSubscription(TaskEventsSubscription, {
    onData: ({ data }) => {
      const event = data.data?.taskEvents
      const id = event && client.cache.identify(event.task)
      if (!event || !id) return

      void client.refetchQueries({
        updateCache: (cache) => updateTaskLists(cache, changeForEvent(event, { __ref: id })),
        include: [TaskCountsQuery],
        onQueryUpdated: refetchIfIncomplete,
      })
    },
  })

  return null
}
