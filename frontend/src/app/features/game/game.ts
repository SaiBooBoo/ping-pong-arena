
import {
  AfterViewInit,
  Component,
  ElementRef,
  HostListener,
  OnInit,
  OnDestroy,
  ViewChild,
} from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import {
  GameDifficulty,
  GameEngine,
  OpponentControl,
  PlayerSide,
} from './engine/game-engine';
import { ArenaApi, apiErrorMessage } from '../../arena-api';

const DIFFICULTY_LABELS: Record<GameDifficulty, string> = {
  easy: 'WALK IN THE PARK',
  normal: 'SLIGHTLY FUCKED',
  hard: 'ABSOLUTELY COOKED',
};

function isGameDifficulty(value: string | null): value is GameDifficulty {
  return value === 'easy' || value === 'normal' || value === 'hard';
}

type GameStatus =
  | 'READY'
  | 'PLAYING'
  | 'PAUSED'
  | 'FINISHED';

@Component({
  selector: 'app-game',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './game.html',
  styleUrl: './game.scss',
})
export class Game implements OnInit, AfterViewInit, OnDestroy {
  @ViewChild('gameCanvas')
  canvasRef!: ElementRef<HTMLCanvasElement>;

  private engine!: GameEngine;
  private animationId = 0;

  status: GameStatus = 'READY';

  playerHealth = 100;
  opponentHealth = 100;
  playerPowerCharge = 0;
  opponentPowerCharge = 0;
  playerNextPower = 'MULTI-BALL';
  opponentNextPower = 'MULTI-BALL';
  playerPaddleExtended = false;
  opponentPaddleExtended = false;
  playerName = 'PLAYER 1';
  playerColor = '#4df3a8';
  opponentName = 'CPU BOT';
  isLocalMultiplayer = false;
  difficulty: GameDifficulty = 'normal';
  difficultyLabel = DIFFICULTY_LABELS.normal;
  recordError = '';
  matchSaved = false;

  winner: PlayerSide | null = null;

  private matchRecorded = false;

  constructor(
    private readonly api: ArenaApi,
    private readonly route: ActivatedRoute,
  ) {}

  ngOnInit(): void {
    this.isLocalMultiplayer =
      this.route.snapshot.queryParamMap.get('mode') === 'local';
    this.opponentName = this.isLocalMultiplayer ? 'PLAYER 2' : 'CPU BOT';
    const requestedDifficulty =
      this.route.snapshot.queryParamMap.get('difficulty');
    this.difficulty = isGameDifficulty(requestedDifficulty)
      ? requestedDifficulty
      : 'normal';
    this.difficultyLabel = DIFFICULTY_LABELS[this.difficulty];

    if (this.isLocalMultiplayer) {
      this.playerName = 'PLAYER 1';
      return;
    }

    this.api.getState().subscribe({
      next: (state) => {
        this.playerName = state.profile.name;
        this.playerColor = state.profile.avatarColor;
        this.engine?.setPlayerColor(this.playerColor);
      },
      error: (error: unknown) => (this.recordError = apiErrorMessage(error)),
    });
  }

  ngAfterViewInit(): void {
    const opponentControl: OpponentControl = this.isLocalMultiplayer
      ? 'local'
      : 'ai';
    this.engine = new GameEngine(
      this.canvasRef.nativeElement,
      opponentControl,
      this.difficulty,
    );

    this.engine.render();
    this.syncGameState();
  }

  get isRunning(): boolean {
    return this.status === 'PLAYING';
  }

  restartGame(): void {
    this.resetGame();
    this.startPlaying();
  }

  private startPlaying(): void {
    if (this.status === 'PLAYING') {
      return;
    }

    this.engine.unlockAudio();
    this.status = 'PLAYING';
    this.animationId = requestAnimationFrame(this.loop);
  }

  private pauseGame(): void {
    this.status = 'PAUSED';

    this.stopAnimation();
  }

  private loop = (): void => {
    if (this.status !== 'PLAYING') {
      return;
    }

    const pointWinner = this.engine.update();

    this.syncGameState();
    this.engine.render();

    if (pointWinner) {
      this.stopAnimation();
      this.winner = pointWinner;
      this.status = 'FINISHED';
      if (!this.isLocalMultiplayer) {
        this.saveMatch(pointWinner);
      }
      return;
    }

    this.animationId = requestAnimationFrame(this.loop);
  };

  resetGame(): void {
    this.stopAnimation();

    this.engine.reset();

    this.winner = null;
    this.matchRecorded = false;
    this.matchSaved = false;
    this.recordError = '';

    this.status = 'READY';

    this.syncGameState();
    this.engine.render();
  }

  private syncGameState(): void {
    this.playerHealth = this.engine.playerHealth;
    this.opponentHealth = this.engine.opponentHealth;
    this.playerPowerCharge = this.engine.playerPowerCharge;
    this.opponentPowerCharge = this.engine.opponentPowerCharge;
    this.playerNextPower = this.engine.playerNextPower;
    this.opponentNextPower = this.engine.opponentNextPower;
    this.playerPaddleExtended = this.engine.playerPaddleExtended;
    this.opponentPaddleExtended = this.engine.opponentPaddleExtended;
  }

  onBoardPointerMove(event: PointerEvent): void {
    const canvas = this.canvasRef.nativeElement;
    const bounds = canvas.getBoundingClientRect();
    if (bounds.width === 0) {
      return;
    }

    this.engine.movePlayerPaddle(
      ((event.clientX - bounds.left) / bounds.width) * canvas.width,
    );
  }

  private saveMatch(winner: PlayerSide): void {
    if (this.matchRecorded) {
      return;
    }

    this.matchRecorded = true;
    this.api.recordMatch({
      winner,
      playerScore: 100 - this.opponentHealth,
      opponentScore: 100 - this.playerHealth,
      playerHealth: this.playerHealth,
      opponentHealth: this.opponentHealth,
    }).subscribe({
      next: () => {
        this.matchSaved = true;
        this.recordError = '';
      },
      error: (error: unknown) => {
        this.recordError = apiErrorMessage(error);
      },
    });
  }

  @HostListener('window:keydown', ['$event'])
  onKeyDown(event: KeyboardEvent): void {
    if (event.key === 'Enter' && !event.repeat) {
      event.preventDefault();
      if (this.status === 'READY' || this.status === 'PAUSED') {
        this.startPlaying();
      } else if (this.status === 'PLAYING') {
        this.pauseGame();
      } else if (this.status === 'FINISHED') {
        this.restartGame();
      }
      return;
    }

    if (event.key.toLowerCase() === 'r' && !event.repeat) {
      event.preventDefault();
      this.restartGame();
      return;
    }

    if (this.isLocalMultiplayer && event.key.startsWith('Arrow')) {
      event.preventDefault();
    }

    this.engine?.keyDown(event.key);
  }

  @HostListener('window:keyup', ['$event'])
  onKeyUp(event: KeyboardEvent): void {
    this.engine?.keyUp(event.key);
  }

  @HostListener('window:blur')
  onWindowBlur(): void {
    this.engine?.clearKeys();

    if (this.status === 'PLAYING') {
      this.pauseGame();
    }
  }

  private stopAnimation(): void {
    cancelAnimationFrame(this.animationId);
  }

  ngOnDestroy(): void {
    this.stopAnimation();
  }
}
