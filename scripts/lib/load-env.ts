// Node-only. Never import this from src/: the extension must not read .env.local.
import { existsSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')
export const ENV_LOCAL_PATH = resolve(REPO_ROOT, '.env.local')

/** Returns the API key from the environment, falling back to .env.local at the repo root. Never logs it. */
export function loadApiKey(): string | undefined {
  if (!process.env.ANTHROPIC_API_KEY && existsSync(ENV_LOCAL_PATH)) {
    process.loadEnvFile(ENV_LOCAL_PATH)
  }
  return process.env.ANTHROPIC_API_KEY || undefined
}
