import {Component, signal} from '@angular/core';
import {ComponentFixture, TestBed} from '@angular/core/testing';
import {MatDialog} from '@angular/material/dialog';
import {provideRouter, Router} from '@angular/router';
import {LiveMatchResumeService} from '../live-match-resume/live-match-resume.service';
import {MatchEventsManagerService} from '../match-event-manager/services/match-events-manager.service';
import {PlayersService} from '../players/players.service';
import {SpinnerService} from '../spinner.service';
import {GuidedTourComponent} from './guided-tour.component';
import {GuidedTourService} from './guided-tour.service';
import {readSeenStepIds, saveSeenStepIds} from './utils/seen-steps.util';

@Component({
  imports: [GuidedTourComponent],
  providers: [GuidedTourService],
  template: `
    <div [style.height.px]="heightAbove()"></div>
    <div data-tour="main-menu" style="width: 200px; height: 40px">Menu</div>
    @if (showsContent()) {
      <button data-tour="game-team-builder">Team Builder</button>
      <div style="height: 3000px"></div>
      <button data-tour="game-team-count">Teams</button>
      <div style="height: 1000px"></div>
    }
    <app-guided-tour />
  `,
})
class TestPageComponent {
  showsContent = signal(true);
  heightAbove = signal(0);
}

describe('GuidedTourComponent', () => {
  const isChecking = signal(false);
  const hasAnyLiveMatch = signal(false);
  const dialog = {openDialogs: [] as unknown[]};
  let fixture: ComponentFixture<TestPageComponent>;

  const wait = async (milliseconds = 1000) => {
    await new Promise(resolve => setTimeout(resolve, milliseconds));
    fixture.detectChanges();
  };
  const tip = () => document.querySelector<HTMLElement>('.tip');
  const tipText = () => tip()?.querySelector('p')?.textContent;
  const progress = () => tip()?.querySelector('.progress')?.textContent;
  const click = (selector: string) => {
    tip()!.querySelector<HTMLElement>(selector)!.click();
    fixture.detectChanges();
  };

  async function openPage(url = '/home/group1/game') {
    await TestBed.inject(Router).navigateByUrl(url);
    fixture = TestBed.createComponent(TestPageComponent);
    fixture.detectChanges();
  }

  beforeEach(() => {
    saveSeenStepIds(new Set());
    isChecking.set(false);
    hasAnyLiveMatch.set(false);
    dialog.openDialogs = [];
    TestBed.configureTestingModule({
      imports: [TestPageComponent],
      providers: [
        provideRouter([{path: '**', children: []}]),
        SpinnerService,
        {provide: MatDialog, useValue: dialog},
        {provide: PlayersService, useValue: {isMember: signal(true), isAdmin: signal(true)}},
        {provide: MatchEventsManagerService, useValue: {hasAnyLiveMatch}},
        {provide: LiveMatchResumeService, useValue: {isChecking}},
      ],
    });
  });

  afterEach(() => localStorage.removeItem('guidedTourSeenSteps'));

  it('explains the items on screen one at a time, scrolls to them, and remembers them', async () => {
    await openPage();
    await wait();
    // 'game-mode' isn't on this page, so it isn't counted.
    expect(progress()).toBe('1/3');
    expect(tipText()).toContain('Move between Teams');
    expect(document.activeElement?.textContent).toBe('OK');

    click('.active-btn');
    expect(tipText()).toContain('Set up the teams here');
    click('.active-btn');
    expect(tipText()).toContain('How many teams');
    await wait(100);
    const target = document.querySelector('[data-tour="game-team-count"]')!.getBoundingClientRect();
    const highlight = document.querySelector('.highlight')!.getBoundingClientRect();
    const tipBox = tip()!.getBoundingClientRect();
    expect(target.top).toBeGreaterThanOrEqual(0);
    expect(target.bottom).toBeLessThanOrEqual(window.innerHeight);
    expect(highlight.top).toBeCloseTo(target.top - 4, 0);
    expect(highlight.width).toBeCloseTo(target.width + 8, 0);
    expect(tipBox.top >= 0 && tipBox.bottom <= window.innerHeight && tipBox.left >= 0 && tipBox.right <= window.innerWidth).toBeTrue();
    // The tip and its backdrop are above the page, so the page can't be tapped.
    expect(document.elementFromPoint(target.left + 2, target.top + 2)?.closest('[data-tour]')).toBeNull();

    click('.active-btn');
    expect(tip()).toBeNull();
    expect([...readSeenStepIds()]).toEqual(['main-menu', 'game-team-builder', 'game-team-count']);
  });

  it('skips the visible tips only, and replays them on request', async () => {
    await openPage();
    await wait();
    click('.skip');
    expect(tip()).toBeNull();
    expect(readSeenStepIds().has('game-mode')).toBeFalse();

    await wait();
    expect(tip()).toBeNull();
    fixture.debugElement.injector.get(GuidedTourService).replay();
    await wait(100);
    expect(progress()).toBe('1/3');
  });

  it('waits for the content, the live game check and open dialogs', async () => {
    isChecking.set(true);
    await openPage();
    fixture.componentInstance.showsContent.set(false);
    await wait();
    expect(tip()).toBeNull();
    isChecking.set(false);
    await wait();
    expect(tip()).toBeNull();
    dialog.openDialogs = [{}];
    fixture.componentInstance.showsContent.set(true);
    await wait();
    expect(tip()).toBeNull();
    dialog.openDialogs = [];
    await wait();
    expect(tip()).not.toBeNull();
  });

  it('keeps the highlight on the item when content above it changes height', async () => {
    await openPage();
    await wait();
    const highlightTop = () => document.querySelector('.highlight')!.getBoundingClientRect().top;
    const topBefore = highlightTop();
    fixture.componentInstance.heightAbove.set(80);
    fixture.detectChanges();
    await wait(100);
    expect(highlightTop()).toBeCloseTo(topBefore + 80, 0);
  });

  it('centers the item even when it is already on screen, so a bottom bar cannot cover it', async () => {
    await openPage();
    await wait();
    click('.active-btn');
    const target = document.querySelector('[data-tour="game-team-count"]')!;
    target.scrollIntoView({block: 'end'});
    click('.active-btn');
    const {top, bottom} = target.getBoundingClientRect();
    expect(Math.abs((top + bottom) / 2 - window.innerHeight / 2)).toBeLessThan(5);
  });

  it('does not start on Game while a match is running, or on pages without a tour', async () => {
    hasAnyLiveMatch.set(true);
    await openPage();
    await wait();
    expect(tip()).toBeNull();
    await TestBed.inject(Router).navigateByUrl('/home/group1/manage-group');
    await wait();
    expect(tip()).toBeNull();
  });
});
