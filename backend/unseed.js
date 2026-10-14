/**
 * SkillConnect Kerala — SQLite Unseed Script
 * 
 * Clears seed records from SQLite database
 * Usage: node unseed.js
 */

import { connectDB, closeDB, getDB } from './database/sqlite.js';

const unseed = async () => {
  try {
    await connectDB();
    const db = getDB();

    console.log('Clearing database records...');
    db.exec(`
      DELETE FROM messages;
      DELETE FROM chats;
      DELETE FROM notifications;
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
