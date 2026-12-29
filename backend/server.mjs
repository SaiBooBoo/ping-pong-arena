import { randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import {
  mkdirSync,
  readFileSync,
  renameSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { dirname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const DEFAULT_DATA_PATH = fileURLToPath(
  new URL('./data/arena.json', import.meta.url),
);
const DEFAULT_FRONTEND_PATH = fileURLToPath(
  new URL('../frontend/dist/ping-pong-arena/browser', import.meta.url),
);
const MAX_BODY_BYTES = 16_384;

function readStore(dataPath) {
  const contents = readFileSync(dataPath, 'utf8');
  const store = JSON.parse(contents);

  if (
    !store ||
    typeof store !== 'object' ||
    !store.profile ||
    !Array.isArray(store.matches)
  ) {
    throw new Error('Arena JSON must contain a profile and matches array');
  }

  return store;
}

function writeStore(dataPath, store) {
  mkdirSync(dirname(dataPath), { recursive: true });
  const temporaryPath = `${dataPath}.${process.pid}.tmp`;
  writeFileSync(temporaryPath, `${JSON.stringify(store, null, 2)}\n`, 'utf8');
  renameSync(temporaryPath, dataPath);
}

function rankForRating(rating) {
  if (rating >= 1800) return 'LEGEND';
  if (rating >= 1500) return 'PRO';
  if (rating >= 1300) return 'CHALLENGER';
  return 'ROOKIE';
}

function createState(store) {
  const profile = {
    ...store.profile,
    rankName: rankForRating(store.profile.rating),
  };
  const leaderboard = [profile].sort(
    (left, right) =>
      right.rating - left.rating || right.totalScore - left.totalScore,
  );

  return {
    profile,
    rank: leaderboard.findIndex((entry) => entry.id === profile.id) + 1,
    totalPlayers: leaderboard.length,
    leaderboard,
    matches: store.matches.slice(0, 20),
  };
}

async function readJsonBody(request) {
  const chunks = [];
  let byteLength = 0;

  for await (const chunk of request) {
    byteLength += chunk.length;
    if (byteLength > MAX_BODY_BYTES) {
      const error = new Error('Request body is too large');
      error.statusCode = 413;
      throw error;
    }
    chunks.push(chunk);
  }

  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    const error = new Error('Request body must be valid JSON');
    error.statusCode = 400;
    throw error;
  }
}

function sendJson(response, statusCode, body) {
  response.writeHead(statusCode, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
  });
  response.end(JSON.stringify(body));
}

const CONTENT_TYPES = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.ico': 'image/x-icon',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
};

export function createArenaServer({
  dataPath = DEFAULT_DATA_PATH,
  frontendPath = DEFAULT_FRONTEND_PATH,
} = {}) {
  const resolvedDataPath = resolve(dataPath);
  const resolvedFrontendPath = resolve(frontendPath);

  return createServer(async (request, response) => {
    const path = new URL(request.url ?? '/', 'http://localhost').pathname;

    try {
      if (request.method === 'GET' && path === '/api/state') {
        sendJson(response, 200, createState(readStore(resolvedDataPath)));
        return;
      }

      if (request.method === 'PUT' && path === '/api/profile') {
        const body = await readJsonBody(request);
        const name = typeof body.name === 'string' ? body.name.trim() : '';
        const avatarColor =
          typeof body.avatarColor === 'string' ? body.avatarColor : '';

        if (name.length < 2 || name.length > 20) {
          sendJson(response, 400, { error: 'Name must be 2 to 20 characters' });
          return;
        }
        if (!/^#[0-9a-fA-F]{6}$/.test(avatarColor)) {
          sendJson(response, 400, { error: 'Avatar color must be a hex color' });
          return;
        }

        const store = readStore(resolvedDataPath);
        store.profile.name = name;
        store.profile.avatarColor = avatarColor;
        writeStore(resolvedDataPath, store);
        sendJson(response, 200, createState(store));
        return;
      }

      if (request.method === 'POST' && path === '/api/matches') {
        const body = await readJsonBody(request);
        const validInteger = (value) =>
          Number.isInteger(value) && value >= 0 && value <= 100;
        const winner = body.winner;

        if (
          !['player', 'opponent'].includes(winner) ||
          !validInteger(body.playerScore) ||
          !validInteger(body.opponentScore) ||
          !validInteger(body.playerHealth) ||
          !validInteger(body.opponentHealth) ||
          body.playerScore + body.opponentHealth !== 100 ||
          body.opponentScore + body.playerHealth !== 100 ||
          (winner === 'player' && body.opponentHealth !== 0) ||
          (winner === 'opponent' && body.playerHealth !== 0)
        ) {
          sendJson(response, 400, { error: 'Match result is invalid' });
          return;
        }

        const store = readStore(resolvedDataPath);
        const won = winner === 'player';
        const ratingDelta = won ? 25 : -15;
        store.profile.rating = Math.max(100, store.profile.rating + ratingDelta);
        store.profile.totalScore += body.playerScore;
        store.profile.bestScore = Math.max(
          store.profile.bestScore,
          body.playerScore,
        );
        store.profile.matches += 1;
        store.profile.wins += Number(won);
        store.profile.losses += Number(!won);
        store.matches.unshift({
          id: randomUUID(),
          playedAt: new Date().toISOString(),
          playerName: store.profile.name,
          opponentName: 'CPU BOT',
          winner,
          playerScore: body.playerScore,
          opponentScore: body.opponentScore,
          playerHealth: body.playerHealth,
          opponentHealth: body.opponentHealth,
          ratingDelta,
          ratingAfter: store.profile.rating,
        });

        writeStore(resolvedDataPath, store);
        sendJson(response, 201, createState(store));
        return;
      }

      if (
        (request.method === 'GET' || request.method === 'HEAD') &&
        statSync(resolvedFrontendPath, { throwIfNoEntry: false })?.isDirectory()
      ) {
        let decodedPath;
        try {
          decodedPath = decodeURIComponent(path);
        } catch {
          sendJson(response, 400, { error: 'Invalid request path' });
          return;
        }

        const requestedPath = resolve(resolvedFrontendPath, `.${decodedPath}`);
        if (
          requestedPath.startsWith(`${resolvedFrontendPath}${sep}`) ||
          requestedPath === resolvedFrontendPath
        ) {
          let filePath = requestedPath;
          try {
            if (statSync(filePath).isDirectory()) {
              filePath = resolve(filePath, 'index.html');
            }
          } catch {
            filePath = resolve(resolvedFrontendPath, 'index.html');
          }

          try {
            if (statSync(filePath).isFile()) {
              const contents = readFileSync(filePath);
              const extension = filePath.slice(filePath.lastIndexOf('.'));
              response.writeHead(200, {
                'content-type':
                  CONTENT_TYPES[extension] ?? 'application/octet-stream',
              });
              response.end(request.method === 'HEAD' ? undefined : contents);
              return;
            }
          } catch {
            // Fall through to the API-style 404 response.
          }
        }
      }

      sendJson(response, 404, { error: 'API route not found' });
    } catch (error) {
      const statusCode =
        typeof error === 'object' &&
        error !== null &&
        'statusCode' in error &&
        typeof error.statusCode === 'number'
          ? error.statusCode
          : 500;
      sendJson(response, statusCode, {
        error: statusCode === 500 ? 'Unable to process arena data' : error.message,
      });
    }
  });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT ?? 3000);
  const server = createArenaServer();
  server.listen(port, '0.0.0.0', () => {
    console.log(`Ping Pong Arena listening on port ${port}`);
  });
}
