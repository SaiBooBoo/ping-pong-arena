import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const frontendDirectory = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const repositoryDirectory = resolve(frontendDirectory, '..');
const children = [];
let stopping = false;

function stop(exitCode, signal = 'SIGTERM') {
  if (stopping) return;
  stopping = true;
  process.exitCode = exitCode;

  for (const child of children) {
    if (child.exitCode === null && child.signalCode === null) {
      child.kill(signal);
    }
  }
}

function start(label, command, args, cwd) {
  const child = spawn(command, args, { cwd, stdio: 'inherit' });
  children.push(child);

  child.on('error', (error) => {
    console.error(`Could not start ${label}:`, error);
    stop(1);
  });
  child.on('exit', (code, signal) => {
    if (!stopping) {
      console.error(`${label} stopped unexpectedly (code ${code ?? signal})`);
      stop(code ?? 1);
    }
  });

  return child;
}

function canListen(port) {
  return new Promise((resolvePort) => {
    const server = createServer();
    server.once('error', () => resolvePort(false));
    server.listen(port, '127.0.0.1', () =>
      server.close(() => resolvePort(true)),
    );
  });
}

async function findFrontendPort() {
  for (let port = 4200; port <= 4220; port += 1) {
    if (await canListen(port)) return port;
  }
  throw new Error('No available Angular dev-server port from 4200 to 4220');
}

process.on('SIGINT', () => stop(130));
process.on('SIGTERM', () => stop(143));

async function main() {
  const port = await findFrontendPort();
  if (port !== 4200) {
    console.log(`Port 4200 is in use; using port ${port} for Angular.`);
  }

  start(
    'Arena API',
    process.execPath,
    [resolve(repositoryDirectory, 'backend/server.mjs')],
    repositoryDirectory,
  );
  start(
    'Angular dev server',
    process.execPath,
    [
      resolve(frontendDirectory, 'node_modules/@angular/cli/bin/ng.js'),
      'serve',
      '--proxy-config',
      'proxy.conf.json',
      '--port',
      String(port),
    ],
    frontendDirectory,
  );
}

main().catch((error) => {
  console.error(error);
  stop(1);
});
