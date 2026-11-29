import {Component, inject, input} from '@angular/core';
import {PlayersService} from '../players/players.service';
import {FormsModule} from '@angular/forms';
import {Router, RouterLink} from '@angular/router';
import {Auth} from '@angular/fire/auth';
import {environment} from '../../environments/environment';
import {LiveMatchResumeService} from '../live-match-resume/live-match-resume.service';

@Component({
  selector: 'app-select-group',
  imports: [FormsModule, RouterLink],
  templateUrl: './select-group.component.html',
  standalone: true,
  styleUrl: './select-group.component.scss'
})
export class SelectGroupComponent {

  groups = input<any[]>();
  playersService = inject(PlayersService);
  router = inject(Router);
  private auth = inject(Auth);
  private liveMatchResumeService = inject(LiveMatchResumeService);
  isSuperAdmin = this.auth.currentUser?.email === environment.superAdminEmail;
  selectedGroup!: {admins: string[], id: string, createdBy: string};

  private get currentUserEmail(): string | null {
    return this.auth.currentUser?.email ?? null;
  }

  async submit() {
    const email = this.currentUserEmail;
    if (email && await this.liveMatchResumeService.confirmSwitchGroup(this.selectedGroup.id)) {
      this.playersService.selectGroup(this.selectedGroup, email);
      // The group root picks the start page: Team Builder for admins, statistics for everyone else.
      this.router.navigate(['/home', this.selectedGroup.id]);
    }
  }

  logout() {
    this.auth.signOut().then(() => {
      this.router.navigate(['/']);
    });
  }
}
