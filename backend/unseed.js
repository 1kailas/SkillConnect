/**
 * SkillConnect Kerala — SQLite Unseed Script
 * 
 * Clears seed records from SQLite database
 * Usage: node unseed.js
 */

import dotenv from 'dotenv';
import { connectDB, closeDB, getDB } from './database/sqlite.js';

dotenv.config();
if (process.env.NODE_ENV === 'production' && process.env.ALLOW_SEED !== 'true') {
  console.error('Refusing to run seed/unseed in production unless ALLOW_SEED=true');
  process.exit(1);
}

const unseed = async () => {
  try {
    await connectDB();
    const db = getDB();

    console.log('Clearing database records...');
    db.exec(`
      DELETE FROM messages;
      DELETE FROM chats;
      DELETE FROM notifications;
      DELETE FROM hirings;
      DELETE FROM reviews;
      DELETE FROM jobs;
      DELETE FROM users;
    `);

    console.log('✅ SQLite database cleared successfully.');
    closeDB();
    process.exit(0);
  } catch (error) {
    console.error('❌ Error unseeding SQLite database:', error);
    closeDB();
    process.exit(1);
  }
};

unseed();
