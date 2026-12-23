import { type BaseSyntheticEvent, useCallback, useLayoutEffect, useRef } from 'react'

type Submit = (event?: BaseSyntheticEvent) => Promise<void>

// Runs a submit handler one at a time: calls made while one is in flight
// are dropped. `disabled={isSubmitting}` alone can't do this, because the
// button is only disabled after React re-renders, and clicks (or Enter
// presses) that land before then would each send the request again.
//
// Only for forms whose submit is one action (sign in, save an edit). Not for
// the new-task form: it clears itself at once, so the next Enter is a new
// task the user meant to add, not a repeat.
export function useSingleFlight(submit: Submit): Submit {
  const latest = useRef(submit)
  useLayoutEffect(() => {
    latest.current = submit
  })
  const running = useRef(false)

  return useCallback(async (event) => {
    if (running.current) {
      event?.preventDefault() // a dropped submit must not reach the browser either
      return
    }
    running.current = true
    try {
      await latest.current(event)
    } finally {
      running.current = false
    }
  }, [])
}
