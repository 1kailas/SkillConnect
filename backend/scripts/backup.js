import fs from 'node:fs';
import path from 'node:path';
import { connectDB, closeDB, getDB } from '../database/sqlite.js';

const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
const backupDir = path.resolve(process.env.BACKUP_DIR || './backups');
const keep = Math.max(1, parseInt(process.env.BACKUP_KEEP, 10) || 14);

const run = async () => {
  fs.mkdirSync(backupDir, { recursive: true });
  await connectDB();
  const target = path.join(backupDir, `database-${timestamp}.sqlite`);
  getDB().exec(`VACUUM INTO '${target.replace(/'/g, "''")}'`);
  const files = fs.readdirSync(backupDir)
    .filter((name) => /^database-.*\.sqlite$/.test(name))
    .sort()
    .reverse();
  files.slice(keep).forEach((name) => fs.unlinkSync(path.join(backupDir, name)));
  console.log(`Backup written to ${target}`);
  await closeDB();
};

run().catch(async (error) => {
  console.error(`Backup failed: ${error.message}`);
  await closeDB().catch(() => {});
  process.exit(1);
});
