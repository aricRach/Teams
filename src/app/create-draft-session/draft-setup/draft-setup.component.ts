import {Component, inject} from '@angular/core';
import {CreateDraftSessionService} from '../services/create-draft-session.service';

/** Choosing the players and captains for a new draft. */
@Component({
  selector: 'app-draft-setup',
  imports: [],
  templateUrl: './draft-setup.component.html',
  styleUrl: './draft-setup.component.scss',
})
export class DraftSetupComponent {
  protected createDraftSessionService = inject(CreateDraftSessionService);
}
