import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GameEngine, NetworkGameState } from './game-engine';

describe('GameEngine', () => {
  let canvas: HTMLCanvasElement;
  let engine: GameEngine;
  const fillRect = vi.fn();

  const context = {
    clearRect() {},
    fillRect,
    setLineDash() {},
    beginPath() {},
    moveTo() {},
    lineTo() {},
    stroke() {},
    arc() {},
    fill() {},
    save() {},
    restore() {},
  } as unknown as CanvasRenderingContext2D;

  beforeEach(() => {
    fillRect.mockClear();
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(context);

    canvas = document.createElement('canvas');
    canvas.width = 500;
    canvas.height = 600;
    engine = new GameEngine(canvas);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('draws both paddles on the initial render', () => {
    engine.render();

    expect(fillRect).toHaveBeenCalledWith(201, 564, 98, 20);
    expect(fillRect).toHaveBeenCalledWith(201, 16, 98, 20);
  });

  it('reduces the missed player’s HP and keeps the match running', () => {
    engine['ball'].x = 250;
    engine['ball'].y = 611;
    engine['ball'].velocityX = 0;
    engine['ball'].velocityY = 5;

    expect(engine.update()).toBeNull();
    expect(engine.playerHealth).toBe(80);
  });

  it('ends the match when a player runs out of HP', () => {
    engine.playerHealth = 20;
    engine['ball'].x = 250;
    engine['ball'].y = 611;
    engine['ball'].velocityX = 0;
    engine['ball'].velocityY = 5;

    expect(engine.update()).toBe('opponent');
    expect(engine.playerHealth).toBe(0);
  });

  it('reverses the ball off the left wall', () => {
    engine['ball'].x = 8;
    engine['ball'].y = 300;
    engine['ball'].velocityX = -5;
    engine['ball'].velocityY = 0;

    engine.update();

    expect(engine['ball'].velocityX).toBe(5);
  });

  it('moves the CPU paddle toward the predicted ball intercept', () => {
    engine['ball'].x = 100;
    engine['ball'].y = 300;
    engine['ball'].velocityX = 0;
    engine['ball'].velocityY = -5;

    engine.update();

    expect(engine['opponent'].x).toBeLessThan(205);
  });

  it('does not let arrow keys control the CPU paddle', () => {
    engine['ball'].x = 250;
    engine['ball'].y = 300;
    engine['ball'].velocityX = 0;
    engine['ball'].velocityY = 5;
    engine.keyDown('ArrowLeft');

    engine.update();

    expect(engine['opponent'].x).toBe(205);
  });

  it('moves the player paddle with pointer position and clamps to the table', () => {
    engine.movePlayerPaddle(400);
    expect(engine['player'].x).toBe(355);

    engine.movePlayerPaddle(-20);
    expect(engine['player'].x).toBe(0);

    engine.movePlayerPaddle(600);
    expect(engine['player'].x).toBe(410);
  });

  it('applies an authoritative multiplayer snapshot to the local game view', () => {
    const state: NetworkGameState = {
      playerPaddleX: 120,
      opponentPaddleX: 240,
      balls: [{ x: 200, y: 300, radius: 8 }],
      playerHealth: 80,
      opponentHealth: 60,
      playerPowerCharge: 1,
      opponentPowerCharge: 2,
      playerNextPower: 'TURBO',
      opponentNextPower: 'SMASH',
      playerPaddleExtended: true,
      opponentPaddleExtended: false,
    };

    engine.applyNetworkState(state);

    expect(engine.playerHealth).toBe(80);
    expect(engine.opponentHealth).toBe(60);
    expect(engine.playerPaddleX).toBe(120);
    expect(engine['opponent'].x).toBe(240);
    expect(engine['player'].width).toBe(140);
    expect(engine['ball'].x).toBe(200);
    expect(engine.playerNextPower).toBe('TURBO');
  });

  it('does not move the player paddle from A or D keys', () => {
    engine.keyDown('d');

    engine.update();

    expect(engine['player'].x).toBe(205);
  });

  it('lets the second local player move the top paddle with arrow keys', () => {
    const localEngine = new GameEngine(canvas, 'local');
    localEngine.keyDown('ArrowLeft');

    localEngine.update();

    expect(localEngine['opponent'].x).toBe(197);

    localEngine.keyUp('ArrowLeft');
    localEngine.keyDown('ArrowRight');
    localEngine.update();

    expect(localEngine['opponent'].x).toBe(205);
  });

  it('charges power on paddle hits and creates another ball at full charge', () => {
    engine['playerPower'] = 'MULTI-BALL';
    vi.spyOn(Math, 'random').mockReturnValue(0.3);

    for (let hit = 0; hit < 3; hit++) {
      engine['ball'].x = engine['player'].x + engine['player'].width / 2;
      engine['ball'].y = engine['player'].y - engine['ball'].radius + 1;
      engine['ball'].velocityX = 0;
      engine['ball'].velocityY = 5;

      engine.update();
    }

    expect(engine.playerPowerCharge).toBe(0);
    expect(engine.playerNextPower).toBe('TURBO');
    expect(engine['extraBalls']).toHaveLength(1);
  });

  it('randomizes the next power after a combo activates', () => {
    engine['playerPower'] = 'MULTI-BALL';
    vi.spyOn(Math, 'random').mockReturnValue(0.99);
    engine.playerPowerCharge = 2;
    engine['ball'].x = engine['player'].x + engine['player'].width / 2;
    engine['ball'].y = engine['player'].y - engine['ball'].radius + 1;
    engine['ball'].velocityX = 0;
    engine['ball'].velocityY = 5;

    engine.update();

    expect(engine.playerNextPower).toBe('LONG PADDLE');
  });

  it('extends the player paddle temporarily when the long-paddle power activates', () => {
    engine['playerPower'] = 'LONG PADDLE';
    engine.playerPowerCharge = 2;
    engine['ball'].x = engine['player'].x + engine['player'].width / 2;
    engine['ball'].y = engine['player'].y - engine['ball'].radius + 1;
    engine['ball'].velocityX = 0;
    engine['ball'].velocityY = 5;

    engine.update();

    expect(engine['player'].width).toBe(140);
    expect(engine.playerPaddleExtended).toBe(true);

    engine['ball'].velocityY = 0;
    for (let frame = 0; frame < 300; frame++) {
      engine.update();
    }

    expect(engine['player'].width).toBe(90);
    expect(engine.playerPaddleExtended).toBe(false);
  });

  it('removes a missed ball and keeps the remaining multiball in play', () => {
    engine['playerPower'] = 'MULTI-BALL';
    for (let hit = 0; hit < 3; hit++) {
      engine['ball'].x = engine['player'].x + engine['player'].width / 2;
      engine['ball'].y = engine['player'].y - engine['ball'].radius + 1;
      engine['ball'].velocityX = 0;
      engine['ball'].velocityY = 5;

      engine.update();
    }

    const remainingBall = engine['extraBalls'][0];
    remainingBall.x = 340;
    remainingBall.y = 300;
    remainingBall.velocityX = 0;
    remainingBall.velocityY = 0;
    engine['ball'].x = 250;
    engine['ball'].y = 611;
    engine['ball'].velocityX = 0;
    engine['ball'].velocityY = 5;

    expect(engine.update()).toBeNull();
    expect(engine.playerHealth).toBe(80);
    expect(engine['ball']).toBe(remainingBall);
    expect(engine['extraBalls']).toHaveLength(0);
    expect(engine['ball'].x).toBe(340);
    expect(engine['ball'].y).toBe(300);
  });

  it('removes a missed bonus ball without moving the original ball', () => {
    const bonusBall = {
      ...engine['ball'],
      x: 300,
      y: 611,
      velocityX: 0,
      velocityY: 5,
    };
    engine['extraBalls'].push(bonusBall);
    engine['ball'].x = 250;
    engine['ball'].y = 300;
    engine['ball'].velocityX = 0;
    engine['ball'].velocityY = 0;

    expect(engine.update()).toBeNull();
    expect(engine.playerHealth).toBe(80);
    expect(engine['extraBalls']).toHaveLength(0);
    expect(engine['ball'].x).toBe(250);
    expect(engine['ball'].y).toBe(300);
  });

  it('boosts the ball when a turbo power triggers', () => {
    engine['playerPower'] = 'TURBO';
    engine.playerPowerCharge = 2;
    engine['ball'].x = engine['player'].x + engine['player'].width / 2;
    engine['ball'].y = engine['player'].y - engine['ball'].radius + 1;
    engine['ball'].velocityX = 0;
    engine['ball'].velocityY = 5;

    engine.update();

    expect(Math.hypot(engine['ball'].velocityX, engine['ball'].velocityY)).toBeCloseTo(
      6.75,
    );
  });

  it('resets health, power meters, and paddle positions', () => {
    engine.playerHealth = 40;
    engine.opponentHealth = 60;
    engine.playerPowerCharge = 2;
    engine.opponentPowerCharge = 1;
    engine['player'].x = 10;
    engine['opponent'].x = 400;

    engine.reset();

    expect(engine.playerHealth).toBe(100);
    expect(engine.opponentHealth).toBe(100);
    expect(engine.playerPowerCharge).toBe(0);
    expect(engine.opponentPowerCharge).toBe(0);
    expect(engine['player'].x).toBe(205);
    expect(engine['opponent'].x).toBe(205);
  });
});
