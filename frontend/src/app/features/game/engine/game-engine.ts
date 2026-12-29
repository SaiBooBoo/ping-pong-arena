export type PlayerSide = 'player' | 'opponent';
export type PointWinner = PlayerSide | null;
export type PowerUp = 'MULTI-BALL' | 'TURBO' | 'SMASH' | 'LONG PADDLE';
export type OpponentControl = 'ai' | 'local';
export type GameDifficulty = 'easy' | 'normal' | 'hard';

export interface NetworkGameState {
  playerPaddleX: number;
  opponentPaddleX: number;
  balls: { x: number; y: number; radius?: number }[];
  playerHealth: number;
  opponentHealth: number;
  playerPowerCharge: number;
  opponentPowerCharge: number;
  playerNextPower: PowerUp;
  opponentNextPower: PowerUp;
  playerPaddleExtended: boolean;
  opponentPaddleExtended: boolean;
}

type Ball = {
  x: number;
  y: number;
  radius: number;
  velocityX: number;
  velocityY: number;
};

type Paddle = {
  x: number;
  y: number;
  width: number;
  height: number;
  speed: number;
};

const MAX_HEALTH = 100;
const DAMAGE_PER_MISS = 20;
const HITS_PER_POWER = 3;
const POWER_UPS: PowerUp[] = ['MULTI-BALL', 'TURBO', 'SMASH', 'LONG PADDLE'];
const MAX_BALL_SPEED = 12;
const BASE_PADDLE_WIDTH = 90;
const EXTENDED_PADDLE_WIDTH = 140;
const PADDLE_EXTENSION_DURATION = 60 * 5;
const CPU_PADDLE_SPEED: Record<GameDifficulty, number> = {
  easy: 3.2,
  normal: 5.5,
  hard: 8.5,
};

export class GameEngine {
  private ctx: CanvasRenderingContext2D;
  private ballTrail: { x: number; y: number }[] = [];
  private readonly maxTrailLength = 18;

  private ball: Ball = {
    x: 250,
    y: 350,
    radius: 9,
    velocityX: 0,
    velocityY: 0,
  };

  private extraBalls: Ball[] = [];
  private playerPaddleExtensionFrames = 0;
  private opponentPaddleExtensionFrames = 0;

  private player: Paddle = {
    x: 205,
    y: 568,
    width: 90,
    height: 12,
    speed: 8,
  };

  private opponent: Paddle = {
    x: 205,
    y: 20,
    width: 90,
    height: 12,
    speed: 5.5,
  };

  playerHealth = MAX_HEALTH;
  opponentHealth = MAX_HEALTH;
  playerPowerCharge = 0;
  opponentPowerCharge = 0;
  playerColor = '#4df3a8';

  private playerPower: PowerUp = 'MULTI-BALL';
  private opponentPower: PowerUp = 'MULTI-BALL';
  private keys: Record<string, boolean> = {};
  private audioContext?: AudioContext;

  constructor(
    private canvas: HTMLCanvasElement,
    private readonly opponentControl: OpponentControl = 'ai',
    difficulty: GameDifficulty = 'normal',
  ) {
    const context = canvas.getContext('2d');

    if (!context) {
      throw new Error('Canvas context is unavailable');
    }

    this.ctx = context;
    this.opponent.speed = CPU_PADDLE_SPEED[difficulty];
    this.playerPower = this.randomPower();
    this.opponentPower = this.randomPower();
    this.serveFrom(Math.random() < 0.5 ? 'player' : 'opponent');
  }

  get playerNextPower(): PowerUp {
    return this.playerPower;
  }

  get opponentNextPower(): PowerUp {
    return this.opponentPower;
  }

  get playerPaddleExtended(): boolean {
    return this.playerPaddleExtensionFrames > 0;
  }

  get opponentPaddleExtended(): boolean {
    return this.opponentPaddleExtensionFrames > 0;
  }

  get playerPaddleX(): number {
    return this.player.x;
  }

