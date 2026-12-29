import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { NEVER } from 'rxjs';
import { ArenaApi } from '../../arena-api';
import { Home } from './home';

describe('Home', () => {
  let component: Home;
  let fixture: ComponentFixture<Home>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Home],
      providers: [
        provideRouter([]),
        { provide: ArenaApi, useValue: { getState: () => NEVER } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(Home);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('offers CPU and multiplayer game modes', () => {
    const modeLinks = fixture.nativeElement.querySelectorAll('.mode-button');

    expect(modeLinks).toHaveLength(2);
    expect(modeLinks[0].textContent).toContain('SINGLE PLAYER');
    expect(modeLinks[1].textContent).toContain('MULTIPLAYER');
  });

  it('reveals threat-colored CPU difficulty choices when single player is selected', () => {
    const singlePlayerButton = fixture.nativeElement.querySelector(
      '.single-player',
    ) as HTMLButtonElement;

    expect(singlePlayerButton.getAttribute('aria-expanded')).toBe('false');
    singlePlayerButton.click();
    fixture.detectChanges();

    const difficultyOptions =
      fixture.nativeElement.querySelectorAll('.difficulty-option');
    expect(singlePlayerButton.getAttribute('aria-expanded')).toBe('true');
    expect(difficultyOptions).toHaveLength(3);
    expect(difficultyOptions[0].textContent).toContain('WALK IN THE PARK');
    expect(difficultyOptions[0].getAttribute('href')).toContain(
      'difficulty=easy',
    );
    expect(difficultyOptions[1].textContent).toContain('SLIGHTLY FUCKED');
    expect(difficultyOptions[1].getAttribute('href')).toContain(
      'difficulty=normal',
    );
    expect(difficultyOptions[2].textContent).toContain('ABSOLUTELY COOKED');
    expect(difficultyOptions[2].getAttribute('href')).toContain(
      'difficulty=hard',
    );
  });

  it('reveals local and online multiplayer choices', () => {
    const multiplayerButton = fixture.nativeElement.querySelector(
      '.multiplayer',
    ) as HTMLButtonElement;

    multiplayerButton.click();
    fixture.detectChanges();

    const options = fixture.nativeElement.querySelectorAll(
      '.multiplayer-options .difficulty-option',
    );
    expect(multiplayerButton.getAttribute('aria-expanded')).toBe('true');
    expect(options).toHaveLength(2);
    expect(options[0].textContent).toContain('LOCAL');
    expect(options[0].getAttribute('href')).toContain('mode=local');
    expect(options[1].textContent).toContain('ONLINE');
    expect(options[1].textContent).toContain('CREATE OR JOIN A ROOM');
    expect(options[1].getAttribute('href')).toBe('/online');

    fixture.nativeElement.querySelector('.single-player').click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.multiplayer-options')).toBeNull();
    expect(
      fixture.nativeElement
        .querySelector('.single-player')
        .getAttribute('aria-expanded'),
    ).toBe('true');
  });
});
