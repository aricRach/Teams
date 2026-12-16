import {findPlayerDetailsClash} from './player-details-clash.util';

describe('findPlayerDetailsClash', () => {
  const allPlayers = [
    {id: '1', name: 'dan', email: 'dan@a.com'},
    {id: '2', name: 'Ron'},
    {id: '3', name: 'avi', email: 'Avi@a.com', isActive: false},
  ];
  const edit = (id: string, name: string, email = '') => ({id, name, rating: 5, email});

  it('finds a rename onto another player, case ignored', () => {
    expect(findPlayerDetailsClash(allPlayers, [edit('1', 'ron', 'dan@a.com')])).toContain('"ron"');
    expect(findPlayerDetailsClash(allPlayers, [edit('2', 'avi')])).toContain('"avi"');
  });

  it('says when the player who already has the name is inactive, whichever comes first', () => {
    expect(findPlayerDetailsClash(allPlayers, [edit('2', 'avi')]))
      .toBe('An inactive player (see Reactivate Players) is already named "avi", so nothing was saved.');
    expect(findPlayerDetailsClash([...allPlayers].reverse(), [edit('2', 'avi')]))
      .toBe('An inactive player (see Reactivate Players) is already named "avi", so nothing was saved.');
    expect(findPlayerDetailsClash(allPlayers, [edit('3', 'dan', 'avi@a.com')]))
      .toBe('Another player is already named "dan", so nothing was saved.');
  });

  it('finds an email another player already has, case ignored', () => {
    expect(findPlayerDetailsClash(allPlayers, [edit('2', 'ron', 'avi@a.com')])).toContain('"avi@a.com"');
  });

  it('allows two players to swap names and emails', () => {
    expect(findPlayerDetailsClash(allPlayers, [edit('1', 'avi', 'avi@a.com'), edit('3', 'dan', 'dan@a.com')])).toBeNull();
  });

  it('ignores an old clash between unchanged players', () => {
    expect(findPlayerDetailsClash([...allPlayers, {id: '4', name: 'dan', email: 'dan@a.com'}], [edit('2', 'moshe')])).toBeNull();
  });
});