  keyDown(key: string): void {
    this.keys[key.toLowerCase()] = true;
  }

  keyUp(key: string): void {
    this.keys[key.toLowerCase()] = false;
  }

  clearKeys(): void {
    this.keys = {};
  }

  setPlayerColor(color: string): void {
    this.playerColor = color;
    this.render();
  }

  movePlayerPaddle(pointerX: number): void {
    this.player.x = Math.max(
      0,
      Math.min(
        this.canvas.width - this.player.width,
        pointerX - this.player.width / 2,
      ),
    );
  }

  applyNetworkState(state: NetworkGameState): void {
    this.playerHealth = state.playerHealth;
    this.opponentHealth = state.opponentHealth;
    this.playerPowerCharge = state.playerPowerCharge;
    this.opponentPowerCharge = state.opponentPowerCharge;
    this.playerPower = state.playerNextPower;
    this.opponentPower = state.opponentNextPower;
    this.playerPaddleExtensionFrames = state.playerPaddleExtended ? 1 : 0;
    this.opponentPaddleExtensionFrames = state.opponentPaddleExtended ? 1 : 0;
    this.player.width = state.playerPaddleExtended
      ? EXTENDED_PADDLE_WIDTH
      : BASE_PADDLE_WIDTH;
    this.opponent.width = state.opponentPaddleExtended
      ? EXTENDED_PADDLE_WIDTH
      : BASE_PADDLE_WIDTH;
    this.player.x = Math.max(
      0,
      Math.min(this.canvas.width - this.player.width, state.playerPaddleX),
    );
    this.opponent.x = Math.max(
      0,
      Math.min(this.canvas.width - this.opponent.width, state.opponentPaddleX),
    );

    const networkBalls = state.balls.map((ball) => ({
      x: ball.x,
      y: ball.y,
      radius: ball.radius ?? 9,
      velocityX: 0,
      velocityY: 0,
    }));
    this.ball = networkBalls.shift() ?? {
      x: this.canvas.width / 2,
      y: this.canvas.height / 2,
      radius: 9,
      velocityX: 0,
      velocityY: 0,
    };
    this.extraBalls = networkBalls;
    this.ballTrail = [];
    this.render();
  }

  unlockAudio(): void {
    if (typeof window === 'undefined' || !window.AudioContext) {
      return;
    }

    this.audioContext ??= new window.AudioContext();
    if (this.audioContext.state === 'suspended') {
      void this.audioContext.resume();
    }
  }

  update(): PointWinner {
    this.updatePaddleExtension('player');
    this.updatePaddleExtension('opponent');

    if (this.opponentControl === 'local') {
      if (this.keys['arrowleft']) {
        this.opponent.x -= this.player.speed;
      }

      if (this.keys['arrowright']) {
        this.opponent.x += this.player.speed;
      }
    } else {
      this.updateOpponentAI(this.getBalls());
    }

    this.player.x = Math.max(
      0,
      Math.min(this.canvas.width - this.player.width, this.player.x),
    );
    this.opponent.x = Math.max(
      0,
      Math.min(this.canvas.width - this.opponent.width, this.opponent.x),
    );

    for (const ball of [...this.getBalls()]) {
      ball.x += ball.velocityX;
      ball.y += ball.velocityY;

      this.ballTrail.push({ x: ball.x, y: ball.y });
      if (this.ballTrail.length > this.maxTrailLength) {
        this.ballTrail.shift();
      }

      if (
        ball.x - ball.radius <= 0 ||
        ball.x + ball.radius >= this.canvas.width
      ) {
        ball.velocityX *= -1;
        ball.x = Math.max(
          ball.radius,
          Math.min(this.canvas.width - ball.radius, ball.x),
        );
      }

      this.checkPaddleCollision(ball);

      if (ball.y < -ball.radius) {
        this.opponentHealth = Math.max(
          0,
          this.opponentHealth - DAMAGE_PER_MISS,
        );
        this.playTone(130, 0.14);
        this.removeMissedBall(ball, 'opponent');
        if (this.opponentHealth === 0) {
          return 'player';
        }
      } else if (ball.y > this.canvas.height + ball.radius) {
        this.playerHealth = Math.max(0, this.playerHealth - DAMAGE_PER_MISS);
        this.playTone(130, 0.14);
        this.removeMissedBall(ball, 'player');
        if (this.playerHealth === 0) {
          return 'opponent';
        }
      }
    }

    return null;
  }

