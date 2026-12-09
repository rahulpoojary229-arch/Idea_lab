import { spawn } from 'node:child_process';
import { join } from 'node:path';
import { loadLocalEnv } from '../server/loadEnv.js';

const projectRoot = process.cwd();
loadLocalEnv(projectRoot);

const backendPort = Number(process.env.PORT || 3001);
const frontendPort = 5173;
const children = [];
let stopping = false;

function start(command, args) {
  const child = spawn(command, args, {
    cwd: projectRoot,
    stdio: 'inherit',
    env: process.env,
  });
  children.push(child);
  child.on('exit', (code, signal) => {
    if (stopping) return;
    if (code !== 0 && signal == null) {
      console.error(`Process exited with code ${code}.`);
      void shutdown(code || 1);
    }
  });
  return child;
}

async function waitForUrl(url, timeoutMs = 30_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(1000) });
      if (response.ok) return;
    } catch {
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`Timed out waiting for ${url}`);
}

async function shutdown(code = 0) {
  if (stopping) return;
  stopping = true;
  for (const child of children) {
    if (child.exitCode == null && child.signalCode == null) child.kill();
  }
  process.exitCode = code;
}

async function run() {
  start(process.execPath, [join(projectRoot, 'server', 'index.js')]);
  start(process.execPath, [
    join(projectRoot, 'node_modules', 'vite', 'bin', 'vite.js'),
    '--host', '127.0.0.1',
    '--port', String(frontendPort),
    '--strictPort',
  ]);

  try {
    await Promise.all([
      waitForUrl(`http://127.0.0.1:${backendPort}/api/health`),
      waitForUrl(`http://127.0.0.1:${frontendPort}`),
    ]);
    console.log(`Pixel Cat Studio ready at http://127.0.0.1:${frontendPort}`);
  } catch (error) {
    console.error(error instanceof Error ? error.message : 'Startup failed.');
    await shutdown(1);
  }
}

process.on('SIGINT', () => void shutdown(0));
process.on('SIGTERM', () => void shutdown(0));
process.on('exit', () => {
  stopping = true;
  for (const child of children) {
    if (child.exitCode == null && child.signalCode == null) child.kill();
  }
});

await run();
