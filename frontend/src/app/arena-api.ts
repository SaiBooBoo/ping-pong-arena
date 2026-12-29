import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

export interface PlayerProfile {
  id: string;
  name: string;
  avatarColor: string;
  rating: number;
  rankName: string;
  totalScore: number;
  bestScore: number;
  matches: number;
  wins: number;
  losses: number;
}

export interface MatchRecord {
  id: string;
  playedAt: string;
  playerName: string;
  opponentName: string;
  winner: 'player' | 'opponent';
  playerScore: number;
  opponentScore: number;
  playerHealth: number;
  opponentHealth: number;
  ratingDelta: number;
  ratingAfter: number;
}

export interface LeaderboardEntry extends PlayerProfile {}

export interface ArenaState {
  profile: PlayerProfile;
  rank: number;
  totalPlayers: number;
  leaderboard: LeaderboardEntry[];
  matches: MatchRecord[];
}

@Injectable({ providedIn: 'root' })
export class ArenaApi {
  private readonly http = inject(HttpClient);

  getState(): Observable<ArenaState> {
    return this.http.get<ArenaState>('/api/state');
  }

  updateProfile(profile: {
    name: string;
    avatarColor: string;
  }): Observable<ArenaState> {
    return this.http.put<ArenaState>('/api/profile', profile);
  }

  recordMatch(result: {
    winner: 'player' | 'opponent';
    playerScore: number;
    opponentScore: number;
    playerHealth: number;
    opponentHealth: number;
  }): Observable<ArenaState> {
    return this.http.post<ArenaState>('/api/matches', result);
  }
}

export function apiErrorMessage(error: unknown): string {
  if (typeof error === 'object' && error !== null && 'error' in error) {
    const responseBody = error.error;
    if (
      typeof responseBody === 'object' &&
      responseBody !== null &&
      'error' in responseBody &&
      typeof responseBody.error === 'string'
    ) {
      return responseBody.error;
    }
  }

  return 'Could not reach the game data service. Start the backend and try again.';
}
