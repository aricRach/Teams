import type { FantasyMeta, FantasyPick } from '../../src/app/fantasy/services/fantasy-api.service';
import type { MatchGoal, MatchRecord } from '../../src/app/match-event-manager/models/match-event.model';
import type { PlayerPerformance as TeamOfTheWeekPlayer } from '../../src/app/team-of-the-week/utils/totw-positions.util';
import type { Session } from './auth';
import { decodeDocument, encodeFields, encodeValue, type FirestoreDocument } from './firestore-value';

/** The fields of `groups/{groupId}` the tools use. */
export interface Group {
  id: string;
  name?: string;
  createdBy?: string;
  admins?: string[];
  members?: string[];
  teamAliases?: Record<string, string>;
}

/** A player as the tools see it: no email, rating or photo ever leaves this file. */
export interface PlayerSummary {
  id: string;
  name: string;
  isActive: boolean;
  isGuest: boolean;
  /** As saved: teamA–teamD, or anything else for the bench. Read it with the helpers in current-teams.ts. */
  team?: string;
}

/** The team to save for a player: teamA–teamD, or allPlayers for the bench. */
export interface PlayerTeam {
  playerId: string;
  team: string;
}

export type GroupMatch = MatchRecord & { id: string };

/** For admins only (get_player_ratings). */
export interface PlayerRating {
  name: string;
  rating: number | null;
  isActive: boolean;
  isGuest: boolean;
  team?: string;
}

export interface FantasyDay {
  dateKey: string;
  picks: FantasyPick[];
}

export interface TeamOfTheWeek {
  dateKey: string;
  players: TeamOfTheWeekPlayer[];
}

const PAGE_SIZE = 300;

/** A random document id, like the client SDK's addDoc makes (20 letters and digits). */
function newDocumentId(): string {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  return Array.from(crypto.getRandomValues(new Uint8Array(20)), byte => alphabet[byte % alphabet.length]).join('');
}

/** Firestore reads and writes over REST, made as the signed-in user, so the security rules apply to every one of them. */
export class FirestoreClient {
  private readonly documentsUrl: string;
  private readonly documentsRoot: string;

  constructor(projectId: string, private readonly session: Session) {
    this.documentsRoot = `projects/${projectId}/databases/(default)/documents`;
    this.documentsUrl = `https://firestore.googleapis.com/v1/${this.documentsRoot}`;
  }

  /** Adds a finished match, like the app's createFinishedMatch: its own createdAt, and the server's time as updatedAt. */
  async createMatch(groupId: string, match: Omit<MatchRecord, 'id'>): Promise<string> {
    const matchId = newDocumentId();
    await this.commitMatchWrite(groupId, matchId, { fields: match, exists: false });
    return matchId;
  }

  /** Starts a live match, like the app's createMatch: createdAt and updatedAt are the server's time. */
  async createLiveMatch(groupId: string, match: Omit<MatchRecord, 'id'>): Promise<string> {
    const matchId = newDocumentId();
    await this.commitMatchWrite(groupId, matchId, { fields: match, exists: false, serverTimeFields: ['createdAt', 'updatedAt'] });
    return matchId;
  }

  /** Changes only the given fields of a match (and updatedAt), like the app's updateMatch. `removeFields` are deleted. */
  async updateMatch(groupId: string, matchId: string, patch: Partial<MatchRecord>, removeFields: string[] = []): Promise<void> {
    await this.commitMatchWrite(groupId, matchId, { fields: patch, exists: true, fieldPaths: [...Object.keys(patch), ...removeFields] });
  }

  /** Adds a goal to a live match, like the app's addGoal: an atomic append, so goals from two devices both stay. */
  async addGoal(groupId: string, matchId: string, goal: MatchGoal): Promise<void> {
    await this.commitMatchWrite(groupId, matchId, {
      fields: {}, exists: true, fieldPaths: [],
      extraTransforms: [{ fieldPath: 'goals', appendMissingElements: { values: [encodeValue(goal)] } }],
    });
  }

