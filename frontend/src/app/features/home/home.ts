import { Component, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ArenaApi, ArenaState, apiErrorMessage } from '../../arena-api';

@Component({
  imports: [RouterLink],
   standalone: true,
  selector: 'app-home',
  styleUrl: './home.scss',
  templateUrl: './home.html',
})
export class Home implements OnInit {
  state?: ArenaState;
  loadError = '';
  difficultyOptionsOpen = false;
  multiplayerOptionsOpen = false;

  constructor(private readonly api: ArenaApi) {}

  toggleDifficultyOptions(): void {
    this.difficultyOptionsOpen = !this.difficultyOptionsOpen;
    this.multiplayerOptionsOpen = false;
  }

  toggleMultiplayerOptions(): void {
    this.multiplayerOptionsOpen = !this.multiplayerOptionsOpen;
    this.difficultyOptionsOpen = false;
  }

  ngOnInit(): void {
    this.api.getState().subscribe({
      next: (state) => (this.state = state),
      error: (error: unknown) => (this.loadError = apiErrorMessage(error)),
    });
  }

  get winRate(): string {
    if (!this.state || this.state.profile.matches === 0) {
      return '--';
    }

    return `${Math.round(
      (this.state.profile.wins / this.state.profile.matches) * 100,
    )}%`;
  }
}