  private updateOpponentAI(balls: Ball[]): void {
    const interceptY =
      this.opponent.y + this.opponent.height + this.ball.radius;
    const threat = balls
      .filter((ball) => ball.velocityY < 0 && ball.y > interceptY)
      .sort((left, right) => left.y - right.y)[0];

    let targetCenter = this.canvas.width / 2;
    if (threat) {
      const framesUntilIntercept = (interceptY - threat.y) / threat.velocityY;
      const projectedX =
        threat.x + threat.velocityX * framesUntilIntercept;
      targetCenter = this.reflectAtSideWalls(projectedX, threat.radius);
    }

    const targetLeft = Math.max(
      0,
      Math.min(
        this.canvas.width - this.opponent.width,
        targetCenter - this.opponent.width / 2,
      ),
    );
    const difference = targetLeft - this.opponent.x;
    if (Math.abs(difference) <= 4) {
      return;
    }

    this.opponent.x +=
      Math.sign(difference) * Math.min(this.opponent.speed, Math.abs(difference));
  }

  private reflectAtSideWalls(x: number, radius: number): number {
    const leftWall = radius;
    const span = this.canvas.width - radius * 2;
    const position = ((x - leftWall) % (span * 2) + span * 2) % (span * 2);
    return leftWall + (position <= span ? position : span * 2 - position);
  }

  private checkPaddleCollision(ball: Ball): void {
    if (
      ball.velocityY > 0 &&
      ball.y + ball.radius >= this.player.y &&
      ball.y - ball.radius <= this.player.y + this.player.height &&
      ball.x + ball.radius >= this.player.x &&
      ball.x - ball.radius <= this.player.x + this.player.width
    ) {
      this.bounceBall(ball, this.player, 'player');
    }

    if (
      ball.velocityY < 0 &&
      ball.y - ball.radius <= this.opponent.y + this.opponent.height &&
      ball.y + ball.radius >= this.opponent.y &&
      ball.x + ball.radius >= this.opponent.x &&
      ball.x - ball.radius <= this.opponent.x + this.opponent.width
    ) {
      this.bounceBall(ball, this.opponent, 'opponent');
    }
  }

  private bounceBall(ball: Ball, paddle: Paddle, side: PlayerSide): void {
    const hitPosition = Math.max(
      -1,
      Math.min(
        1,
        (ball.x - (paddle.x + paddle.width / 2)) / (paddle.width / 2),
      ),
    );

    ball.velocityX = hitPosition * 5;
    ball.velocityY = Math.abs(ball.velocityY) * (side === 'player' ? -1 : 1);
    this.positionBallOutsidePaddle(ball, paddle, side);
    this.playTone(side === 'player' ? 440 : 330, 0.06);

    const charge =
      side === 'player' ? this.playerPowerCharge : this.opponentPowerCharge;
    const nextCharge = charge + 1;
    if (side === 'player') {
      this.playerPowerCharge = nextCharge;
    } else {
      this.opponentPowerCharge = nextCharge;
    }

    if (nextCharge >= HITS_PER_POWER) {
      if (side === 'player') {
        this.playerPowerCharge = 0;
      } else {
        this.opponentPowerCharge = 0;
      }
      this.applyPower(ball, side);
    }
  }

  private positionBallOutsidePaddle(
    ball: Ball,
    paddle: Paddle,
    side: PlayerSide,
  ): void {
    ball.y =
      side === 'player'
        ? paddle.y - ball.radius
        : paddle.y + paddle.height + ball.radius;
  }

