/**
 * Creates demo users in local D1.
 * Run: npm run db:demo-users -w worker
 */
import { execSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { webcrypto } from 'node:crypto';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, '..');
const encoder = new TextEncoder();

async function hashPassword(password) {
  const salt = webcrypto.getRandomValues(new Uint8Array(16));
  const baseKey = await webcrypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await webcrypto.subtle.deriveBits(
    { name: 'PBKDF2', salt, iterations: 100_000, hash: 'SHA-256' },
    baseKey,
    256
  );
  const hash = new Uint8Array(bits);
  const b64 = (bytes) => Buffer.from(bytes).toString('base64');
  return `pbkdf2:${b64(salt)}:${b64(hash)}`;
}

const users = [
  { id: 'user-admin-demo', email: 'admin@drivewave.local', password: 'admin123', name: 'Admin Demo', role: 'admin' },
  { id: 'user-driver-demo', email: 'driver@drivewave.local', password: 'driver123', name: 'Tài xế Demo', role: 'user' },
];

let sql = '';
for (const u of users) {
  const hash = await hashPassword(u.password);
  sql += `INSERT OR REPLACE INTO users (id, email, password_hash, name, role) VALUES ('${u.id}', '${u.email}', '${hash}', '${u.name}', '${u.role}');\n`;
  sql += `INSERT OR REPLACE INTO user_profiles (user_id, driver_type, city, default_drive_duration_minutes, onboarding_completed, premium_status) VALUES ('${u.id}', 'ride_hailing', 'TP.HCM', 30, 1, 'free');\n`;
  sql += `DELETE FROM user_topic_preferences WHERE user_id = '${u.id}';\n`;
  sql += `INSERT INTO user_topic_preferences (user_id, topic_id, weight) VALUES ('${u.id}', 'topic-news', 1), ('${u.id}', 'topic-grab-tips', 0.9), ('${u.id}', 'topic-traffic', 0.8);\n`;
}

const out = join(root, 'seeds', 'demo-users.sql');
writeFileSync(out, sql);
const remote = process.argv.includes('--remote');
const localFlag = remote ? '--remote' : '--local';
execSync(
  `npx wrangler d1 execute drivewave-db ${localFlag} --config wrangler.jsonc --file=seeds/demo-users.sql`,
  { cwd: root, stdio: 'inherit' }
);
console.log(`Demo users seeded (${remote ? 'remote' : 'local'}):`, users.map((u) => u.email).join(', '));
