import {AbstractControl, ValidationErrors} from '@angular/forms';

/** Rejects a value that is only spaces: Validators.required lets it through, and the name is saved trimmed. */
export function notBlankValidator(control: AbstractControl): ValidationErrors | null {
  const value = control.value;
  return typeof value === 'string' && value.length > 0 && !value.trim() ? {blank: true} : null;
}
