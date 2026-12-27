import {inject, Injectable} from '@angular/core';
import {Auth} from '@angular/fire/auth';

@Injectable({ providedIn: 'root' })
export class PlayerPhotoApiService {

  private auth = inject(Auth);

  /**
   * Deletes a photo the player no longer uses (call it after the new photo is saved).
   * Done by a Netlify function, because Cloudinary deletes need the API secret.
   * Best effort: a failure only leaves an unused file behind, so it's logged, not thrown.
   */
  async deleteUnusedPhoto(groupId: string, playerId: string, photoUrl: string): Promise<void> {
    try {
      const idToken = await this.auth.currentUser?.getIdToken();
      if (!idToken) return;
      const response = await fetch('/.netlify/functions/delete-player-photo', {
        method: 'POST',
        headers: {'Content-Type': 'application/json', Authorization: `Bearer ${idToken}`},
        body: JSON.stringify({groupId, playerId, photoUrl}),
      });
      if (!response.ok) console.warn('Could not delete the old player photo', response.status, await response.text());
    } catch (error) {
      console.warn('Could not delete the old player photo', error);
    }
  }
}
