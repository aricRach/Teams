import {Component, inject} from '@angular/core';
import {ReactiveFormsModule} from '@angular/forms';
import {FormLayoutComponent} from '../../shared/layouts/form-layout/form-layout.component';
import {PlayersTableComponent} from '../../shared/players-table/players-table.component';
import {EditAllPlayersService} from '../services/edit-all-players.service';

@Component({
  selector: 'app-edit-all-players',
  imports: [ReactiveFormsModule, FormLayoutComponent, PlayersTableComponent],
  providers: [EditAllPlayersService],
  templateUrl: './edit-all-players.component.html',
  styleUrl: './edit-all-players.component.scss',
})
export class EditAllPlayersComponent {
  protected editAllPlayersService = inject(EditAllPlayersService);

  // Read by exitFormGuard, which asks before leaving with unsaved edits.
  readonly hasUnsavedChanges = this.editAllPlayersService.hasChanges;
}
