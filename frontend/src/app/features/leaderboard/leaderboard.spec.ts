import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { ArenaApi, ArenaState } from '../../arena-api';
import { Leaderboard } from './leaderboard';

describe('Leaderboard', () => {
  let component: Leaderboard;
  let fixture: ComponentFixture<Leaderboard>;
  const state: ArenaState = {
    profile: {
      id: 'player-1',
      name: 'PLAYER 1',
      avatarColor: '#ffffff',
      rating: 1000,
      rankName: 'ROOKIE',
      totalScore: 42,
      bestScore: 0,
      matches: 0,
      wins: 0,
      losses: 0,
    },
    rank: 0,
    totalPlayers: 0,
    leaderboard: [],
    matches: [],
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Leaderboard],
      providers: [
        {
          provide: ArenaApi,
          useValue: { getState: () => of(state) },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(Leaderboard);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('shows an empty state when there are no ranked players', () => {
    const emptyState = fixture.nativeElement.querySelector('[role="status"]');

    expect(emptyState.textContent).toContain('NO DATA TO SHOW');
    expect(emptyState.textContent).toContain('42');
    expect(fixture.nativeElement.querySelector('.ranking-board')).toBeNull();
  });
});
