import {Component, inject} from '@angular/core';
import {CreateDraftSessionService} from './services/create-draft-session.service';
import {DraftSetupComponent} from './draft-setup/draft-setup.component';
import {DraftInProgressComponent} from './draft-in-progress/draft-in-progress.component';
import {DataLayoutComponent} from '../shared/layouts/data-layout/data-layout.component';

@Component({
  selector: 'app-create-draft-session',
  imports: [DataLayoutComponent, DraftSetupComponent, DraftInProgressComponent],
  providers: [CreateDraftSessionService],
  templateUrl: './create-draft-session.component.html',
})
export class CreateDraftSessionComponent {
  protected createDraftSessionService = inject(CreateDraftSessionService);
}
