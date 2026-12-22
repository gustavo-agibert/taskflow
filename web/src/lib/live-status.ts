import { useSyncExternalStore } from 'react'

// Whether live updates are flowing: 'live' once the server has acknowledged
// a subscription, 'connecting' before that and while reconnecting. Shown in
// the header so a stale tab is visible rather than silently out of date.
// One status for the app: it opens a single subscription. With several,
// this would need to track each one.
export type LiveStatus = 'connecting' | 'live'

let status: LiveStatus = 'connecting'
const listeners = new Set<() => void>()

export function setLiveStatus(next: LiveStatus) {
  if (next === status) return
  status = next
  listeners.forEach((notify) => notify())
}

const subscribe = (notify: () => void) => {
  listeners.add(notify)
  return () => listeners.delete(notify)
}

export const useLiveStatus = () => useSyncExternalStore(subscribe, () => status)
