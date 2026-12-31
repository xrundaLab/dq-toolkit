import { DatabaseSync } from 'node:sqlite'
import { dirname, resolve } from 'node:path'
import { mkdirSync, existsSync } from 'node:fs'

const source = resolve(process.env.ATLAS_DB || 'data/partner-atlas.sqlite')
const target = resolve(process.argv[2] || '')
if (!process.argv[2]) throw new Error('usage: node backup.mjs /secure/backup/partner-atlas-YYYYMMDD.sqlite')
if (source === target) throw new Error('backup path must differ from ATLAS_DB')
if (!existsSync(source)) throw new Error('ATLAS_DB file does not exist')
mkdirSync(dirname(target), { recursive: true })
const db = new DatabaseSync(source, { readOnly: true })
try {
  const escaped = target.replaceAll("'", "''")
  db.exec(`VACUUM INTO '${escaped}'`)
  const check = new DatabaseSync(target, { readOnly: true })
  try {
    const result = check.prepare('PRAGMA integrity_check').get()
    if (result.integrity_check !== 'ok') throw new Error(`backup integrity check failed: ${result.integrity_check}`)
  } finally { check.close() }
  console.log(`SQLite backup verified: ${target}`)
} finally { db.close() }
