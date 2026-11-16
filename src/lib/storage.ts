import { AppSettings, DEFAULT_SETTINGS, SavedSession } from '../types'

async function get<T>(key: string): Promise<T | undefined> {
  const result = await chrome.storage.local.get(key)
  return result[key] as T | undefined
}

async function set(key: string, value: unknown): Promise<void> {
  await chrome.storage.local.set({ [key]: value })
}

async function remove(key: string): Promise<void> {
  await chrome.storage.local.remove(key)
}

// Settings

export async function loadSettings(): Promise<AppSettings> {
  const stored = await get<Partial<AppSettings>>('settings')
  return { ...DEFAULT_SETTINGS, ...stored }
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  await set('settings', settings)
}

// Sessions

const SESSIONS_INDEX_KEY = 'sessions_index'
const SESSION_PREFIX = 'session:'

export async function loadSessionIndex(): Promise<string[]> {
  return (await get<string[]>(SESSIONS_INDEX_KEY)) ?? []
}

export async function loadSession(id: string): Promise<SavedSession | undefined> {
  return get<SavedSession>(`${SESSION_PREFIX}${id}`)
}

export async function saveSession(session: SavedSession): Promise<void> {
  const index = await loadSessionIndex()
  if (!index.includes(session.id)) {
    await set(SESSIONS_INDEX_KEY, [session.id, ...index])
  }
  await set(`${SESSION_PREFIX}${session.id}`, session)
}

export async function deleteSession(id: string): Promise<void> {
  const index = await loadSessionIndex()
  await set(
    SESSIONS_INDEX_KEY,
    index.filter((i) => i !== id),
  )
  await remove(`${SESSION_PREFIX}${id}`)
}

export async function loadAllSessions(): Promise<SavedSession[]> {
  const index = await loadSessionIndex()
  const sessions = await Promise.all(index.map(loadSession))
  return sessions.filter((s): s is SavedSession => s !== undefined)
}
