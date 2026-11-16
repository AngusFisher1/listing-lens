// The extension bundle is built from src/. Nothing there may read .env.local or the Node env loader.
import { readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { describe, it, expect } from 'vitest'

const SRC = join(__dirname, '..', 'src')

const FORBIDDEN: Array<[string, RegExp]> = [
  ['.env file reference', /\.env(\.local|\.example)?\b/],
  ['process.loadEnvFile', /loadEnvFile/],
  ['dotenv', /\bdotenv\b/],
  ['process.env', /process\.env/],
  ['scripts/ import', /from\s+['"][^'"]*scripts\//],
]

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? sourceFiles(join(dir, e.name)) : /\.(ts|tsx)$/.test(e.name) ? [join(dir, e.name)] : [],
  )
}

describe('extension source never touches .env.local', () => {
  const files = sourceFiles(SRC)

  it('finds source files to check', () => {
    expect(files.length).toBeGreaterThan(10)
  })

  for (const [label, pattern] of FORBIDDEN) {
    it(`no ${label} under src/`, () => {
      const offenders = files.filter((f) => pattern.test(readFileSync(f, 'utf8'))).map((f) => relative(SRC, f))
      expect(offenders).toEqual([])
    })
  }
})
