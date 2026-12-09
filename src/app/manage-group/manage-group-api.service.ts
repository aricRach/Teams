import { inject, Injectable } from '@angular/core';
import {Firestore} from '@angular/fire/firestore';
import {arrayRemove, arrayUnion, doc, updateDoc} from 'firebase/firestore';

@Injectable({ providedIn: 'root' })
export class ManageGroupApiService {
  private firestore = inject(Firestore);

  updateName(groupId: string, name: string) {
    return updateDoc(doc(this.firestore, `groups/${groupId}`), { name });
  }

  addAdmin(groupId: string, email: string) {
    return updateDoc(doc(this.firestore, `groups/${groupId}`), { admins: arrayUnion(email) });
  }

  removeAdmin(groupId: string, email: string) {
    return updateDoc(doc(this.firestore, `groups/${groupId}`), { admins: arrayRemove(email) });
  }

  addMember(groupId: string, email: string) {
    return updateDoc(doc(this.firestore, `groups/${groupId}`), { members: arrayUnion(email) });
  }

  removeMember(groupId: string, email: string) {
    return updateDoc(doc(this.firestore, `groups/${groupId}`), { members: arrayRemove(email) });
  }
}
