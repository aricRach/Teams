import {Component, input, output} from '@angular/core';
import {FormArray, FormGroup, ReactiveFormsModule} from '@angular/forms';
import {PLAYER_NAME_MAX_LENGTH} from '../../players/models/player.model';
import {playerFieldError} from './utils/player-field-error.util';
import {PlayerAvatarComponent} from '../player-avatar/player-avatar.component';

/**
 * The players table shared by Register Players and Edit All Players. It only shows the rows the page's
 * service builds: each row is a FormGroup with name, rating, email and isGuest (and id when editing).
 */
@Component({
  selector: 'app-players-table',
  imports: [ReactiveFormsModule, PlayerAvatarComponent],
  templateUrl: './players-table.component.html',
  styleUrl: './players-table.component.scss',
})
export class PlayersTableComponent {
  readonly rows = input.required<FormArray<FormGroup>>();
  /** Register Players adds and deletes rows; Edit All Players edits a fixed list. */
  readonly allowAddRemoveRows = input(false);
  /** 'edit' shows a checkbox; 'readonly' only labels guests, since changing it may need to clear statistics. */
  readonly guestColumn = input<'edit' | 'readonly'>('edit');
  /** A small read-only photo (or initials) before the name, from the row's photoUrl. Hidden on phones. */
  readonly showAvatar = input(false);
  /**
   * Leaves unchanged guest rows out of the table. A changed guest stays visible, so an edit (or its error)
   * that will be saved, or that blocks Save, is never hidden.
   */
  readonly hideGuests = input(false);
  /** Ids of rows to highlight as changed. */
  readonly changedRowIds = input<Set<string>>(new Set());
  readonly removeRow = output<number>();

  protected readonly playerNameMaxLength = PLAYER_NAME_MAX_LENGTH;
  protected readonly playerFieldError = playerFieldError;

  // A method, not a computed: Register adds and removes rows in the same FormArray, which a signal
  // wouldn't notice.
  protected visibleRows(): FormGroup[] {
    const rows = this.rows().controls;
    if (!this.hideGuests()) return rows;
    const changedRowIds = this.changedRowIds();
    return rows.filter(row => !row.get('isGuest')?.value || changedRowIds.has(row.get('id')?.value));
  }
}
