#!/usr/bin/env node
/**
 * Patches wrangler.jsonc production/staging D1 + KV IDs from bindings.json
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const bindingsPath = join(__dirname, 'bindings.json');
const wranglerPath = join(__dirname, '../../wrangler.jsonc');

if (!existsSync(bindingsPath)) {
  console.error('Missing bindings.json — run: node scripts/cloudflare/provision.mjs');
  process.exit(1);
}

const bindings = JSON.parse(readFileSync(bindingsPath, 'utf8'));
let config = readFileSync(wranglerPath, 'utf8');

const d1Id = bindings.d1_database_id;
const kvId = bindings.kv_namespace_id;

if (!d1Id || !kvId) {
  console.error('bindings.json missing d1_database_id or kv_namespace_id');
  process.exit(1);
}

// Default (top-level) bindings for `wrangler deploy` without --env
config = config.replace(
  /"database_id": "local-drivewave-db"/,
  `"database_id": "${d1Id}"`
);
config = config.replace(
  /"id": "local-config-kv"/,
  `"id": "${kvId}"`
);

// production env
config = config.replace(
  /"database_id": "REPLACE_WITH_PRODUCTION_D1_ID"/g,
  `"database_id": "${d1Id}"`
);
config = config.replace(
  /"id": "REPLACE_WITH_PRODUCTION_KV_ID"/g,
  `"id": "${kvId}"`
);

config = config.replace(/"ENVIRONMENT": "local"/, '"ENVIRONMENT": "production"');

writeFileSync(wranglerPath, config);
console.log('Updated wrangler.jsonc with remote D1 + KV IDs');
