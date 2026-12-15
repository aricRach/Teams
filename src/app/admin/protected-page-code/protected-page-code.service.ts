import {inject, Injectable} from '@angular/core';
import {FormControl, FormGroup, Validators} from '@angular/forms';
import {MatDialogRef} from '@angular/material/dialog';
import {PopupsService} from 'ui';
import {ADMIN_CODE} from '../admin-code';

/** The code dialog opened by protectedPageGuard. Closes with true when the code is right. */
@Injectable()
export class ProtectedPageCodeService {
  private dialogRef = inject(MatDialogRef<unknown, boolean>);
  private popupsService = inject(PopupsService);

  codeForm = new FormGroup({
    code: new FormControl('', {nonNullable: true, validators: Validators.required}),
  });

  submitCode() {
    if (this.codeForm.invalid) return;
    const isCodeAccepted = this.codeForm.getRawValue().code === ADMIN_CODE;
    if (!isCodeAccepted) {
      this.popupsService.addErrorPopOut('Wrong code, so the page was not opened.');
    }
    this.dialogRef.close(isCodeAccepted);
  }

  cancel() {
    this.dialogRef.close(false);
  }
}
