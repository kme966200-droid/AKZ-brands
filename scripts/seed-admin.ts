import crypto from 'crypto';
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';

dotenv.config();

const DATA_DIR = path.resolve(process.cwd(), 'data');
const ADMIN_DB_PATH = path.resolve(DATA_DIR, 'admin-db.json');

const username = (process.env.ADMIN_EMAIL || 'kme966200@gmail.com')
  .trim()
  .toLowerCase();
const initialPassword = (process.env.ADMIN_PASSWORD || '').trim();

if (!initialPassword || initialPassword.length < 6) {
  console.error(
    'Error: Set ADMIN_PASSWORD (min 6 characters) in your environment before running the seed script.'
  );
  process.exit(1);
}

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const salt = crypto.randomBytes(16).toString('hex');
const passwordHash = crypto
  .scryptSync(initialPassword, salt, 64)
  .toString('hex');
const now = new Date().toISOString();

fs.writeFileSync(
  ADMIN_DB_PATH,
  JSON.stringify(
    {
      username,
      passwordHash,
      salt,
      twoFactorEnabled: false,
      createdAt: now,
      updatedAt: now,
    },
    null,
    2
  ),
  { encoding: 'utf8', mode: 0o600 }
);

console.log(`Seeded admin record for ${username} in data/admin-db.json.`);
