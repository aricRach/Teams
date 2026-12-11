import { gameDetailsFromScore } from './game-result.util';
import { GameStatus } from '../../match-event-manager/services/match-events-manager.service';

describe('gameDetailsFromScore', () => {
  const teams = {team1: 'A', team2: 'B'};

  it('makes the team ahead the winner', () => {
    expect(gameDetailsFromScore(teams, {A: 1, B: 3})).toEqual(
      {gameStatus: GameStatus.Decided, winner: 'B', loser: 'A', wonTeamScore: 3, loseTeamScore: 1});
    expect(gameDetailsFromScore(teams, {A: 2, B: 0})).toEqual(
      {gameStatus: GameStatus.Decided, winner: 'A', loser: 'B', wonTeamScore: 2, loseTeamScore: 0});
  });

  it('is a draw when level, 0-0 included', () => {
    expect(gameDetailsFromScore(teams, {})).toEqual(
      {gameStatus: GameStatus.Draw, winner: 'A', loser: 'B', wonTeamScore: 0, loseTeamScore: 0});
  });
});
