import { inject, Injectable } from '@angular/core';
import {Firestore} from '@angular/fire/firestore';
import {collection, getDocs, query, serverTimestamp, where, writeBatch, doc} from 'firebase/firestore';
import { MatchRecord } from '../match-event-manager/models/match-event.model';

@Injectable({
  providedIn: 'root'
})
export class LiveMatchResumeApiService {
  private firestore = inject(Firestore);

  async getLiveMatches(groupId: string): Promise<MatchRecord[]> {
    const matchesRef = collection(this.firestore, `groups/${groupId}/matches`);
    const snapshot = await getDocs(query(matchesRef, where('status', '==', 'live')));
    return snapshot.docs.map(matchDoc => ({ ...matchDoc.data(), id: matchDoc.id }) as MatchRecord);
  }

  /** Marks the matches abandoned and keeps their goals. */
  async markAbandoned(groupId: string, matchIds: string[]): Promise<void> {
    if (!matchIds.length) return;
    const batch = writeBatch(this.firestore);
    for (const matchId of matchIds) {
      batch.update(doc(this.firestore, `groups/${groupId}/matches/${matchId}`), {
        status: 'abandoned',
        endedAt: new Date(),
        updatedAt: serverTimestamp()
      });
    }
    await batch.commit();
  }
}
