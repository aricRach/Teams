import {AbstractControl} from '@angular/forms';
import {PLAYER_NAME_MAX_LENGTH} from '../../../players/models/player.model';

/** The message under a players-table cell, or '' while the cell is valid or untouched. */
export function playerFieldError(control: AbstractControl | null): string {
  if (!control || control.valid || !control.touched) return '';
  if (control.hasError('required') || control.hasError('blank')) return 'Required';
  if (control.hasError('maxlength')) return `Max ${PLAYER_NAME_MAX_LENGTH} characters`;
  if (control.hasError('min') || control.hasError('max')) return 'Must be between 1 and 10';
  if (control.hasError('email')) return 'Not a valid email';
  return 'Invalid';
}
