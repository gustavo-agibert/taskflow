// `from` comes from history state, which any same-origin script can write
// and which survives reloads: only accept in-app paths ("/x", not
// "//evil.com" or "https://...").
export function safeRedirectPath(from: unknown, fallback = '/tasks'): string {
  return typeof from === 'string' && from.startsWith('/') && !from.startsWith('//')
    ? from
    : fallback
}
