import {findDuplicateNamesAndEmails} from './unique-names-emails.util';

describe('findDuplicateNamesAndEmails', () => {
  it('returns nothing when names and emails are unique', () => {
    expect(findDuplicateNamesAndEmails([
      {name: 'dan', email: 'dan@a.com'},
      {name: 'ron', email: ''},
      {name: 'avi'},
    ])).toEqual([]);
  });

  it('ignores case and spaces and names the repeating row', () => {
    expect(findDuplicateNamesAndEmails([
      {name: 'Dan', email: 'dan@a.com'},
      {name: ' dan ', email: 'DAN@a.com'},
    ])).toEqual([
      'Duplicate name " dan " at row 2',
      'Duplicate email "DAN@a.com" at row 2',
    ]);
  });

  it('does not treat empty emails as duplicates', () => {
    expect(findDuplicateNamesAndEmails([{name: 'a', email: ''}, {name: 'b', email: ''}])).toEqual([]);
  });
});
