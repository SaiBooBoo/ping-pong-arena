import { Injectable } from '@angular/core';
import { Subject } from 'rxjs';

export interface OnlineMessage {
  type: string;
  [key: string]: unknown;
}

@Injectable({ providedIn: 'root' })
export class OnlineMatch {
  private socket: WebSocket | null = null;
  private readonly incoming = new Subject<OnlineMessage>();
  readonly messages = this.incoming.asObservable();
  latestGameState: OnlineMessage | null = null;
  playerName = 'PLAYER';

  async createRoom(playerName: string): Promise<void> {
    this.playerName = playerName;
    await this.connect();
    this.send({ type: 'room:create', playerName });
  }

  async joinRoom(playerName: string, roomCode: string): Promise<void> {
    this.playerName = playerName;
    await this.connect();
    this.send({ type: 'room:join', playerName, roomCode });
  }

  startMatch(): void {
    this.send({ type: 'game:start' });
  }

  sendInput(paddleX: number): void {
    if (this.socket?.readyState === WebSocket.OPEN) {
      this.send({ type: 'game:input', paddleX });
    }
  }

  disconnect(): void {
    const socket = this.socket;
    this.socket = null;
    this.latestGameState = null;
    if (
      socket &&
      socket.readyState !== WebSocket.CLOSED &&
      socket.readyState !== WebSocket.CLOSING
    ) {
      socket.close();
    }
  }

  private async connect(): Promise<void> {
    if (this.socket?.readyState === WebSocket.OPEN) {
      return;
    }

    if (!this.socket || this.socket.readyState === WebSocket.CLOSED) {
      const socket = new WebSocket(this.webSocketUrl());
      this.socket = socket;
      socket.addEventListener('message', (event: MessageEvent<string>) =>
        this.receive(event.data),
      );
      socket.addEventListener('close', () => {
        if (this.socket === socket) {
          this.socket = null;
          this.incoming.next({ type: 'connection:closed' });
        }
      });
      socket.addEventListener('error', () => {
        this.incoming.next({ type: 'connection:error' });
      });
    }

    const socket = this.socket;
    if (!socket) {
      throw new Error('Could not open a multiplayer connection');
    }
    if (socket.readyState === WebSocket.OPEN) {
      return;
    }

    await new Promise<void>((resolve, reject) => {
      const onOpen = () => {
        cleanup();
        resolve();
      };
      const onFailure = () => {
        cleanup();
        reject(new Error('Could not connect to the multiplayer server'));
      };
      const cleanup = () => {
        socket.removeEventListener('open', onOpen);
        socket.removeEventListener('error', onFailure);
        socket.removeEventListener('close', onFailure);
      };

      socket.addEventListener('open', onOpen, { once: true });
      socket.addEventListener('error', onFailure, { once: true });
      socket.addEventListener('close', onFailure, { once: true });
    });
  }

  private send(message: OnlineMessage): void {
    if (!this.socket || this.socket.readyState !== WebSocket.OPEN) {
      throw new Error('The multiplayer server is not connected');
    }
    this.socket.send(JSON.stringify(message));
  }

  private receive(data: string): void {
    try {
      const message: unknown = JSON.parse(data);
      if (
        typeof message !== 'object' ||
        message === null ||
        !('type' in message) ||
        typeof message.type !== 'string'
      ) {
        throw new Error('Invalid multiplayer message');
      }

      const onlineMessage = message as OnlineMessage;
      if (
        onlineMessage.type === 'game:started' ||
        (onlineMessage.type === 'game:state' && !this.latestGameState)
      ) {
        this.latestGameState = onlineMessage;
      }
      this.incoming.next(onlineMessage);
    } catch {
      this.incoming.next({
        type: 'client:error',
        message: 'Received an invalid message from the multiplayer server.',
      });
    }
  }

  private webSocketUrl(): string {
    const scheme = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${scheme}//${window.location.host}/ws`;
  }
}
