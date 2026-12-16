import {findChangedPlayers, haveSameTableDetails} from './changed-players.util';
import {Player, TeamsOptions} from '../../../players/models/player.model';

const savedPlayer = (id: string, name: string, rating: number, email = ''): Player =>
  ({id, name, rating, email, isGuest: false, isActive: true, statistics: {}, team: TeamsOptions.AllPlayers});

describe('findChangedPlayers', () => {
  const saved = new Map([
    ['1', savedPlayer('1', 'Dan', 7, 'dan@a.com')],
    ['2', savedPlayer('2', 'ron', 5)],
  ]);

  it('returns nothing when no row changed, even if a saved name has capitals', () => {
    expect(findChangedPlayers([
      {id: '1', name: 'Dan', rating: 7, email: 'dan@a.com'},
      {id: '2', name: 'ron', rating: '5', email: ''},
    ], saved)).toEqual([]);
  });

  it('returns changed rows normalized', () => {
    expect(findChangedPlayers([
      {id: '1', name: ' Danny ', rating: 7, email: 'dan@a.com'},
      {id: '2', name: 'ron', rating: '6', email: ' ron@a.com '},
    ], saved)).toEqual([
      {id: '1', name: 'danny', rating: 7, email: 'dan@a.com'},
      {id: '2', name: 'ron', rating: 6, email: 'ron@a.com'},
    ]);
  });

  it('skips rows with no saved player', () => {
    expect(findChangedPlayers([{id: '9', name: 'x', rating: 1}], saved)).toEqual([]);
  });
});

describe('haveSameTableDetails', () => {
  const dan = savedPlayer('1', 'dan', 7, 'dan@a.com');

  it('ignores changes outside the table, like the team or photo', () => {
    expect(haveSameTableDetails([dan], [{...dan, team: TeamsOptions.TeamA, photoUrl: 'x'}])).toBeTrue();
  });

  it('notices a changed rating, guest flag or a different list', () => {
    expect(haveSameTableDetails([dan], [{...dan, rating: 8}])).toBeFalse();
    expect(haveSameTableDetails([dan], [{...dan, isGuest: true}])).toBeFalse();
    expect(haveSameTableDetails([dan], [])).toBeFalse();
  });
});
