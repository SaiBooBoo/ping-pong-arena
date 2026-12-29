import { __decorate } from "tslib";
import { Component, HostListener, ViewChild, } from '@angular/core';
import { RouterLink } from '@angular/router';
import { GameEngine } from './engine/game-engine';
let Game = class Game {
    canvasRef;
    engine;
    animationId = 0;
    nextServeTimer;
    status = 'READY';
    playerScore = 0;
    opponentScore = 0;
    winningScore = 3;
    winner = null;
    ngAfterViewInit() {
        this.engine = new GameEngine(this.canvasRef.nativeElement);
        this.engine.render();
    }
    get isRunning() {
        return this.status === 'PLAYING';
    }
    get buttonLabel() {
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
    toggleGame() {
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
    restartGame() {
        this.resetGame();
        this.startPlaying();
    }
    startPlaying() {
        this.clearNextServe();
        this.status = 'PLAYING';
        this.animationId = requestAnimationFrame(this.loop);
    }
    pauseGame() {
        this.status = 'PAUSED';
        this.stopAnimation();
        this.clearNextServe();
    }
    resumeGame() {
        this.startPlaying();
    }
    loop = () => {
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
    handlePoint(pointWinner) {
        this.stopAnimation();
        // The winner of this point is the match winner
        // if they reach the required score.
        if (this.playerScore >= this.winningScore ||
            this.opponentScore >= this.winningScore) {
            this.winner = pointWinner;
            this.status = 'FINISHED';
            return;
        }
        // The player who lost the point serves next.
        const loser = pointWinner === 'player' ? 'opponent' : 'player';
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
    resetGame() {
        this.stopAnimation();
        this.clearNextServe();
        this.engine.reset();
        this.playerScore = 0;
        this.opponentScore = 0;
        this.winner = null;
        this.status = 'READY';
        this.engine.render();
    }
    syncScores() {
        this.playerScore = this.engine.playerScore;
        this.opponentScore = this.engine.opponentScore;
    }
    onKeyDown(event) {
        if (['ArrowLeft', 'ArrowRight'].includes(event.key)) {
            event.preventDefault();
        }
        if (this.status === 'PLAYING') {
            this.engine.keyDown(event.key);
        }
    }
    onKeyUp(event) {
        this.engine?.keyUp(event.key);
    }
    stopAnimation() {
        cancelAnimationFrame(this.animationId);
    }
    clearNextServe() {
        if (this.nextServeTimer) {
            clearTimeout(this.nextServeTimer);
            this.nextServeTimer = undefined;
        }
    }
    ngOnDestroy() {
        this.stopAnimation();
        this.clearNextServe();
    }
};
__decorate([
    ViewChild('gameCanvas')
], Game.prototype, "canvasRef", void 0);
__decorate([
    HostListener('window:keydown', ['$event'])
], Game.prototype, "onKeyDown", null);
__decorate([
    HostListener('window:keyup', ['$event'])
], Game.prototype, "onKeyUp", null);
Game = __decorate([
    Component({
        selector: 'app-game',
        standalone: true,
        imports: [RouterLink],
        templateUrl: './game.html',
        styleUrl: './game.scss',
    })
], Game);
export { Game };
