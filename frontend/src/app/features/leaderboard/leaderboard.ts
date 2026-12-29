import { Component, OnInit } from '@angular/core';
import { DatePipe } from '@angular/common';
import { ArenaApi, ArenaState, apiErrorMessage } from '../../arena-api';

@Component({
  imports: [DatePipe],
  selector: 'app-leaderboard',
  styleUrl: './leaderboard.scss',
  templateUrl: './leaderboard.html',
})
export class Leaderboard implements OnInit {
  state?: ArenaState;
  loadError = '';

  constructor(private readonly api: ArenaApi) {}

  ngOnInit(): void {
    this.api.getState().subscribe({
      next: (state) => (this.state = state),
      error: (error: unknown) => (this.loadError = apiErrorMessage(error)),
    });
  }
}
