import { MatchEventRecord } from '../../models/match-event.model';

// The goals a team scored. An own goal's teamKey is the team it counts for, so it's counted the same way.
export function goalsFor(teamKey: string, goalEvents: MatchEventRecord[]): number {
  return goalEvents.filter(event => event.teamKey === teamKey).length;
}

// Whether the goals agree with the chosen result: every goal for one of the two teams,
// the winner ahead in a decided game, level in a draw.
export function goalsMatchResult(
  [winner, loser]: string[],
  goalEvents: MatchEventRecord[],
  gameStatus: 'decided' | 'draw'
): boolean {
  if (goalEvents.some(event => event.teamKey !== winner && event.teamKey !== loser)) return false;
  const winnerGoals = goalsFor(winner, goalEvents);
  const loserGoals = goalsFor(loser, goalEvents);
  return gameStatus === 'draw' ? winnerGoals === loserGoals : winnerGoals > loserGoals;
}

// The score as the goals stand, e.g. "Reds 2 – 1 Blues", first team first.
export function scoreText([firstTeam, secondTeam]: string[], goalEvents: MatchEventRecord[], teamLabelOf: (teamKey: string) => string): string {
  return `${teamLabelOf(firstTeam)} ${goalsFor(firstTeam, goalEvents)} – ${goalsFor(secondTeam, goalEvents)} ${teamLabelOf(secondTeam)}`;
}
