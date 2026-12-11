import { inject, Injectable } from '@angular/core';
import {Firestore} from '@angular/fire/firestore';
import {addDoc, arrayUnion, collection, doc, getDocs, orderBy, query, serverTimestamp, updateDoc, where, writeBatch} from 'firebase/firestore';
import {collectionData, docData} from 'rxfire/firestore';
import { Observable } from 'rxjs';
import { MatchGoal, MatchRecord } from '../models/match-event.model';
import { deleteInBatches } from '../../shared/firestore/delete-in-batches';

@Injectable({
  providedIn: 'root'
})
export class MatchEventsApiService {
  private firestore = inject(Firestore);

  async abandonAllLiveMatches(groupId: string): Promise<void> {
    const matchesRef = collection(this.firestore, `groups/${groupId}/matches`);
    const q = query(matchesRef, where('status', '==', 'live'));
    const snap = await getDocs(q);
    if (snap.empty) {
      return;
    }
    const batch = writeBatch(this.firestore);
    const endedAt = new Date();
    snap.docs.forEach((d) => {
      batch.update(d.ref, {
        status: 'abandoned',
        endedAt,
        updatedAt: serverTimestamp()
      });
    });
    await batch.commit();
  }

  /** Deletes every match that is not live. Live matches are kept so a game in progress can still save its result. */
  async deleteAllFinishedMatches(groupId: string): Promise<void> {
    const matchesSnap = await getDocs(collection(this.firestore, `groups/${groupId}/matches`));
    const finishedMatchRefs = matchesSnap.docs
      .filter(matchDoc => matchDoc.data()['status'] !== 'live')
      .map(matchDoc => matchDoc.ref);
    await deleteInBatches(this.firestore, finishedMatchRefs);
  }

  async createMatch(groupId: string, match: Omit<MatchRecord, 'id'>): Promise<string> {
    const matchesRef = collection(this.firestore, `groups/${groupId}/matches`);
    const matchDoc = {
      ...match,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    };
    const docRef = await addDoc(matchesRef, matchDoc);
    return docRef.id;
  }

  // A finished game added afterwards: the match keeps its own createdAt (the day it was played).
  async createFinishedMatch(groupId: string, match: Omit<MatchRecord, 'id'>): Promise<string> {
    const docRef = await addDoc(collection(this.firestore, `groups/${groupId}/matches`), { ...match, updatedAt: serverTimestamp() });
    return docRef.id;
  }

  async updateMatch(groupId: string, matchId: string, patch: Partial<MatchRecord>): Promise<void> {
    const ref = doc(this.firestore, `groups/${groupId}/matches/${matchId}`);
    await updateDoc(ref, {
      ...patch,
      updatedAt: serverTimestamp()
    });
  }

  async updateMatches(groupId: string, matchIds: string[], patch: Partial<MatchRecord>): Promise<void> {
    const batch = writeBatch(this.firestore);
    for (const matchId of matchIds) {
      const ref = doc(this.firestore, `groups/${groupId}/matches/${matchId}`);
      batch.update(ref, {...patch, updatedAt: serverTimestamp()});
    }
    await batch.commit();
  }

  /** Adds a goal to a live match. arrayUnion is atomic, so two devices can record goals at the same time. */
  async addGoal(groupId: string, matchId: string, goal: MatchGoal): Promise<void> {
    const ref = doc(this.firestore, `groups/${groupId}/matches/${matchId}`);
    await updateDoc(ref, {
      goals: arrayUnion(goal),
      updatedAt: serverTimestamp()
    });
  }

  getMatches(groupId: string): Observable<MatchRecord[]> {
    const matchesRef = collection(this.firestore, `groups/${groupId}/matches`);
    const q = query(matchesRef, orderBy('createdAt', 'desc'));
    return collectionData(q, { idField: 'id' }) as unknown as Observable<MatchRecord[]>;
  }

  /** One match, updated live (e.g. its goals while the game is running). */
  getMatch(groupId: string, matchId: string): Observable<MatchRecord | undefined> {
    const ref = doc(this.firestore, `groups/${groupId}/matches/${matchId}`);
    return docData(ref, { idField: 'id' }) as unknown as Observable<MatchRecord | undefined>;
  }
}
