import {inject, Injectable} from '@angular/core';
import {Firestore} from '@angular/fire/firestore';
import {arrayRemove, arrayUnion, collection, doc, getDocs, writeBatch} from 'firebase/firestore';
import {EditedPlayerDetails} from '../edit-all-players/utils/changed-players.util';
import {MemberEmailsDiff} from '../edit-all-players/utils/member-emails-diff.util';
import {SavedPlayerDetails} from '../edit-all-players/utils/player-details-clash.util';

@Injectable({
  providedIn: 'root'
})
export class EditAllPlayersApiService {

  private firestore = inject(Firestore);

  /** Every player in the group, inactive ones included. The id is the doc id, as the app's players use it. */
  async getAllPlayerDetails(groupId: string): Promise<SavedPlayerDetails[]> {
    const playersSnapshot = await getDocs(collection(this.firestore, `groups/${groupId}/players`));
    return playersSnapshot.docs.map(playerDoc => ({
      id: playerDoc.id,
      name: playerDoc.data()['name'] ?? '',
      email: playerDoc.data()['email'] ?? '',
      // Like the app's own players query (isActive == true): a doc without the field counts as inactive.
      isActive: playerDoc.data()['isActive'] === true,
    }));
  }

  /** Saves the changed players and the group's member emails in one batch: all of it is saved, or none. */
  saveEditedPlayers(groupId: string, changedPlayers: EditedPlayerDetails[], memberEmailsDiff: MemberEmailsDiff): Promise<void> {
    const batch = writeBatch(this.firestore);
    for (const changedPlayer of changedPlayers) {
      batch.update(doc(this.firestore, `groups/${groupId}/players/${changedPlayer.id}`),
        {name: changedPlayer.name, rating: changedPlayer.rating, email: changedPlayer.email});
    }

    // Two updates of the same doc: Firestore allows one array change per field in a single update.
    const groupDocRef = doc(this.firestore, `groups/${groupId}`);
    if (memberEmailsDiff.emailsToRemove.length) {
      batch.update(groupDocRef, {members: arrayRemove(...memberEmailsDiff.emailsToRemove)});
    }
    if (memberEmailsDiff.emailsToAdd.length) {
      batch.update(groupDocRef, {members: arrayUnion(...memberEmailsDiff.emailsToAdd)});
    }
    return batch.commit();
  }
}
