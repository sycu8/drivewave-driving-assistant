#!/usr/bin/env node
/**
 * Full production deploy: build → sync bindings → deploy → migrate → seed
 */
import { execSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, '../..');
const bindingsPath = join(__dirname, 'bindings.json');

function run(cmd, opts = {}) {
  console.log(`\n> ${cmd}\n`);
  execSync(cmd, { cwd: root, stdio: 'inherit', ...opts });
}

if (!existsSync(bindingsPath)) {
  run('node scripts/cloudflare/provision.mjs');
}
run('node scripts/cloudflare/sync-wrangler.mjs');

run('npm run build -w packages/shared');
run('npm run build -w web');

run('npx wrangler deploy');

const bindings = JSON.parse(readFileSync(bindingsPath, 'utf8'));
const dbName = bindings.d1_database_name ?? 'drivewave-db';

run(`npx wrangler d1 migrations apply ${dbName} --remote`);

for (const file of ['seeds/seed.sql', 'seeds/demo-users.sql']) {
  if (existsSync(join(root, file))) {
    try {
      run(`npx wrangler d1 execute ${dbName} --remote --file=${file}`);
    } catch {
      console.warn(`Seed ${file} may have partially applied (OK if re-run)`);
    }
  }
}

// Ensure demo users exist on remote
run('node scripts/seed-demo-users.mjs --remote');

console.log('\nDeploy complete. Visit your worker URL from wrangler deploy output.');
