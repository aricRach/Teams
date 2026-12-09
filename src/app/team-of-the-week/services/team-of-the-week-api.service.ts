import {inject, Injectable} from '@angular/core';
import {HttpClient} from '@angular/common/http';
import {environment} from '../../../environments/environment';
import {Firestore} from '@angular/fire/firestore';
import {doc, getDoc, setDoc} from 'firebase/firestore';
import {firstValueFrom} from 'rxjs';
import {PlayersService} from '../../players/players.service';

export const TOTW_MAX_TOTAL_GENERATES = 5;
export const TOTW_MAX_DAILY_GENERATES = 3;

@Injectable({
  providedIn: 'root'
})
export class TeamOfTheWeekApiService {

  private firestore = inject(Firestore);
  playersService = inject(PlayersService);
  httpClient = inject(HttpClient);
  baseUrl = `${environment.gatewayServiceBaseUrl}/team-of-the-week`;
  async generateAiTotw(
    date: string,
    players: any[],
    teamSize: number,
    createNew?: boolean
  ): Promise<any> {
    const ref = doc(
      this.firestore,
      `groups/${this.playersService.selectedGroup().id}/teamOfTheWeek/${date}`
    );
    try {
      const snapshot = await getDoc(ref);
      const snapshotData = snapshot.data() ?? {};

      const totalTries: number = snapshotData['totalTries'] ?? 0;
      const lastGeneratedDay: string | null = snapshotData['lastGeneratedDay'] ?? null;
      const today = new Date().toISOString().slice(0, 10);
      const dailyTries: number = lastGeneratedDay === today ? (snapshotData['dailyTries'] ?? 0) : 0;

      if (!createNew && snapshot.exists() && snapshotData && !snapshotData['shouldUpdate']) {
        return snapshotData;
      }

      // Only admins generate (they're the only ones allowed to save it). Others see the saved
      // team even if it's marked for update, or null = "not generated yet".
      if (!this.playersService.isAdmin()) {
        return snapshotData['explanation'] ? snapshotData : null;
      }

      // Nobody played that date (e.g. its matches were deleted): keep any saved team, never ask the AI.
      if (!players.length) {
        if (createNew) throw new Error('NO_PLAYERS');
        return snapshotData['explanation'] ? snapshotData : null;
      }

      if (totalTries >= TOTW_MAX_TOTAL_GENERATES) {
        throw new Error('LIMIT_TOTAL');
      }
      if (createNew && dailyTries >= TOTW_MAX_DAILY_GENERATES) {
        throw new Error('LIMIT_DAILY');
      }

      const totwData: any = await firstValueFrom(this.httpClient.post(this.baseUrl, {players, teamSize}));
      const result = {...totwData, shouldUpdate: false, totalTries: totalTries + 1, dailyTries: dailyTries + 1, lastGeneratedDay: today};

      // Fire and forget
      setDoc(ref, result).catch(() => console.error('cant save'));

      return result;
    } catch (err) {
      console.error('Error generating team of the week:', err);
      throw err;
    }
  }

  async markTotwDateNotUpdated(date: string) {
    const ref = doc(
      this.firestore,
      `groups/${this.playersService.selectedGroup().id}/teamOfTheWeek/${date}`
    );
    await setDoc(ref, { shouldUpdate: true }, { merge: true });
  }
}
