import { readFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const projectRoot = join(__dirname, '..');

const SUPABASE_URL = 'https://ilvmoanvewripvvbffpy.supabase.co';
const SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!SERVICE_ROLE_KEY) {
  console.error('Set SUPABASE_SERVICE_ROLE_KEY env var');
  process.exit(1);
}

const migrations = [
  '001_create_users.sql',
  '002_create_budget_configs.sql',
  '003_create_budget_usage.sql',
  '004_create_reminders_log.sql',
];

async function runSQL(sql) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/exec_sql`, {
    method: 'POST',
    headers: {
      apikey: SERVICE_ROLE_KEY,
      Authorization: `Bearer ${SERVICE_ROLE_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ sql }),
  });

  if (res.ok) return { ok: true };

  const errText = await res.text();
  if (errText.includes('PGRST202')) {
    return { ok: false, needsManual: true };
  }
  return { ok: false, error: errText };
}

async function main() {
  console.log('Attempting to run migrations via Supabase RPC...\n');

  const result = await runSQL('SELECT 1');

  if (!result.ok && result.needsManual) {
    console.log('No exec_sql function found. Printing SQL for manual execution.\n');
    console.log('='.repeat(60));
    console.log('Copy and paste the following into the Supabase SQL Editor:');
    console.log(`https://supabase.com/dashboard/project/ilvmoanvewripvvbffpy/sql`);
    console.log('='.repeat(60));
    console.log();

    for (const file of migrations) {
      const sql = readFileSync(join(projectRoot, 'migrations', file), 'utf-8');
      console.log(`-- === ${file} ===`);
      console.log(sql);
      console.log();
    }

    console.log('='.repeat(60));
    console.log('After running the SQL above, your database will be ready!');
    return;
  }

  for (const file of migrations) {
    const sql = readFileSync(join(projectRoot, 'migrations', file), 'utf-8');
    console.log(`Running ${file}...`);
    const r = await runSQL(sql);
    if (r.ok) {
      console.log(`  ✓ ${file}`);
    } else {
      console.error(`  ✗ ${file}: ${r.error}`);
    }
  }

  console.log('\nMigrations complete!');
}

main().catch(console.error);
