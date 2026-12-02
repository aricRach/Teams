import {skeleton} from '../../players/consts/teams-skeleton';
import {Player, TeamsOptions} from '../../players/models/player.model';
import {DraftPlayer, groupTeamKeyForDraftTeam} from '../models/team-draft-session.model';

type GroupTeams = Record<string, { players: Player[] }>;

const BENCH_KEY = 'allPlayers';

/**
 * The group's teams after a draft: draft team 0 becomes Team A, 1 becomes Team B, and so on.
 * Everyone who wasn't drafted goes to the bench, including players on teams the draft didn't use.
 */
export function draftToGroupTeams(currentTeams: GroupTeams, draftTeams: Record<string, DraftPlayer[]>): GroupTeams {
  const newTeams: GroupTeams = structuredClone(skeleton);

  const playerById = new Map<string, Player>();
  for (const team of Object.values(currentTeams)) {
    for (const player of team?.players ?? []) playerById.set(player.id, player);
  }

  for (const [draftKey, draftedPlayers] of Object.entries(draftTeams)) {
    const index = Number(draftKey.replace('team', ''));
    const teamKey = groupTeamKeyForDraftTeam(index) as TeamsOptions;
    if (!newTeams[teamKey]) continue;
    for (const drafted of draftedPlayers) {
      const player = playerById.get(drafted.id);
      if (!player) continue;
      newTeams[teamKey].players.push({...player, team: teamKey});
      playerById.delete(drafted.id);
    }
  }

  newTeams[BENCH_KEY].players = [...playerById.values()].map(player => ({...player, team: TeamsOptions.AllPlayers}));
  return newTeams;
}
