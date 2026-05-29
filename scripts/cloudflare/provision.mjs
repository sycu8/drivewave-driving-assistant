#!/usr/bin/env node
/**
 * Provision Cloudflare resources for DriveWave (idempotent).
 * Writes scripts/cloudflare/bindings.json with IDs for wrangler.jsonc sync.
 */
import { execSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, '../..');
const outPath = join(__dirname, 'bindings.json');

const RESOURCES = {
  d1: { name: 'drivewave-db', location: 'apac' },
  kv: { title: 'drivewave-config' },
  r2: { bucket: 'drivewave-audio' },
  queue: { name: 'drivewave-content-processing' },
};

function run(cmd) {
  return execSync(cmd, { cwd: root, encoding: 'utf8' });
}

function tryRun(cmd) {
  try {
    return { ok: true, out: run(cmd) };
  } catch (e) {
    return { ok: false, err: e, out: String(e.stdout ?? ''), stderr: String(e.stderr ?? e.message ?? '') };
  }
}

function loadBindings() {
  if (!existsSync(outPath)) {
    return { d1_database_id: null, kv_namespace_id: null };
  }
  return JSON.parse(readFileSync(outPath, 'utf8'));
}

function saveBindings(data) {
  mkdirSync(dirname(outPath), { recursive: true });
  writeFileSync(outPath, JSON.stringify({ ...data, provisioned_at: new Date().toISOString() }, null, 2));
  console.log('Wrote', outPath);
}

function parseD1Id(output) {
  const m =
    output.match(/database_id\s*=\s*["']?([a-f0-9-]+)/i) ??
    output.match(/"database_id"\s*:\s*"([a-f0-9-]+)"/i) ??
    output.match(/uuid\s*=\s*["']?([a-f0-9-]+)/i);
  return m?.[1] ?? null;
}

function findD1Id(name) {
  const { ok, out } = tryRun('npx wrangler d1 list');
  if (!ok) return null;
  const line = out.split('\n').find((l) => l.includes(name));
  if (!line) return null;
  const idMatch = line.match(/([a-f0-9-]{36})/);
  return idMatch?.[1] ?? null;
}

function findKvId(title) {
  const { ok, out } = tryRun('npx wrangler kv namespace list');
  if (!ok) return null;
  const lines = out.split('\n');
  for (const line of lines) {
    if (line.includes(title)) {
      const m = line.match(/([a-f0-9]{32})/);
      if (m) return m[1];
    }
  }
  return null;
}

console.log('DriveWave — provisioning Cloudflare resources...\n');
const bindings = loadBindings();

let d1Id = bindings.d1_database_id ?? findD1Id(RESOURCES.d1.name);
if (!d1Id) {
  console.log(`Creating D1: ${RESOURCES.d1.name} (${RESOURCES.d1.location})`);
  const { ok, out, stderr } = tryRun(
    `npx wrangler d1 create ${RESOURCES.d1.name} --location=${RESOURCES.d1.location}`
  );
  const combined = out + stderr;
  if (!ok && !combined.toLowerCase().includes('already exists')) {
    console.error(combined);
    process.exit(1);
  }
  d1Id = parseD1Id(combined) ?? findD1Id(RESOURCES.d1.name);
}
if (!d1Id) {
  console.error('Could not determine D1 database_id');
  process.exit(1);
}
console.log('D1 ID:', d1Id);

let kvId = bindings.kv_namespace_id ?? findKvId(RESOURCES.kv.title);
if (!kvId) {
  console.log(`Creating KV: ${RESOURCES.kv.title}`);
  const { ok, out, stderr } = tryRun(`npx wrangler kv namespace create "${RESOURCES.kv.title}"`);
  const combined = out + stderr;
  const idMatch = combined.match(/id\s*=\s*["']?([a-f0-9]+)/i) ?? combined.match(/"id"\s*:\s*"([a-f0-9]+)"/i);
  kvId = idMatch?.[1] ?? findKvId(RESOURCES.kv.title);
  if (!ok && !kvId) {
    console.error(combined);
    process.exit(1);
  }
}
if (!kvId) {
  console.error('Could not determine KV namespace id');
  process.exit(1);
}
console.log('KV ID:', kvId);

const r2 = tryRun(`npx wrangler r2 bucket create ${RESOURCES.r2.bucket}`);
if (r2.ok) console.log('R2 bucket created:', RESOURCES.r2.bucket);
else if (r2.stderr.includes('already exists') || r2.stderr.includes('AlreadyExists')) {
  console.log('R2 bucket exists:', RESOURCES.r2.bucket);
} else {
  console.warn('R2:', r2.stderr || 'check dashboard');
}

const q = tryRun(`npx wrangler queues create ${RESOURCES.queue.name}`);
if (q.ok) console.log('Queue created:', RESOURCES.queue.name);
else if (q.stderr.toLowerCase().includes('already')) console.log('Queue exists:', RESOURCES.queue.name);
else console.warn('Queue:', q.stderr || 'check dashboard');

saveBindings({
  d1_database_id: d1Id,
  kv_namespace_id: kvId,
  r2_bucket: RESOURCES.r2.bucket,
  queue_name: RESOURCES.queue.name,
  d1_database_name: RESOURCES.d1.name,
  kv_title: RESOURCES.kv.title,
});

console.log('\nNext: node scripts/cloudflare/sync-wrangler.mjs && npm run deploy:production');
