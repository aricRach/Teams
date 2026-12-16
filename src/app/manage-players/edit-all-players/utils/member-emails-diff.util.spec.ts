import {buildMemberEmailsDiff, emailsInUseAfterSave} from './member-emails-diff.util';
import {Player, TeamsOptions} from '../../../players/models/player.model';

const savedPlayer = (id: string, email = ''): Player =>
  ({id, name: id, rating: 5, email, isGuest: false, isActive: true, statistics: {}, team: TeamsOptions.AllPlayers});
const edit = (id: string, email: string) => ({id, name: id, rating: 5, email});

describe('emailsInUseAfterSave', () => {
  it('collects every player email after the save plus owner and admins, lowercased', () => {
    const allPlayers = [{id: '1', name: '1', email: 'Dan@a.com'}, {id: '2', name: '2', email: 'ron@a.com'}, {id: '3', name: '3'}];
    expect([...emailsInUseAfterSave(allPlayers, [edit('2', '')], ['Owner@a.com'])].sort())
      .toEqual(['dan@a.com', 'owner@a.com']);
  });
});

describe('buildMemberEmailsDiff', () => {
  const saved = new Map([
    ['1', savedPlayer('1', 'Dan@a.com')],
    ['2', savedPlayer('2', 'ron@a.com')],
    ['3', savedPlayer('3')],
  ]);

  it('adds a new email and removes the old one as saved and lowercased', () => {
    expect(buildMemberEmailsDiff([edit('1', 'danny@a.com')], saved, new Set(['danny@a.com']))).toEqual({
      emailsToRemove: ['Dan@a.com', 'dan@a.com'],
      emailsToAdd: ['danny@a.com'],
    });
  });

  it('removes a cleared email and adds a first email', () => {
    expect(buildMemberEmailsDiff([edit('2', ''), edit('3', 'avi@a.com')], saved, new Set(['avi@a.com'])))
      .toEqual({emailsToRemove: ['ron@a.com'], emailsToAdd: ['avi@a.com']});
  });

  it('keeps an email still in use (moved to another player, an inactive player, an admin), and ignores a change of case only', () => {
    expect(buildMemberEmailsDiff([edit('1', 'dan@a.com'), edit('2', '')], saved, new Set(['dan@a.com', 'ron@a.com'])))
      .toEqual({emailsToRemove: [], emailsToAdd: []});
  });
});