  private applyPower(ball: Ball, side: PlayerSide): void {
    const power =
      side === 'player' ? this.playerNextPower : this.opponentNextPower;

    if (power === 'MULTI-BALL') {
      if (this.getBalls().length < 3) {
        this.extraBalls.push({
          ...ball,
          velocityX: ball.velocityX + (ball.velocityX >= 0 ? -3 : 3),
        });
      }
    } else if (power === 'TURBO' || power === 'SMASH') {
      const speedMultiplier = power === 'TURBO' ? 1.35 : 1.7;
      const speed = Math.hypot(ball.velocityX, ball.velocityY);
      const boostedSpeed = Math.min(MAX_BALL_SPEED, speed * speedMultiplier);
      const direction = Math.atan2(ball.velocityY, ball.velocityX);
      ball.velocityX = Math.cos(direction) * boostedSpeed;
      ball.velocityY = Math.sin(direction) * boostedSpeed;
    }

    if (power === 'LONG PADDLE') {
      this.extendPaddle(side);
    }

    if (side === 'player') {
      this.playerPower = this.randomPower();
    } else {
      this.opponentPower = this.randomPower();
    }

    this.playTone(power === 'SMASH' ? 880 : 660, 0.2, 'square');
  }

  private randomPower(): PowerUp {
    return POWER_UPS[Math.floor(Math.random() * POWER_UPS.length)];
  }

  private extendPaddle(side: PlayerSide): void {
    const paddle = side === 'player' ? this.player : this.opponent;
    const center = paddle.x + paddle.width / 2;
    paddle.width = EXTENDED_PADDLE_WIDTH;
    paddle.x = Math.max(
      0,
      Math.min(this.canvas.width - paddle.width, center - paddle.width / 2),
    );

    if (side === 'player') {
      this.playerPaddleExtensionFrames = PADDLE_EXTENSION_DURATION;
    } else {
      this.opponentPaddleExtensionFrames = PADDLE_EXTENSION_DURATION;
    }
  }

  private updatePaddleExtension(side: PlayerSide): void {
    const remainingFrames =
      side === 'player'
        ? this.playerPaddleExtensionFrames
        : this.opponentPaddleExtensionFrames;
    if (remainingFrames === 0) {
      return;
    }

    const nextFrames = remainingFrames - 1;
    if (side === 'player') {
      this.playerPaddleExtensionFrames = nextFrames;
    } else {
      this.opponentPaddleExtensionFrames = nextFrames;
    }

    if (nextFrames === 0) {
      const paddle = side === 'player' ? this.player : this.opponent;
      const center = paddle.x + paddle.width / 2;
      paddle.width = BASE_PADDLE_WIDTH;
      paddle.x = Math.max(
        0,
        Math.min(this.canvas.width - paddle.width, center - paddle.width / 2),
      );
    }
  }

  private serveBall(ball: Ball, side: PlayerSide): void {
    this.ballTrail = [];
    ball.x = this.canvas.width / 2;

    if (side === 'player') {
      ball.y = this.player.y - ball.radius - 2;
      ball.velocityY = -5;
    } else {
      ball.y = this.opponent.y + this.opponent.height + ball.radius + 2;
      ball.velocityY = 5;
    }

    ball.velocityX = (Math.random() * 2 - 1) * 3;
  }

  private removeMissedBall(ball: Ball, side: PlayerSide): void {
    this.ballTrail = [];
    const extraBallIndex = this.extraBalls.indexOf(ball);
    if (extraBallIndex >= 0) {
      this.extraBalls.splice(extraBallIndex, 1);
      return;
    }

    const remainingBall = this.extraBalls.shift();
    if (remainingBall) {
      this.ball = remainingBall;
      return;
    }

    this.serveBall(ball, side);
  }

  serveFrom(side: PlayerSide): void {
    this.extraBalls = [];
    this.serveBall(this.ball, side);
    this.clearKeys();
  }

