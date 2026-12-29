import assert from 'node:assert/strict';
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { createArenaServer } from './server.mjs';

const directory = mkdtempSync(join(tmpdir(), 'ping-pong-arena-'));
const dataPath = join(directory, 'arena.json');
const frontendPath = join(directory, 'dist');
const server = createArenaServer({ dataPath, frontendPath });
let baseUrl;

before(async () => {
  writeFileSync(
    dataPath,
    JSON.stringify({
      profile: {
        id: 'local-player',
        name: 'Player One',
        avatarColor: '#ff6bca',
        rating: 1200,
        totalScore: 0,
        bestScore: 0,
        matches: 0,
        wins: 0,
        losses: 0,
      },
      matches: [],
    }),
  );
  mkdirSync(frontendPath);
  writeFileSync(join(frontendPath, 'index.html'), '<main>Ping Pong Arena</main>');
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  await new Promise((resolve, reject) =>
    server.close((error) => (error ? reject(error) : resolve())),
  );
  rmSync(directory, { recursive: true, force: true });
});

test('saves a custom player and match score to the JSON store', async () => {
  const profileResponse = await fetch(`${baseUrl}/api/profile`, {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ name: 'Pixel Ace', avatarColor: '#4df3a8' }),
  });
  assert.equal(profileResponse.status, 200);

  const matchResponse = await fetch(`${baseUrl}/api/matches`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      winner: 'player',
      playerScore: 100,
      opponentScore: 0,
      playerHealth: 100,
      opponentHealth: 0,
    }),
  });
  assert.equal(matchResponse.status, 201);

  const state = await matchResponse.json();
  assert.equal(state.profile.name, 'Pixel Ace');
  assert.equal(state.profile.rating, 1225);
  assert.equal(state.profile.totalScore, 100);
  assert.equal(state.profile.wins, 1);
  assert.equal(state.profile.bestScore, 100);
  assert.equal(state.profile.rankName, 'ROOKIE');
  assert.equal(state.rank, 1);
  assert.equal(state.matches[0].playerScore, 100);
  assert.equal(JSON.parse(readFileSync(dataPath, 'utf8')).matches.length, 1);
});

test('rejects invalid match outcomes without changing persisted stats', async () => {
  const response = await fetch(`${baseUrl}/api/matches`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      winner: 'player',
      playerScore: 5,
      opponentScore: 5,
      playerHealth: 80,
      opponentHealth: 80,
    }),
  });
  assert.equal(response.status, 400);

  const store = JSON.parse(readFileSync(dataPath, 'utf8'));
  assert.equal(store.profile.matches, 1);
  assert.equal(store.matches.length, 1);
});

test('serves the built frontend for an Angular route', async () => {
  const response = await fetch(`${baseUrl}/profile`);
  assert.equal(response.status, 200);
  assert.equal(await response.text(), '<main>Ping Pong Arena</main>');
});
