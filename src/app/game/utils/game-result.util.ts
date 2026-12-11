import { GameDetails, GameStatus } from '../../match-event-manager/services/match-events-manager.service';

/** The result of a game from its score. In a draw the two teams are saved as winner and loser, first team first. */
export function gameDetailsFromScore(teams: {team1: string; team2: string}, score: Record<string, number>): GameDetails {
  const team1Score = score[teams.team1] ?? 0;
  const team2Score = score[teams.team2] ?? 0;
  if (team2Score > team1Score) {
    return {gameStatus: GameStatus.Decided, winner: teams.team2, loser: teams.team1, wonTeamScore: team2Score, loseTeamScore: team1Score};
  }
  return {
    gameStatus: team1Score > team2Score ? GameStatus.Decided : GameStatus.Draw,
    winner: teams.team1,
    loser: teams.team2,
    wonTeamScore: team1Score,
    loseTeamScore: team2Score,
  };
}
