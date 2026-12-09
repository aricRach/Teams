import {inject, Injectable} from '@angular/core';
import {Firestore} from '@angular/fire/firestore';
import {addDoc, collection, doc, getDocs, orderBy, query, runTransaction, serverTimestamp, writeBatch} from 'firebase/firestore';
import {collectionData, docData} from 'rxfire/firestore';
import {map, Observable} from 'rxjs';
import {ChatMessage} from 'ui';
import {TeamDraftSession} from '../models/team-draft-session.model';

/** Firestore calls for team draft sessions, used by the Create draft page and the live draft page. */
@Injectable({providedIn: 'root'})
export class TeamDraftApiService {
  private firestore = inject(Firestore);

  private sessionsPath(groupId: string): string {
    return `groups/${groupId}/teamDraftSessions`;
  }

  async createSession(groupId: string, session: Omit<TeamDraftSession, 'id'>): Promise<string> {
    const docRef = await addDoc(collection(this.firestore, this.sessionsPath(groupId)), session);
    return docRef.id;
  }

  /** The group's draft, whichever admin started it: a running one first, or null. */
  async getGroupSession(groupId: string): Promise<TeamDraftSession | null> {
    const snapshot = await getDocs(collection(this.firestore, this.sessionsPath(groupId)));
    const sessions = snapshot.docs.map(sessionDoc => ({id: sessionDoc.id, ...sessionDoc.data()}) as TeamDraftSession);
    return sessions.find(session => session.status === 'active') ?? sessions[0] ?? null;
  }

  /** Emits the session on every change, and null once it's deleted. */
  watchSession(groupId: string, sessionId: string): Observable<TeamDraftSession | null> {
    const sessionRef = doc(this.firestore, `${this.sessionsPath(groupId)}/${sessionId}`);
    return docData(sessionRef, {idField: 'id'}).pipe(map(session => (session as TeamDraftSession | undefined) ?? null));
  }

  watchMessages(groupId: string, sessionId: string): Observable<ChatMessage[]> {
    const messagesRef = collection(this.firestore, `${this.sessionsPath(groupId)}/${sessionId}/messages`);
    return collectionData(query(messagesRef, orderBy('createdAt')), {idField: 'id'}) as Observable<ChatMessage[]>;
  }

  /** Reads the session and writes `buildUpdate`'s changes in one transaction, so two quick picks can't both land. */
  async updateSessionInTransaction(
    groupId: string, sessionId: string, buildUpdate: (session: TeamDraftSession) => Partial<TeamDraftSession>): Promise<void> {
    const sessionRef = doc(this.firestore, `${this.sessionsPath(groupId)}/${sessionId}`);
    await runTransaction(this.firestore, async transaction => {
      const snapshot = await transaction.get(sessionRef);
      if (!snapshot.exists()) throw new Error('Session not found');
      const session = {id: snapshot.id, ...snapshot.data()} as TeamDraftSession;
      transaction.update(sessionRef, buildUpdate(session));
    });
  }

  async sendMessage(groupId: string, sessionId: string, text: string, senderId: string, senderName: string): Promise<void> {
    const messagesRef = collection(this.firestore, `${this.sessionsPath(groupId)}/${sessionId}/messages`);
    await addDoc(messagesRef, {text, senderId, senderName, createdAt: serverTimestamp()});
  }

  /** Deletes the session and its chat. */
  async deleteSession(groupId: string, sessionId: string): Promise<void> {
    const sessionRef = doc(this.firestore, `${this.sessionsPath(groupId)}/${sessionId}`);
    const messages = await getDocs(collection(this.firestore, `${this.sessionsPath(groupId)}/${sessionId}/messages`));
    const batch = writeBatch(this.firestore);
    messages.docs.forEach(message => batch.delete(message.ref));
    batch.delete(sessionRef);
    await batch.commit();
  }
}
