import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'
import { splitStatements } from '../scripts/apply-db-updates.mjs'

const folder = new URL('../prisma/updates/', import.meta.url)

test('every database update can run on each build without harm', () => {
  for (const file of fs.readdirSync(folder)) {
    for (const statement of splitStatements(fs.readFileSync(new URL(file, folder), 'utf8')) as string[]) {
      assert.match(
        statement,
        /^(ALTER TABLE "\w+" (ADD COLUMN IF NOT EXISTS|ENABLE ROW LEVEL SECURITY)|CREATE (TABLE|INDEX|UNIQUE INDEX) IF NOT EXISTS|DO \$\$)/,
        file
      )
      assert.doesNotMatch(statement, /\b(DROP|TRUNCATE|DELETE FROM|UPDATE "\w+" SET)\b/i, file)
    }
  }
})

test('blocks between $$ stay in one piece, comments are left out', () => {
  assert.deepEqual(splitStatements('-- note\nSELECT 1;\nDO $$ BEGIN\n  SELECT 2;\nEND $$;\nSELECT\n  3;\n'), [
    'SELECT 1;', 'DO $$ BEGIN\n  SELECT 2;\nEND $$;', 'SELECT\n  3;',
  ])
})
