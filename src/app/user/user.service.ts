import {Injectable, signal, inject} from '@angular/core';
import {Auth} from '@angular/fire/auth';
import {GoogleAuthProvider, signInWithPopup} from 'firebase/auth';
import {Router} from '@angular/router';
import {SpinnerService} from '../spinner.service';
import {PopupsService} from 'ui';

@Injectable({
  providedIn: 'root'
})
export class UserService {
  private auth = inject(Auth);
  private spinnerService = inject(SpinnerService);
  popoutService = inject(PopupsService);
  provider = new GoogleAuthProvider();
  user = signal<any>(null);
  router = inject(Router);

  googleLogin() {
    const redirectTo = localStorage.getItem('redirectTo') || '/select-group';
    if(this.auth.currentUser) {
      this.user.set(this.auth.currentUser);
      this.router.navigateByUrl(redirectTo).then(() => {
        localStorage.removeItem('redirectTo');
        // @ts-ignore
        this.popoutService.addSuccessPopOut(`welcome ${this.auth.currentUser.displayName}`)
      });
    } else {
      this.spinnerService.setIsLoading(true);
      signInWithPopup(this.auth, this.provider)
        .then((result) => {
          this.user.set(result.user);
          this.router.navigateByUrl(redirectTo).then(() => {
            localStorage.removeItem('redirectTo');
            this.spinnerService.setIsLoading(false)
          });
        })
        .catch((error) => {
          this.spinnerService.setIsLoading(false);
          console.error("Error during Google sign-in:", error.message);
        });
    }
    }
}
