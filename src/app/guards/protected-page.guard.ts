import {CanActivateFn, Router} from '@angular/router';
import {inject} from '@angular/core';
import {MatDialog} from '@angular/material/dialog';
import {map} from 'rxjs';
import {ProtectedPageCodeComponent} from '../admin/protected-page-code/protected-page-code.component';
import {PlayersService} from '../players/players.service';

/** Asks for the admin code every time a protected page opens. A wrong code shows an error popup (see ProtectedPageCodeService). */
export const protectedPageGuard: CanActivateFn = () => {
  const dialog = inject(MatDialog);
  const router = inject(Router);
  const playersService = inject(PlayersService);
  // Guards in one canActivate list run together, so without this the dialog would still open
  // for a non-admin while groupAdminGuard redirects them.
  if (!playersService.isAdmin() || !playersService.selectedGroup()) {
    return false;
  }
  return dialog.open<ProtectedPageCodeComponent, void, boolean>(ProtectedPageCodeComponent, {
    width: '340px',
    maxWidth: 'calc(100vw - 32px)',
  }).afterClosed().pipe(
    // Opened straight from the address bar there is no page to stay on, so go home instead.
    map(isCodeAccepted => isCodeAccepted === true || (router.navigated ? false : router.parseUrl('/')))
  );
};
