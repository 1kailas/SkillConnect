import readline from 'node:readline';
import { connectDB, closeDB } from '../database/sqlite.js';
import User from '../models/User.model.js';

const arg = (name) => {
  const index = process.argv.indexOf(`--${name}`);
  return index !== -1 ? process.argv[index + 1] : undefined;
};

const hiddenPrompt = (question) => new Promise((resolve) => {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
  const originalWrite = rl._writeToOutput;
  rl._writeToOutput = function writeMuted(stringToWrite) {
    if (stringToWrite.includes(question)) originalWrite.call(this, stringToWrite);
  };
  rl.question(question, (answer) => {
    rl._writeToOutput = originalWrite;
    rl.close();
    process.stdout.write('\n');
    resolve(answer);
  });
});

const validPassword = (password) => typeof password === 'string' && password.length >= 10 && /[a-z]/.test(password) && /[A-Z]/.test(password) && /\d/.test(password);

const run = async () => {
  const email = String(arg('email') || '').trim().toLowerCase();
  const name = String(arg('name') || '').trim();
  const phone = String(arg('phone') || '').trim();
  if (!email || !name) {
    console.error('Usage: npm run create-admin -- --email admin@example.com --name "Admin Name" [--phone 123]');
    process.exit(1);
  }
  let password = process.env.ADMIN_PASSWORD;
  if (!password) {
    if (!process.stdin.isTTY) {
      console.error('ADMIN_PASSWORD is required when not running interactively');
      process.exit(1);
    }
    password = await hiddenPrompt('Admin password: ');
  }
  if (!validPassword(password)) {
    console.error('Password must be at least 10 characters and include uppercase, lowercase and digit characters');
    process.exit(1);
  }

  await connectDB();
  const existing = await User.findOne({ email });
  if (existing) {
    console.error('A user with this email already exists');
    process.exitCode = 1;
  } else {
    const admin = await User.create({ name, email, phone, password, role: 'admin', isActive: true, isVerified: true });
    console.log(`Admin created successfully: ${admin.email}`);
  }
  await closeDB();
};

run().catch(async (error) => {
  console.error(error.message);
  await closeDB().catch(() => {});
  process.exit(1);
});
