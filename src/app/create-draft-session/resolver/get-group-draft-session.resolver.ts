import {ResolveFn} from '@angular/router';
import {inject} from '@angular/core';
import {PlayersService} from '../../players/players.service';
import {TeamDraftApiService} from '../../team-draft/services/team-draft-api.service';
import {TeamDraftSession} from '../../team-draft/models/team-draft-session.model';

/** The group's draft, whichever admin started it, so the page shows it instead of a new setup. */
export const getGroupDraftSessionResolver: ResolveFn<TeamDraftSession | null> = () => {
  const groupId = inject(PlayersService).selectedGroup().id;
  return inject(TeamDraftApiService).getGroupSession(groupId).catch(() => null);
};
