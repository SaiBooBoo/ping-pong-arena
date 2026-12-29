# PingPongArena

This project was generated using [Angular CLI](https://github.com/angular/angular-cli) version 22.3.2.

## Development server

To start a local development server, run:

```bash
ng serve
```

Once the server is running, open your browser and navigate to `http://localhost:4200/`. The application will automatically reload whenever you modify any of the source files.

## Code scaffolding

Angular CLI includes powerful code scaffolding tools. To generate a new component, run:

```bash
ng generate component component-name
```

For a complete list of available schematics (such as `components`, `directives`, or `pipes`), run:

```bash
ng generate --help
```

## Building

To build the project run:

```bash
ng build
```

This will compile your project and store the build artifacts in the `dist/` directory. By default, the production build optimizes your application for performance and speed.

## Running unit tests

To execute unit tests with the [Vitest](https://vitest.dev/) test runner, use the following command:

```bash
ng test
```

## Online multiplayer backend contract

The online lobby connects to `ws://<current-host>/ws` locally and
`wss://<current-host>/ws` over HTTPS. The local Angular proxy forwards `/ws` to
the backend on port 3000.

The WebSocket server should accept these client messages:

```json
{ "type": "room:create", "playerName": "Pixel Ace" }
{ "type": "room:join", "playerName": "Pixel Ace", "roomCode": "PONG42" }
{ "type": "game:start" }
{ "type": "game:input", "paddleX": 120 }
```

`paddleX` is the local player's paddle's left edge in the 500px-wide canvas
(clamped to 0–410). Send `room:created` or `room:joined` with `roomCode`,
`room:player-joined` with `playerName`, and `room:player-left` when a player
leaves. Use `{ "type": "room:error", "message": "..." }` for rejected requests.
Once both players are ready, respond to `game:start` with `game:started`, then
broadcast `game:state` snapshots and finish with `game:finished` containing
`winner` (`player` or `opponent`) and the final `state`.

Each game message's `state` must be from the receiving player's perspective:
their paddle is at the bottom, and the opponent's is at the top. It contains
`playerPaddleX`, `opponentPaddleX`, `balls` (`x`, `y`, optional `radius`),
`playerHealth`, `opponentHealth`, `playerPowerCharge`, `opponentPowerCharge`,
`playerNextPower`, `opponentNextPower`, `playerPaddleExtended`, and
`opponentPaddleExtended`. Power values are `MULTI-BALL`, `TURBO`, `SMASH`, or
`LONG PADDLE`. The server should own simulation, validate room membership and
inputs, and send snapshots to both players; the browser only renders those
snapshots and sends paddle input.

## Running end-to-end tests

For end-to-end (e2e) testing, run:

```bash
ng e2e
```

Angular CLI does not come with an end-to-end testing framework by default. You can choose one that suits your needs.

## Additional Resources

For more information on using the Angular CLI, including detailed command references, visit the [Angular CLI Overview and Command Reference](https://angular.dev/tools/cli) page.
