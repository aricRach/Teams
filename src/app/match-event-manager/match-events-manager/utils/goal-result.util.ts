import { MatchGoal } from '../../models/match-event.model';

// The goals a team scored. An own goal's teamKey is the team it counts for, so it's counted the same way.
export function goalsFor(teamKey: string, goals: MatchGoal[]): number {
  return goals.filter(goal => goal.teamKey === teamKey).length;
}

// Whether the goals agree with the chosen result: every goal for one of the two teams,
// the winner ahead in a decided game, level in a draw.
export function goalsMatchResult(
  [winner, loser]: string[],
  goals: MatchGoal[],
  gameStatus: 'decided' | 'draw'
): boolean {
  if (goals.some(goal => goal.teamKey !== winner && goal.teamKey !== loser)) return false;
  const winnerGoals = goalsFor(winner, goals);
  const loserGoals = goalsFor(loser, goals);
  return gameStatus === 'draw' ? winnerGoals === loserGoals : winnerGoals > loserGoals;
}

// The score as the goals stand, e.g. "Reds 2 – 1 Blues", first team first.
export function scoreText([firstTeam, secondTeam]: string[], goals: MatchGoal[], teamLabelOf: (teamKey: string) => string): string {
  return `${teamLabelOf(firstTeam)} ${goalsFor(firstTeam, goals)} – ${goalsFor(secondTeam, goals)} ${teamLabelOf(secondTeam)}`;
}
