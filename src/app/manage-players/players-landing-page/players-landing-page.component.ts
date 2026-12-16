import {Component, computed, inject} from '@angular/core';
import {LandingPageComponent, NavigationItemType} from 'ui';
import {PlayersService} from '../../players/players.service';

@Component({
  selector: 'app-players-landing-page',
  imports: [LandingPageComponent],
  templateUrl: './players-landing-page.component.html',
  styleUrl: './players-landing-page.component.scss'
})
export class PlayersLandingPageComponent {

  playersService = inject(PlayersService);

  // Edit Player, Edit All Players and Community Ratings ask for the admin code when opened (protectedPageGuard).
  pages = computed(() =>
    [
      { alias: 'Add Players', link: this.playersService.groupUrl('players/register-players'), type: NavigationItemType.LINK },
      { alias: 'Edit Player', link: this.playersService.groupUrl('players/manage-players/edit-player'), type: NavigationItemType.LINK },
      { alias: 'Edit All Players', link: this.playersService.groupUrl('players/edit-all-players'), type: NavigationItemType.LINK },
      { alias: 'Reactivate Players', link: this.playersService.groupUrl('players/reactivate-players'), type: NavigationItemType.LINK },
      { alias: 'Community Ratings', link: this.playersService.groupUrl('players/community-ratings'), type: NavigationItemType.LINK },
    ])
}
