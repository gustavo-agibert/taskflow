import { useMutation } from '@apollo/client/react'
import { toast } from 'sonner'
import { NativeSelect } from '@/components/ui/native-select'
import type { SortMode } from '@/gql/graphql'
import { friendlyErrorMessage } from '@/lib/errors'
import { UpdatePreferencesMutation } from '../operations'

const SORT_LABELS: Record<SortMode, string> = {
  MANUAL: 'My order',
  NEWEST: 'Newest first',
  DUE_DATE: 'Due date',
  PRIORITY: 'Priority',
}

// The sort is a saved preference (not a URL param): it follows the user
// across devices. Optimistic, so the list re-sorts immediately.
export function SortSelect({ userId, value }: { userId: string; value: SortMode }) {
  const [save] = useMutation(UpdatePreferencesMutation)

  return (
    <label className="flex items-center gap-2 text-sm">
      <span className="text-muted-foreground">Sort</span>
      <NativeSelect
        value={value}
        onChange={(event) => {
          const sortMode = event.target.value as SortMode
          save({
            variables: { sortMode },
            optimisticResponse: {
              updatePreferences: {
                __typename: 'UpdatePreferencesPayload',
                user: { __typename: 'User', id: userId, sortMode },
                errors: [],
              },
            },
          }).catch((error) =>
            toast.error(`Couldn't change the sort. ${friendlyErrorMessage(error)}`),
          )
        }}
      >
        {Object.entries(SORT_LABELS).map(([mode, label]) => (
          <option key={mode} value={mode}>
            {label}
          </option>
        ))}
      </NativeSelect>
    </label>
  )
}