  /**
   * Moves players between teams, all or none. Only `team` is written, never the whole player doc,
   * so a rating or photo changed meanwhile is kept.
   */
  async updatePlayerTeams(groupId: string, playerTeams: PlayerTeam[]): Promise<void> {
    await this.request(':commit', {
      method: 'POST',
      body: JSON.stringify({
        writes: playerTeams.map(({ playerId, team }) => ({
          update: { name: `${this.documentsRoot}/groups/${groupId}/players/${playerId}`, fields: encodeFields({ team }) },
          updateMask: { fieldPaths: ['team'] },
          currentDocument: { exists: true },
        })),
      }),
    });
  }

  private async commitMatchWrite(groupId: string, matchId: string, write: {
    fields: object;
    exists: boolean;
    /** Only these fields change; without it the whole document is written. */
    fieldPaths?: string[];
    serverTimeFields?: string[];
    extraTransforms?: object[];
  }): Promise<void> {
    const serverTimeFields = write.serverTimeFields ?? ['updatedAt'];
    await this.request(':commit', {
      method: 'POST',
      body: JSON.stringify({
        writes: [{
          update: { name: `${this.documentsRoot}/groups/${groupId}/matches/${matchId}`, fields: encodeFields(write.fields as Record<string, unknown>) },
          ...(write.fieldPaths ? { updateMask: { fieldPaths: write.fieldPaths.map(path => `\`${path}\``) } } : {}),
          updateTransforms: [
            ...serverTimeFields.map(fieldPath => ({ fieldPath, setToServerValue: 'REQUEST_TIME' })),
            ...(write.extraTransforms ?? []),
          ],
          currentDocument: { exists: write.exists },
        }],
      }),
    });
  }

  /** Groups the user created, administers or is a member of (the same query as the app's group picker). */
  async getMyGroups(): Promise<Group[]> {
    const email = await this.session.getEmail();
    const fieldIs = (field: string, op: 'EQUAL' | 'ARRAY_CONTAINS') =>
      ({ fieldFilter: { field: { fieldPath: field }, op, value: { stringValue: email } } });
    const results = await this.request<{ document?: FirestoreDocument }[]>(':runQuery', {
      method: 'POST',
      body: JSON.stringify({
        structuredQuery: {
          from: [{ collectionId: 'groups' }],
          where: {
            compositeFilter: {
              op: 'OR',
              filters: [fieldIs('createdBy', 'EQUAL'), fieldIs('admins', 'ARRAY_CONTAINS'), fieldIs('members', 'ARRAY_CONTAINS')],
            },
          },
        },
      }),
    });
    return results.filter(result => result.document).map(result => decodeDocument<Group>(result.document!));
  }

  async getGroup(groupId: string): Promise<Group | null> {
    try {
      return decodeDocument<Group>(await this.request<FirestoreDocument>(`/groups/${encodeURIComponent(groupId)}`));
    } catch (error) {
      if (error instanceof FirestoreError && error.status === 404) return null;
      throw error;
    }
  }

  /** Every player, active or not, so old matches still resolve names. Only the safe fields are kept. */
  async getPlayers(groupId: string): Promise<PlayerSummary[]> {
    const players = await this.listCollection<Record<string, unknown>>(`groups/${encodeURIComponent(groupId)}/players`);
    return players.map(player => ({
      id: String(player['id']),
      name: String(player['name'] ?? 'Unknown player'),
      isActive: player['isActive'] !== false,
      isGuest: player['isGuest'] === true,
      team: player['team'] as string | undefined,
    }));
  }

