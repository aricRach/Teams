import {inject, Injectable} from '@angular/core';
import {Firestore} from '@angular/fire/firestore';
import {collection, doc, getDoc, getDocs, query, where} from 'firebase/firestore';
import {MatchRecord} from '../models/match-event.model';
import {Player} from '../../players/models/player.model';

@Injectable({
  providedIn: 'root'
})
export class MatchDetailsApiService {
  private firestore = inject(Firestore);

  async getMatch(groupId: string, matchId: string): Promise<MatchRecord | null> {
    const snapshot = await getDoc(doc(this.firestore, `groups/${groupId}/matches/${matchId}`));
    return snapshot.exists() ? {...snapshot.data() as MatchRecord, id: snapshot.id} : null;
  }

  // Old matches can include players who were deactivated since, so their names and photos still show.
  async getInactivePlayers(groupId: string): Promise<Player[]> {
    const playersQuery = query(collection(this.firestore, `groups/${groupId}/players`), where('isActive', '==', false));
    const snapshot = await getDocs(playersQuery);
    return snapshot.docs.map(playerDoc => ({...playerDoc.data() as Player, id: playerDoc.id}));
  }
}
