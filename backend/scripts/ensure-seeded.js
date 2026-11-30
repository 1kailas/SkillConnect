#!/usr/bin/env node
/**
 * Ensures the configured SQLite database has data before unit tests run.
 * Seeds the demo dataset only when the users table is empty.
 */
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getDB, closeDB } from '../database/sqlite.js';

const backendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

try {
  const db = getDB();
  const count = db.prepare('SELECT count(*) AS c FROM users').get().c;
  closeDB();

  if (count === 0) {
    console.log('Database is empty. Seeding demo data for tests...');
    const result = spawnSync(process.execPath, ['seed.js'], {
      cwd: backendRoot,
      stdio: 'inherit'
    });
    process.exit(result.status ?? 1);
  }

  process.exit(0);
} catch (error) {
  console.error('Failed to verify database seed state:', error);
  process.exit(1);
}