  render(): void {
    const ctx = this.ctx;

    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.imageSmoothingEnabled = false;

    ctx.fillStyle = '#0d1d30';
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

    ctx.fillStyle = 'rgba(77,243,168,.025)';
    for (let y = 0; y < this.canvas.height; y += 12) {
      ctx.fillRect(0, y, this.canvas.width, 4);
    }

    ctx.strokeStyle = 'rgba(244,255,248,.22)';
    ctx.setLineDash([16, 16]);
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, this.canvas.height / 2);
    ctx.lineTo(this.canvas.width, this.canvas.height / 2);
    ctx.stroke();
    ctx.setLineDash([]);

    this.renderPaddle(this.player, this.playerColor);
    this.renderPaddle(this.opponent, '#ff6bca');

    for (const ball of this.getBalls()) {
      ctx.fillStyle = '#f4fff8';
      ctx.fillRect(
        Math.round(ball.x - ball.radius),
        Math.round(ball.y - ball.radius),
        ball.radius * 2,
        ball.radius * 2,
      );
      ctx.fillStyle = '#ffdc69';
      ctx.fillRect(
        Math.round(ball.x - 3),
        Math.round(ball.y - 3),
        6,
        6,
      );
    }

    this.renderBallTrail();
  }

  private renderPaddle(paddle: Paddle, color: string): void {
    const ctx = this.ctx;
    ctx.fillStyle = color;
    ctx.fillRect(
      paddle.x - 4,
      paddle.y - 4,
      paddle.width + 8,
      paddle.height + 8,
    );
    ctx.fillStyle = '#07111f';
    ctx.fillRect(paddle.x, paddle.y, paddle.width, paddle.height);
    ctx.fillStyle = color;
    ctx.fillRect(paddle.x + 8, paddle.y + 3, paddle.width - 16, 6);
  }

  reset(): void {
    this.playerHealth = MAX_HEALTH;
    this.opponentHealth = MAX_HEALTH;
    this.playerPowerCharge = 0;
    this.opponentPowerCharge = 0;
    this.playerPaddleExtensionFrames = 0;
    this.opponentPaddleExtensionFrames = 0;
    this.player.width = BASE_PADDLE_WIDTH;
    this.opponent.width = BASE_PADDLE_WIDTH;
    this.playerPower = this.randomPower();
    this.opponentPower = this.randomPower();
    this.player.x = 205;
    this.opponent.x = 205;
    this.serveFrom(Math.random() < 0.5 ? 'player' : 'opponent');
  }

  private renderBallTrail(): void {
    const ctx = this.ctx;

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    for (let i = 1; i < this.ballTrail.length; i++) {
      const previous = this.ballTrail[i - 1];
      const current = this.ballTrail[i];
      const progress = i / this.ballTrail.length;

      ctx.beginPath();
      ctx.moveTo(previous.x, previous.y);
      ctx.lineTo(current.x, current.y);
      ctx.strokeStyle = `rgba(255, 255, 255, ${progress * 0.65})`;
      ctx.lineWidth = progress * 7;
      ctx.stroke();
    }

    ctx.restore();
  }

  private getBalls(): Ball[] {
    return [this.ball, ...this.extraBalls];
  }

  private playTone(
    frequency: number,
    duration: number,
    type: OscillatorType = 'sine',
  ): void {
    if (!this.audioContext || this.audioContext.state !== 'running') {
      return;
    }

    const oscillator = this.audioContext.createOscillator();
    const volume = this.audioContext.createGain();
    const now = this.audioContext.currentTime;

    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, now);
    volume.gain.setValueAtTime(0.0001, now);
    volume.gain.exponentialRampToValueAtTime(0.12, now + 0.01);
    volume.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    oscillator.connect(volume);
    volume.connect(this.audioContext.destination);
    oscillator.start(now);
    oscillator.stop(now + duration);
  }
}
