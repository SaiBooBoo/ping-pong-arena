import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ArenaApi, ArenaState, apiErrorMessage } from '../../arena-api';

@Component({
  imports: [FormsModule],
  selector: 'app-profile',
  styleUrl: './profile.scss',
  templateUrl: './profile.html',
})
export class Profile implements OnInit {
  state?: ArenaState;
  name = '';
  avatarColor = '#ff6bca';
  loadError = '';
  saveError = '';
  saveMessage = '';
  saving = false;

  constructor(private readonly api: ArenaApi) {}

  ngOnInit(): void {
    this.api.getState().subscribe({
      next: (state) => {
        this.state = state;
        this.name = state.profile.name;
        this.avatarColor = state.profile.avatarColor;
      },
      error: (error: unknown) => (this.loadError = apiErrorMessage(error)),
    });
  }

  
  saveProfile(): void {
    this.saving = true;
    this.saveError = '';
    this.saveMessage = '';

    this.api.updateProfile({ name: this.name, avatarColor: this.avatarColor }).subscribe({
      next: (state) => {
        this.state = state;
        this.name = state.profile.name;
        this.avatarColor = state.profile.avatarColor;
        this.saveMessage = 'PLAYER CARD SAVED';
        this.saving = false;
      },
      error: (error: unknown) => {
        this.saveError = apiErrorMessage(error);
        this.saving = false;
      },
    });
  }
}
