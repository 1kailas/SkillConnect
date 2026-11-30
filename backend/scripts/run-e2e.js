#!/usr/bin/env node
/**
 * CI-friendly end-to-end runner.
 * Seeds a throwaway SQLite database, boots the API on a free port,
 * runs the E2E suite, and cleans up afterwards.
 */
import { spawn, execFileSync } from 'node:child_process';
import { createServer } from 'node:net';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const backendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skillconnect-e2e-'));
const dbPath = path.join(tempDir, 'test.sqlite');

const env = {
  ...process.env,
  NODE_ENV: 'test',
  SQLITE_DB_PATH: dbPath,
  JWT_SECRET: 'skillconnect_ci_test_secret_key_at_least_32_characters_long',
  FRONTEND_URL: 'http://localhost:5173',
  GROQ_API_KEY: '',
  RATE_LIMIT_MAX_REQUESTS: '5000',
  RATE_LIMIT_AUTH_MAX: '500'
};

const getFreePort = () =>
  new Promise((resolve, reject) => {
    const probe = createServer();
    probe.once('error', reject);
    probe.listen(0, '127.0.0.1', () => {
      const { port } = probe.address();
      probe.close(() => resolve(port));
    });
  });

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const waitForHealth = async (port) => {
  for (let attempt = 0; attempt < 80; attempt++) {
    try {
      const response = await fetch(`http://127.0.0.1:${port}/health`);
      if (response.ok) return true;
    } catch (_error) {
      // Server not ready yet
    }
    await sleep(250);
  }
  return false;
};

const cleanup = () => {
  try {
    fs.rmSync(tempDir, { recursive: true, force: true });
  } catch (_error) {
    // Ignore cleanup failures
  }
};

let serverProcess = null;

const shutdown = async (exitCode) => {
  if (serverProcess && !serverProcess.killed) {
    serverProcess.kill('SIGTERM');
    await Promise.race([
      new Promise((resolve) => serverProcess.once('exit', resolve)),
      sleep(5000)
    ]);
    if (!serverProcess.killed) {
      serverProcess.kill('SIGKILL');
    }
  }
  cleanup();
  process.exit(exitCode);
};

process.on('SIGINT', () => shutdown(130));
process.on('SIGTERM', () => shutdown(143));

const main = async () => {
  console.log('Seeding isolated test database...');
  execFileSync(process.execPath, ['seed.js'], {
    cwd: backendRoot,
    env,
    stdio: 'pipe'
  });

  console.log('Running database/model verification tests...');
  const unitProcess = spawn(process.execPath, ['test-api.js'], {
    cwd: backendRoot,
    env,
    stdio: 'inherit'
  });
  const unitExitCode = await new Promise((resolve) => {
    unitProcess.once('exit', (code) => resolve(code ?? 1));
  });
  if (unitExitCode !== 0) {
    await shutdown(unitExitCode);
  }

  const port = await getFreePort();
  console.log(`Starting API on port ${port}...`);

  let serverLogs = '';
  serverProcess = spawn(process.execPath, ['server.js'], {
    cwd: backendRoot,
    env: { ...env, PORT: String(port), HOST: '127.0.0.1' },
    stdio: ['ignore', 'pipe', 'pipe']
  });

  serverProcess.stdout.on('data', (chunk) => {
    serverLogs += chunk.toString();
  });
  serverProcess.stderr.on('data', (chunk) => {
    serverLogs += chunk.toString();
  });

  serverProcess.once('exit', (code) => {
    if (code !== 0) {
      console.error(serverLogs);
    }
  });

  const healthy = await waitForHealth(port);
  if (!healthy) {
    console.error('Server failed to become healthy. Logs:\n');
    console.error(serverLogs);
    await shutdown(1);
  }

  const testProcess = spawn(process.execPath, ['test-e2e.js'], {
    cwd: backendRoot,
    env: { ...env, PORT: String(port) },
    stdio: 'inherit'
  });

  const exitCode = await new Promise((resolve) => {
    testProcess.once('exit', (code) => resolve(code ?? 1));
  });

  await shutdown(exitCode);
};

main().catch(async (error) => {
  console.error('E2E runner failed:', error);
  await shutdown(1);
});