  /**
   * Each player's 1–10 rating. Only the admin-only get_player_ratings tool calls this:
   * the rules let any signed-in user read players, so the tool's admin check is what limits it.
   */
  async getPlayerRatings(groupId: string): Promise<PlayerRating[]> {
    const players = await this.listCollection<Record<string, unknown>>(`groups/${encodeURIComponent(groupId)}/players`);
    return players.map(player => ({
      name: String(player['name'] ?? 'Unknown player'),
      rating: typeof player['rating'] === 'number' ? player['rating'] : null,
      isActive: player['isActive'] !== false,
      isGuest: player['isGuest'] === true,
      team: player['team'] as string | undefined,
    }));
  }

  /** Every match of the group, in any status. */
  async getMatches(groupId: string): Promise<GroupMatch[]> {
    const matches = await this.listCollection<GroupMatch>(`groups/${encodeURIComponent(groupId)}/matches`);
    return matches.map(match => ({ ...match, goals: match.goals ?? [] }));
  }

  /** The fantasy settings doc (`fantasyDrafts/meta`), or null when fantasy was never set up. */
  async getFantasyMeta(groupId: string): Promise<FantasyMeta | null> {
    try {
      return decodeDocument<FantasyMeta>(await this.request<FirestoreDocument>(`/groups/${encodeURIComponent(groupId)}/fantasyDrafts/meta`));
    } catch (error) {
      if (error instanceof FirestoreError && error.status === 404) return null;
      throw error;
    }
  }

  /** Every fantasy day (doc id dd-mm-yyyy) with its managers' picks. The manager's uid is kept only to group days. */
  async getFantasyDays(groupId: string): Promise<FantasyDay[]> {
    const draftsPath = `groups/${encodeURIComponent(groupId)}/fantasyDrafts`;
    const dayDocs = (await this.listCollection<object>(draftsPath)).filter(dayDoc => dayDoc.id !== 'meta');
    return Promise.all(dayDocs.map(async dayDoc => {
      const picks = await this.listCollection<Partial<FantasyPick>>(`${draftsPath}/${encodeURIComponent(dayDoc.id)}/userPicks`);
      return {
        dateKey: dayDoc.id,
        picks: picks.map(pick => ({
          userId: pick.id,
          userName: pick.userName || 'Unknown',
          playerIds: pick.playerIds ?? [],
          captain: pick.captain ?? '',
        })),
      };
    }));
  }

  /** Saved teams of the week (doc id dd-mm-yyyy). Players are by name, as the app saves them. */
  async getTeamsOfTheWeek(groupId: string): Promise<TeamOfTheWeek[]> {
    const teams = await this.listCollection<{ explanation?: TeamOfTheWeekPlayer[] }>(`groups/${encodeURIComponent(groupId)}/teamOfTheWeek`);
    return teams
      .filter(team => team.explanation?.length)
      .map(team => ({ dateKey: team.id, players: team.explanation! }));
  }

  private async listCollection<T>(path: string): Promise<(T & { id: string })[]> {
    const documents: (T & { id: string })[] = [];
    let pageToken = '';
    do {
      const query = new URLSearchParams({ pageSize: String(PAGE_SIZE) });
      if (pageToken) query.set('pageToken', pageToken);
      const page = await this.request<{ documents?: FirestoreDocument[]; nextPageToken?: string }>(`/${path}?${query}`);
      for (const document of page.documents ?? []) documents.push(decodeDocument<T>(document));
      pageToken = page.nextPageToken ?? '';
    } while (pageToken);
    return documents;
  }

  private async request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const response = await fetch(this.documentsUrl + path, {
      ...init,
      headers: { Authorization: `Bearer ${await this.session.getIdToken()}`, 'Content-Type': 'application/json' },
    });
    if (!response.ok) throw new FirestoreError(response.status, await response.text());
    return await response.json() as T;
  }
}

export class FirestoreError extends Error {
  constructor(readonly status: number, body: string) {
    super(status === 403 ? 'Firestore refused this (security rules). Changing a group\'s data needs you to be its owner or in its admins list.' : `Firestore error ${status}: ${body}`);
  }
}
