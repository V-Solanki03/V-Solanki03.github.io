/** localStorage can be missing or blocked. The site must not care. */
export function load<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(`vs.${key}`)
    return raw === null ? fallback : (JSON.parse(raw) as T)
  } catch {
    return fallback
  }
}
export function save(key: string, value: unknown) {
  try {
    localStorage.setItem(`vs.${key}`, JSON.stringify(value))
  } catch {
    /* private mode, sandboxed frame: fine */
  }
}
