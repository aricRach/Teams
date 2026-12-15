import { TestBed } from '@angular/core/testing';
import { CanActivateFn } from '@angular/router';

import { protectedPageGuard } from './protected-page.guard';

describe('protectedPageGuard', () => {
  const executeGuard: CanActivateFn = (...guardParameters) =>
      TestBed.runInInjectionContext(() => protectedPageGuard(...guardParameters));

  beforeEach(() => {
    TestBed.configureTestingModule({});
  });

  it('should be created', () => {
    expect(executeGuard).toBeTruthy();
  });
});
