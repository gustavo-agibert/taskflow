// Applies the saved theme before first paint, so dark mode never flashes
// light. A same-origin file (not inline) so a `script-src 'self'` Content
// Security Policy allows it without hashes. Mirrors src/lib/theme.ts.
try {
  var theme = localStorage.getItem('theme')
  var dark =
    theme === 'dark' ||
    (theme !== 'light' && window.matchMedia('(prefers-color-scheme: dark)').matches)
  document.documentElement.classList.toggle('dark', dark)
} catch (e) {
  // Storage blocked: the app applies the OS preference once it loads.
}
