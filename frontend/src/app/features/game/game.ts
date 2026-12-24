
import {
  AfterViewInit,
  Component,
  ElementRef,
  HostListener,
  OnDestroy,
  ViewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { GameEngine, PlayerSide } from './engine/game-engine';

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
export class Game implements AfterViewInit, OnDestroy {
  @ViewChild('gameCanvas')
  canvasRef!: ElementRef<HTMLCanvasElement>;

  private engine!: GameEngine;
  private animationId = 0;

  private nextServeTimer?: ReturnType<typeof setTimeout>;

  status: GameStatus = 'READY';

  playerScore = 0;
  opponentScore = 0;

  readonly winningScore = 3;

  winner: PlayerSide | null = null;

  ngAfterViewInit(): void {
    this.engine = new GameEngine(
      this.canvasRef.nativeElement
    );

    this.engine.render();
  }

  get isRunning(): boolean {
    return this.status === 'PLAYING';
  }

  get buttonLabel(): string {
    switch (this.status) {
      case 'READY':
        return 'START';

      case 'PLAYING':
        return 'PAUSE';

      case 'PAUSED':
        return 'RESUME';

      case 'FINISHED':
        return 'PLAY AGAIN';
    }
  }

  toggleGame(): void {
    switch (this.status) {
      case 'READY':
        this.startPlaying();
        break;

      case 'PLAYING':
        this.pauseGame();
        break;

      case 'PAUSED':
        this.resumeGame();
        break;

      case 'FINISHED':
        this.restartGame();
        break;
    }
  }

  restartGame(): void {
    this.resetGame();
    this.startPlaying();
  }

  private startPlaying(): void {
    this.clearNextServe();
    this.status = 'PLAYING';
    this.animationId = requestAnimationFrame(this.loop);
  }

  private pauseGame(): void {
    this.status = 'PAUSED';

    this.stopAnimation();
    this.clearNextServe();
  }

  private resumeGame(): void {
    this.startPlaying();
  }

  private loop = (): void => {
    if (this.status !== 'PLAYING') {
      return;
    }

    const pointWinner = this.engine.update();

    this.syncScores();
    this.engine.render();

    if (pointWinner) {
      this.handlePoint(pointWinner);
      return;
    }

    this.animationId = requestAnimationFrame(this.loop);
  };

  private handlePoint(pointWinner: PlayerSide): void {
    this.stopAnimation();

    // The winner of this point is the match winner
    // if they reach the required score.
    if (
      this.playerScore >= this.winningScore ||
      this.opponentScore >= this.winningScore
    ) {
      this.winner = pointWinner;
      this.status = 'FINISHED';
      return;
    }

    // The player who lost the point serves next.
    const loser: PlayerSide =
      pointWinner === 'player' ? 'opponent' : 'player';

    this.engine.serveFrom(loser);
    this.engine.render();

    this.status = 'READY';

    // Automatically prepare the next point.
    this.nextServeTimer = setTimeout(() => {
      this.nextServeTimer = undefined;
      if (this.status === 'READY') {
        this.startPlaying();
      }
    }, 800);
  }

  resetGame(): void {
    this.stopAnimation();
    this.clearNextServe();

    this.engine.reset();

    this.playerScore = 0;
    this.opponentScore = 0;
    this.winner = null;

    this.status = 'READY';

    this.engine.render();
  }

  private syncScores(): void {
    this.playerScore = this.engine.playerScore;
    this.opponentScore = this.engine.opponentScore;
  }

  @HostListener('window:keydown', ['$event'])
  onKeyDown(event: KeyboardEvent): void {
    if (['ArrowLeft', 'ArrowRight'].includes(event.key)) {
      event.preventDefault();
    }

    if (this.status === 'PLAYING') {
      this.engine.keyDown(event.key);
    }
  }

  @HostListener('window:keyup', ['$event'])
  onKeyUp(event: KeyboardEvent): void {
    this.engine?.keyUp(event.key);
  }

  private stopAnimation(): void {
    cancelAnimationFrame(this.animationId);
  }

  private clearNextServe(): void {
    if (this.nextServeTimer) {
      clearTimeout(this.nextServeTimer);
      this.nextServeTimer = undefined;
    }
  }

  ngOnDestroy(): void {
    this.stopAnimation();
    this.clearNextServe();
  }
}
