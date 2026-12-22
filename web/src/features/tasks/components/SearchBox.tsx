import { SearchIcon, XIcon } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Input } from '@/components/ui/input'

const DEBOUNCE_MS = 300

// Local state for instant typing; the URL (and therefore the query) only
// updates once the user pauses.
export function SearchBox({
  value,
  onChange,
}: {
  value: string
  onChange: (value: string) => void
}) {
  const [draft, setDraft] = useState(value)
  const [synced, setSynced] = useState(value)

  const input = useRef<HTMLInputElement>(null)

  // Follow URL changes that came from elsewhere (back/forward), but not our
  // own debounced update: that would eat a trailing space mid-typing.
  if (value !== synced) {
    setSynced(value)
    if (value !== draft.trim()) setDraft(value)
  }

  useEffect(() => {
    if (draft.trim() === value) return
    const timer = setTimeout(() => onChange(draft.trim()), DEBOUNCE_MS)
    return () => clearTimeout(timer)
  }, [draft, value, onChange])

  return (
    <div className="relative w-full sm:max-w-64">
      <SearchIcon
        aria-hidden
        className="text-muted-foreground absolute top-1/2 left-2.5 size-4 -translate-y-1/2"
      />
      <Input
        ref={input}
        id="task-search"
        aria-keyshortcuts="/"
        type="search"
        aria-label="Search tasks"
        placeholder="Search tasks"
        value={draft}
        maxLength={200}
        onChange={(event) => setDraft(event.target.value)}
        className="pr-8 pl-8 [&::-webkit-search-cancel-button]:hidden"
      />
      {draft && (
        <button
          type="button"
          aria-label="Clear search"
          onClick={() => {
            setDraft('')
            onChange('')
            input.current?.focus() // the button unmounts; keep focus in the field
          }}
          className="text-muted-foreground hover:text-foreground absolute top-1/2 right-2 -translate-y-1/2"
        >
          <XIcon className="size-4" />
        </button>
      )}
    </div>
  )
}
