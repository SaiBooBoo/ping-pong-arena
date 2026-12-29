import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Subject } from 'rxjs';
import { vi } from 'vitest';
import { OnlineMatch, OnlineMessage } from '../../online-match';
import { OnlineLobby } from './online-lobby';

describe('OnlineLobby', () => {
  let fixture: ComponentFixture<OnlineLobby>;
  let messages: Subject<OnlineMessage>;
  let online: {
    messages: Subject<OnlineMessage>;
    createRoom: ReturnType<typeof vi.fn>;
    joinRoom: ReturnType<typeof vi.fn>;
    startMatch: ReturnType<typeof vi.fn>;
    disconnect: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    messages = new Subject<OnlineMessage>();
    online = {
      messages,
      createRoom: vi.fn().mockResolvedValue(undefined),
      joinRoom: vi.fn().mockResolvedValue(undefined),
      startMatch: vi.fn(),
      disconnect: vi.fn(),
    };

    await TestBed.configureTestingModule({
      imports: [OnlineLobby],
      providers: [
        provideRouter([]),
        { provide: OnlineMatch, useValue: online },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(OnlineLobby);
    fixture.detectChanges();
  });

  it('creates a room and displays the room code when the server responds', async () => {
    fixture.componentInstance.playerName = 'Pixel Ace';
    await fixture.componentInstance.createRoom();
    messages.next({ type: 'room:created', roomCode: 'PONG42' });
    fixture.detectChanges();

    expect(online.createRoom).toHaveBeenCalledWith('Pixel Ace');
    expect(fixture.nativeElement.textContent).toContain('PONG42');
    expect(fixture.nativeElement.textContent).toContain('WAITING FOR PLAYER 2');
  });

  it('enables starting once the second player joins', () => {
    messages.next({ type: 'room:created', roomCode: 'PONG42' });
    messages.next({ type: 'room:player-joined', playerName: 'Player Two' });
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Player Two');
    const startButton = fixture.nativeElement.querySelector(
      '.room-status .action',
    ) as HTMLButtonElement;
    expect(startButton.textContent).toContain('START MATCH');

    startButton.click();
    expect(online.startMatch).toHaveBeenCalledOnce();
  });

  it('requires a room code before joining', async () => {
    await fixture.componentInstance.joinRoom();

    expect(online.joinRoom).not.toHaveBeenCalled();
    expect(fixture.componentInstance.errorMessage).toContain('room code');
  });
});
