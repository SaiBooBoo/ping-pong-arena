import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { afterEach, vi } from 'vitest';
import { ArenaApi } from '../../arena-api';
import { Game } from './game';

describe('Game', () => {
  let component: Game;
  let fixture: ComponentFixture<Game>;
  let routeMode: string | null;
  let routeDifficulty: string | null;
  const fillRect = vi.fn();
  const getState = vi.fn(() => of({ profile: { name: 'PLAYER 1' } }));
  const recordMatch = vi.fn(() => of({}));
  const canvasContext = {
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

  beforeEach(async () => {
    fillRect.mockClear();
    getState.mockClear();
    recordMatch.mockClear();
    routeMode = null;
    routeDifficulty = null;
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
      canvasContext,
    );

    await TestBed.configureTestingModule({
      imports: [Game],
      providers: [
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              queryParamMap: {
                get: (key: string) =>
                  key === 'mode'
                    ? routeMode
                    : key === 'difficulty'
                      ? routeDifficulty
                      : null,
              },
            },
          },
        },
        {
          provide: ArenaApi,
          useValue: {
            getState,
            recordMatch,
          },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(Game);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('renders both paddles before the first game starts', () => {
    expect(fillRect).toHaveBeenCalledWith(201, 564, 98, 20);
    expect(fillRect).toHaveBeenCalledWith(201, 16, 98, 20);
  });

  it('uses the selected CPU difficulty and defaults invalid values to normal', async () => {
    routeDifficulty = 'hard';
    fixture.destroy();
    fixture = TestBed.createComponent(Game);
    component = fixture.componentInstance;
    await fixture.whenStable();

    expect(component.difficulty).toBe('hard');
    expect(component.difficultyLabel).toBe('ABSOLUTELY COOKED');
    expect(component['engine']['opponent'].speed).toBe(8.5);

    routeDifficulty = 'unknown';
    fixture.destroy();
    fixture = TestBed.createComponent(Game);
    component = fixture.componentInstance;
    await fixture.whenStable();

    expect(component.difficulty).toBe('normal');
    expect(component['engine']['opponent'].speed).toBe(5.5);
  });

  it('maps table pointer movement to the player paddle position', () => {
    const canvas = fixture.nativeElement.querySelector('canvas');
    vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue({
      left: 10,
      width: 250,
    } as DOMRect);

    component.onBoardPointerMove({ clientX: 135 } as PointerEvent);

    expect(component['engine']['player'].x).toBe(205);
  });

  it('moves the paddle when the pointer is over the ready overlay', () => {
    const canvas = fixture.nativeElement.querySelector('canvas');
    vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue({
      left: 10,
      width: 250,
    } as DOMRect);
    const overlay = fixture.nativeElement.querySelector('.game-overlay');
    const pointerMove = new MouseEvent('pointermove', {
      bubbles: true,
      clientX: 210,
    });

    overlay.dispatchEvent(pointerMove);

    expect(component['engine']['player'].x).toBe(355);
  });

  it('should start playing immediately when restarted', () => {
    component.restartGame();

    expect(component.status).toBe('PLAYING');
    expect(component.playerHealth).toBe(100);
    expect(component.opponentHealth).toBe(100);
  });

  it('starts on Enter and does not restart while Enter is held', () => {
    component.onKeyDown(new KeyboardEvent('keydown', { key: 'Enter' }));

    expect(component.status).toBe('PLAYING');

    component.playerHealth = 40;
    component.onKeyDown(
      new KeyboardEvent('keydown', { key: 'Enter', repeat: true }),
    );
    expect(component.status).toBe('PLAYING');
    expect(component.playerHealth).toBe(40);
  });

  it('restarts the game on R', () => {
    component.status = 'FINISHED';
    component.playerHealth = 0;

    component.onKeyDown(new KeyboardEvent('keydown', { key: 'r' }));

    expect(component.status).toBe('PLAYING');
    expect(component.playerHealth).toBe(100);
    expect(component.opponentHealth).toBe(100);
  });

  it('pauses and resumes with Enter', () => {
    component.onKeyDown(new KeyboardEvent('keydown', { key: 'Enter' }));
    component.onKeyDown(new KeyboardEvent('keydown', { key: 'Enter' }));
    expect(component.status).toBe('PAUSED');

    component.onKeyDown(new KeyboardEvent('keydown', { key: 'Enter' }));
    expect(component.status).toBe('PLAYING');
  });

  it('uses local controls and does not record local matches for rating', async () => {
    routeMode = 'local';
    fixture.destroy();
    getState.mockClear();
    fixture = TestBed.createComponent(Game);
    component = fixture.componentInstance;
    await fixture.whenStable();

    expect(component.isLocalMultiplayer).toBe(true);
    expect(component.opponentName).toBe('PLAYER 2');
    expect(getState).not.toHaveBeenCalled();

    component.status = 'PLAYING';
    component['engine'].update = vi.fn().mockReturnValue('player');
    component['loop']();

    expect(component.status).toBe('FINISHED');
    expect(recordMatch).not.toHaveBeenCalled();
  });
});
