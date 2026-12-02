import {Component, inject} from '@angular/core';
import {RouterLink} from '@angular/router';
import {ModalComponent} from '../../../modals/modal/modal.component';
import {CreateDraftSessionService} from '../services/create-draft-session.service';

/** The draft this admin started: live progress, the link to share, open and cancel. */
@Component({
  selector: 'app-draft-in-progress',
  imports: [RouterLink, ModalComponent],
  templateUrl: './draft-in-progress.component.html',
  styleUrl: './draft-in-progress.component.scss',
})
export class DraftInProgressComponent {
  protected createDraftSessionService = inject(CreateDraftSessionService);
}
