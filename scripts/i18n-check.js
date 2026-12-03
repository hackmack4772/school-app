// Fails when a key in en.json is missing (or empty) in another language; plural suffixes are compared by base key.
const fs = require('node:fs')
const path = require('node:path')

const dir = path.join(process.cwd(), 'src', 'shared', 'i18n', 'locales') // run from the repo root (npm run i18n:check)
const PLURAL = /_(zero|one|two|few|many|other)$/
const keysOf = (obj, prefix = '') =>
  Object.entries(obj).flatMap(([k, v]) =>
    v && typeof v === 'object' ? keysOf(v, `${prefix}${k}.`) : [[`${prefix}${k}`.replace(PLURAL, ''), v]],
  )
const load = file => new Map(keysOf(JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8'))))

const en = load('en.json')
let failed = false
for (const file of fs.readdirSync(dir).filter(f => f.endsWith('.json') && f !== 'en.json')) {
  const other = load(file)
  const missing = [...en.keys()].filter(k => !other.get(k))
  const extra = [...other.keys()].filter(k => !en.has(k))
  if (missing.length) failed = true
  console.log(`${file}: ${missing.length ? `missing ${missing.length}: ${missing.join(', ')}` : 'complete'}`)
  if (extra.length) console.log(`${file}: not in en (unused?): ${extra.join(', ')}`)
}
process.exit(failed ? 1 : 0)
