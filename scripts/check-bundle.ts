// Runs after `npm run build`. Fails if the extension bundle references .env.local, the env loader, or a key-shaped string.
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'

const DIST = 'dist'

const FORBIDDEN: Array<[string, RegExp]> = [
  ['.env.local reference', /\.env\.local/],
  ['process.loadEnvFile', /loadEnvFile/],
  ['key-shaped string', /sk-ant-[A-Za-z0-9_-]{20,}/],
]

function files(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? files(join(dir, e.name)) : [join(dir, e.name)],
  )
}

if (!existsSync(DIST)) {
  console.error('check-bundle: dist/ not found. Run the build first.')
  process.exit(1)
}

const failures: string[] = []
for (const file of files(DIST).filter((f) => /\.(js|html|json|css)$/.test(f))) {
  const text = readFileSync(file, 'utf8')
  for (const [label, pattern] of FORBIDDEN) {
    if (pattern.test(text)) failures.push(`${relative(DIST, file)}: ${label}`)
  }
}

if (failures.length > 0) {
  console.error('check-bundle: FAILED')
  for (const f of failures) console.error(`  ${f}`)
  process.exit(1)
}
console.log('check-bundle: OK (no .env.local, env loader, or key-shaped strings in dist/)')
