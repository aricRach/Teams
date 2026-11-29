import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LiveGameBarService } from './live-game-bar.service';

/** Shown on every page but the game page while a game is live on this device; tapping it opens the game page. */
@Component({
  selector: 'app-live-game-bar',
  imports: [RouterLink],
  templateUrl: './live-game-bar.component.html',
  styleUrl: './live-game-bar.component.scss',
  providers: [LiveGameBarService],
})
export class LiveGameBarComponent {
  protected liveGameBarService = inject(LiveGameBarService);
}
