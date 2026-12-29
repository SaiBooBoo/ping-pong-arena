import { Component, OnDestroy } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';
import { OnlineMatch, OnlineMessage } from '../../online-match';

@Component({
  selector: 'app-online-lobby',
  standalone: true,
  imports: [FormsModule, RouterLink],
  templateUrl: './online-lobby.html',
  styleUrl: './online-lobby.scss',
})
export class OnlineLobby implements OnDestroy {
  playerName = '';
  roomCode = '';
  createdRoomCode = '';
  opponentName = 'WAITING FOR OPPONENT';
  connectionStatus = 'NOT CONNECTED';
  errorMessage = '';
  isConnected = false;
  isRoomReady = false;
  isConnecting = false;
  private handingOffToGame = false;
  private readonly subscription: Subscription;

  constructor(
    private readonly online: OnlineMatch,
    private readonly router: Router,
  ) {
    this.subscription = this.online.messages.subscribe((message) =>
      this.handleMessage(message),
    );
  }

  get locationProtocolLabel(): string {
    return window.location.protocol === 'https:' ? 'WSS' : 'WS';
  }

  get locationHost(): string {
    return window.location.host;
  }

  async createRoom(): Promise<void> {
    this.errorMessage = '';
    this.isConnecting = true;
    try {
      await this.online.createRoom(this.normalizedName);
      this.isConnected = true;
      this.connectionStatus = 'CONNECTED · CREATING ROOM';
    } catch (error) {
      this.setConnectionError(error);
    } finally {
      this.isConnecting = false;
    }
  }

  async joinRoom(): Promise<void> {
    const code = this.roomCode.trim().toUpperCase();
    if (!code) {
      this.errorMessage = 'Enter a room code to join.';
      return;
    }

    this.errorMessage = '';
    this.isConnecting = true;
    try {
      await this.online.joinRoom(this.normalizedName, code);
      this.isConnected = true;
      this.connectionStatus = 'CONNECTED · JOINING ROOM';
    } catch (error) {
      this.setConnectionError(error);
    } finally {
      this.isConnecting = false;
    }
  }

  startMatch(): void {
    this.errorMessage = '';
    try {
      this.online.startMatch();
      this.connectionStatus = 'WAITING FOR BOTH PLAYERS';
    } catch (error) {
      this.setConnectionError(error);
    }
  }

  disconnect(): void {
    this.online.disconnect();
    this.resetLobby();
  }

  ngOnDestroy(): void {
    this.subscription.unsubscribe();
    if (!this.handingOffToGame) {
      this.online.disconnect();
    }
  }

  private handleMessage(message: OnlineMessage): void {
    switch (message.type) {
      case 'room:created':
      case 'room:joined':
        this.createdRoomCode = this.stringValue(message['roomCode']);
        this.connectionStatus =
          message.type === 'room:created'
            ? 'ROOM CREATED · WAITING FOR PLAYER 2'
            : 'ROOM JOINED · WAITING FOR PLAYER 1';
        this.isConnected = true;
        this.isRoomReady =
          this.stringValue(message['opponentName']).length > 0;
        if (this.isRoomReady) {
          this.opponentName = this.stringValue(message['opponentName']);
        }
        break;
      case 'room:player-joined':
        this.opponentName =
          this.stringValue(message['playerName']) || 'PLAYER 2';
        this.isRoomReady = true;
        this.connectionStatus = 'OPPONENT CONNECTED';
        break;
      case 'room:player-left':
        this.opponentName = 'WAITING FOR OPPONENT';
        this.isRoomReady = false;
        this.connectionStatus = 'OPPONENT DISCONNECTED';
        break;
      case 'game:started':
        this.handingOffToGame = true;
        void this.router.navigate(['/game'], {
          queryParams: { mode: 'online', roomCode: this.createdRoomCode },
        });
        break;
      case 'room:error':
        this.errorMessage =
          this.stringValue(message['message']) || 'The room request failed.';
        this.isConnected = false;
        this.isRoomReady = false;
        this.createdRoomCode = '';
        this.connectionStatus = 'ROOM REQUEST FAILED';
        break;
      case 'client:error':
        this.errorMessage = this.stringValue(message['message']);
        break;
      case 'connection:error':
        this.errorMessage =
          'Could not reach the multiplayer server. Check that the backend is running.';
        this.connectionStatus = 'CONNECTION ERROR';
        break;
      case 'connection:closed':
        this.isConnected = false;
        this.isRoomReady = false;
        this.connectionStatus = 'DISCONNECTED';
        break;
    }
  }

  private get normalizedName(): string {
    return this.playerName.trim().slice(0, 20) || 'PLAYER';
  }

  private stringValue(value: unknown): string {
    return typeof value === 'string' ? value : '';
  }

  private setConnectionError(error: unknown): void {
    this.errorMessage =
      error instanceof Error
        ? error.message
        : 'Could not connect to the multiplayer server.';
    this.connectionStatus = 'CONNECTION ERROR';
  }

  private resetLobby(): void {
    this.isConnected = false;
    this.isRoomReady = false;
    this.createdRoomCode = '';
    this.connectionStatus = 'NOT CONNECTED';
    this.errorMessage = '';
    this.opponentName = 'WAITING FOR OPPONENT';
  }
}
