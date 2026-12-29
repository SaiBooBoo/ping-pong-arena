import { afterEach, describe, expect, it, vi } from 'vitest';
import { OnlineMatch, OnlineMessage } from './online-match';

class MockWebSocket {
  static readonly CONNECTING = 0;
  static readonly OPEN = 1;
  static readonly CLOSING = 2;
  static readonly CLOSED = 3;
  static instances: MockWebSocket[] = [];

  readyState = MockWebSocket.CONNECTING;
  sent: string[] = [];
  private readonly listeners = new Map<string, Set<EventListener>>();

  constructor(readonly url: string) {
    MockWebSocket.instances.push(this);
  }

  addEventListener(
    type: string,
    listener: EventListener,
    options?: boolean | AddEventListenerOptions,
  ): void {
    const listeners = this.listeners.get(type) ?? new Set<EventListener>();
    listeners.add(listener);
    this.listeners.set(type, listeners);
    if (typeof options === 'object' && options.once) {
      const original = listener;
      const onceListener: EventListener = (event) => {
        listeners.delete(onceListener);
        original(event);
      };
      listeners.delete(listener);
      listeners.add(onceListener);
    }
  }

  removeEventListener(type: string, listener: EventListener): void {
    this.listeners.get(type)?.delete(listener);
  }

  send(data: string): void {
    this.sent.push(data);
  }

  close(): void {
    this.readyState = MockWebSocket.CLOSED;
    this.emit('close', new Event('close'));
  }

  open(): void {
    this.readyState = MockWebSocket.OPEN;
    this.emit('open', new Event('open'));
  }

  receive(message: string): void {
    this.emit('message', new MessageEvent('message', { data: message }));
  }

  private emit(type: string, event: Event): void {
    for (const listener of this.listeners.get(type) ?? []) {
      listener(event);
    }
  }
}

describe('OnlineMatch', () => {
  afterEach(() => {
    MockWebSocket.instances = [];
    vi.unstubAllGlobals();
  });

  it('creates a room over the same-host WebSocket and retains the room response', async () => {
    vi.stubGlobal('WebSocket', MockWebSocket);
    const online = new OnlineMatch();
    const messages: OnlineMessage[] = [];
    online.messages.subscribe((message) => messages.push(message));

    const createRoom = online.createRoom('Pixel Ace');
    await Promise.resolve();
    const socket = MockWebSocket.instances[0];
    expect(socket.url).toBe(`ws://${window.location.host}/ws`);
    socket.open();
    await createRoom;

    expect(JSON.parse(socket.sent[0])).toEqual({
      type: 'room:create',
      playerName: 'Pixel Ace',
    });

    socket.receive(JSON.stringify({ type: 'game:started', roomCode: 'PONG42' }));
    expect(online.latestGameState?.type).toBe('game:started');
    expect(messages.at(-1)?.type).toBe('game:started');

    online.sendInput(120);
    expect(JSON.parse(socket.sent[1])).toEqual({
      type: 'game:input',
      paddleX: 120,
    });
  });

  it('reports malformed messages instead of throwing', async () => {
    vi.stubGlobal('WebSocket', MockWebSocket);
    const online = new OnlineMatch();
    const messages: OnlineMessage[] = [];
    online.messages.subscribe((message) => messages.push(message));

    const createRoom = online.createRoom('Player');
    await Promise.resolve();
    const socket = MockWebSocket.instances[0];
    socket.open();
    await createRoom;
    socket.receive('not json');

    expect(messages.at(-1)?.type).toBe('client:error');
  });
});
