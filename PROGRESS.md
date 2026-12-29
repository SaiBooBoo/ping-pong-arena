# Game update progress

The local match is being updated from score-to-win into an HP survival match.

- Each side starts with 100 HP; a missed ball costs 20 HP, and zero HP ends the match.
- Player 1 moves the paddle by moving the pointer across the table; keyboard movement is reserved for Player 2 in local multiplayer.
- Pointer movement is listened for on the whole table, not just the canvas, so the ready/pause overlay won't block paddle positioning.
- Paddle hits charge that side's power meter. Every three hits randomly triggers multi-ball, turbo, smash, or a temporary long paddle.
- In multi-ball, a missed ball and its trail are removed immediately; any other ball(s) already in play continue without the missed ball being served again. A new serve is kept only when the last ball is missed.
- Added lightweight synthesized paddle-hit, power-up, and damage sounds; audio is enabled when the player starts the match.
- Paddles are drawn immediately on initial load and remain visible behind the ready/pause overlay.

Implementation lives in `frontend/src/app/features/game/` (game UI and engine); focused behavior checks are in the adjacent spec files. The TypeScript engine is the source of truth for HP, power charge, and power selection. Frontend build and unit tests pass.

## Leaderboard data loading

The leaderboard showed a service error because the frontend proxy targets `http://127.0.0.1:3000`, but starting the frontend alone did not start the backend. The API was confirmed unreachable on port 3000.

`frontend`'s `npm start` now launches both `backend/server.mjs` and the Angular dev server, and stops the other process if either one exits. If port 4200 is occupied, it chooses the next available port and prints its URL.

Verified: the API and frontend start together, and `/api/state` returns HTTP 200 through the new frontend's proxy. Port 4200 was already occupied, so the verified instance used port 4201; the existing listener was left untouched.

Next agent: if the user still sees the load error, confirm they opened the URL printed by the new `npm start` process rather than the old server on port 4200, then inspect that page's `/api/state` request.
