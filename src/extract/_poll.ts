// Polls `check()` every 200 ms for up to `timeoutMs` before resolving regardless.
export function poll(check: () => boolean, timeoutMs = 5000): Promise<void> {
  return new Promise((resolve) => {
    if (check()) { resolve(); return }
    const start = Date.now()
    const id = setInterval(() => {
      if (check() || Date.now() - start >= timeoutMs) {
        clearInterval(id)
        resolve()
      }
    }, 200)
  })
}
