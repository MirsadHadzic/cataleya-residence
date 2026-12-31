// Adds new tables and columns to the live database, run before `next build` on Vercel.
//
// Runs every file in prisma/updates. The files only add things (IF NOT EXISTS), so running
// them on each build is safe and no data is ever changed or deleted. If a statement fails,
// the build stops, and the version of the site that is already online stays online.
//
// Runs automatically only on production builds (VERCEL_ENV=production). By hand:
//   APPLY_DB_UPDATES=1 DATABASE_URL=... node scripts/apply-db-updates.mjs
// On your own computer `npx prisma db push` does the same job.
import fs from 'node:fs'
import { pathToFileURL } from 'node:url'

const FOLDER = new URL('../prisma/updates/', import.meta.url)

/** Splits an SQL file into statements; text between $$ signs stays in one piece. */
export function splitStatements(sql) {
  const statements = []
  let current = ''
  let insideBlock = false
  for (const line of sql.split(/\r?\n/)) {
    if (!insideBlock && /^\s*--/.test(line)) continue
    if ((line.match(/\$\$/g) ?? []).length % 2 === 1) insideBlock = !insideBlock
    current += `${line}\n`
    if (!insideBlock && /;\s*$/.test(line)) {
      statements.push(current.trim())
      current = ''
    }
  }
  if (current.trim()) statements.push(current.trim())
  return statements
}

export async function applyUpdates(prisma) {
  const files = fs.readdirSync(FOLDER).filter((f) => f.endsWith('.sql')).sort()
  for (const file of files) {
    const statements = splitStatements(fs.readFileSync(new URL(file, FOLDER), 'utf8'))
    for (const statement of statements) await prisma.$executeRawUnsafe(statement)
    console.log(`[db] ${file}: ${statements.length} statements, database is up to date.`)
  }
}

async function main() {
  if (process.env.VERCEL_ENV !== 'production' && process.env.APPLY_DB_UPDATES !== '1') {
    console.log('[db] Skipped (not a production build).')
    return
  }
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is not set.')
  const { default: prismaClientPackage } = await import('@prisma/client')
  const prisma = new prismaClientPackage.PrismaClient()
  try {
    await applyUpdates(prisma)
  } finally {
    await prisma.$disconnect()
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error('[db] The database could not be updated, so this version is not published.')
    console.error('[db] Paste the files from prisma/updates into the Supabase SQL editor and deploy again.')
    console.error(error)
    process.exit(1)
  })
}
