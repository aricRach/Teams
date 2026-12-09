import {inject, Injectable} from '@angular/core';
import {Firestore} from '@angular/fire/firestore';
import {collection, doc, getDoc, getDocs, orderBy, query, where} from 'firebase/firestore';
import {MatchEventRecord, MatchRecord} from '../models/match-event.model';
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

  // Every event, including goals added by hand that have no timer value; deleted ones are filtered later.
  async getEvents(groupId: string, matchId: string): Promise<MatchEventRecord[]> {
    const snapshot = await getDocs(collection(this.firestore, `groups/${groupId}/matches/${matchId}/events`));
    return snapshot.docs.map(eventDoc => ({...eventDoc.data() as MatchEventRecord, id: eventDoc.id}));
  }

  // Every finished match of the group, oldest first: for the previous / next arrows and the day's table.
  // Filtered here rather than with where(), so no extra Firestore index is needed.
  async getFinishedMatches(groupId: string): Promise<MatchRecord[]> {
    const snapshot = await getDocs(query(collection(this.firestore, `groups/${groupId}/matches`), orderBy('createdAt', 'asc')));
    return snapshot.docs
      .filter(matchDoc => matchDoc.data()['status'] === 'completed' && matchDoc.data()['createdAt']?.seconds)
      .map(matchDoc => ({...matchDoc.data() as MatchRecord, id: matchDoc.id}));
  }

  // Old matches can include players who were deactivated since, so their names and photos still show.
  async getInactivePlayers(groupId: string): Promise<Player[]> {
    const playersQuery = query(collection(this.firestore, `groups/${groupId}/players`), where('isActive', '==', false));
    const snapshot = await getDocs(playersQuery);
    return snapshot.docs.map(playerDoc => ({...playerDoc.data() as Player, id: playerDoc.id}));
  }
}
