/**
 * Creates (or updates) the Better Auth tables in Postgres.
 *
 *   bun run migrate            apply the migration
 *   bun run migrate --dry-run  print the SQL instead of running it
 *
 * This stands in for `@better-auth/cli migrate`, which cannot be installed on
 * Windows: the CLI depends on better-sqlite3, whose native build needs the
 * Visual Studio C++ toolchain. `getMigrations()` is the same machinery the CLI
 * drives, so the resulting schema is identical — and reading `authOptions`
 * directly means the migration can never drift from the running config.
 *
 * Re-run it after adding any Better Auth plugin that owns tables (organization,
 * admin, two-factor…). It is idempotent: nothing to do is a no-op.
 */
import { getMigrations } from 'better-auth/db/migration'
import { authOptions } from './auth'

const dryRun = process.argv.includes('--dry-run')

if (!process.env.DATABASE_URL) {
  console.error('✖ DATABASE_URL is not set. Copy .env.example to .env first.')
  process.exit(1)
}

const { toBeCreated, toBeAdded, runMigrations, compileMigrations } =
  await getMigrations(authOptions)

if (toBeCreated.length === 0 && toBeAdded.length === 0) {
  console.log('✅ Schema is already up to date — nothing to migrate.')
  process.exit(0)
}

for (const { table, fields } of toBeCreated) {
  console.log(`  + create ${table} (${Object.keys(fields).join(', ')})`)
}
for (const { table, fields } of toBeAdded) {
  console.log(`  ~ alter  ${table}: add ${Object.keys(fields).join(', ')}`)
}

if (dryRun) {
  console.log(`\n${await compileMigrations()}`)
  process.exit(0)
}

await runMigrations()
console.log('✅ Migration applied.')

// The pg Pool keeps the event loop alive, so exit explicitly.
process.exit(0)
