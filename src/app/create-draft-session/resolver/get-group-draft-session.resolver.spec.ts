import { TestBed } from '@angular/core/testing';
import { ResolveFn } from '@angular/router';

import { getGroupDraftSessionResolver } from './get-group-draft-session.resolver';

describe('getGroupDraftSessionResolver', () => {
  const executeResolver: ResolveFn<unknown> = (...resolverParameters) =>
      TestBed.runInInjectionContext(() => getGroupDraftSessionResolver(...resolverParameters));

  beforeEach(() => {
    TestBed.configureTestingModule({});
  });

  it('should be created', () => {
    expect(executeResolver).toBeTruthy();
  });
});
