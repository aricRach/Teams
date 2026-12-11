# Plan: goals live only on the match (remove the events collection)

**Status: built on branch match-goals-snapshot (2026-12-10), untested in the live app.** How it works now is in
`Match-Goals-Snapshot.md`. One change from the plan below: ending a game doesn't read the match at all, it saves
the result from the score the game page already shows (it listens to the live match), so there's no read to fail.

## Why

Since the match goals snapshot (`Match-Goals-Snapshot.md`), every finished match has `goals: MatchGoal[]`, and the
statistics read only that. The `matches/{id}/events` collection now holds the same goals a second time:

- Every reader of events only needs the goals: type, player, team, minute/timer.
- What events add on top is never read: the `team_result` event (copies fields already on the match), per-goal
  `createdBy` / `createdAt` / `source` / `updatedAt`, `deletedAt` soft-deletes (only filtered out), and the
  `match_started` / `match_ended` / `player_assist` / `custom` types (never written).
- Keeping two copies is what caused the risks found in review: `goals` going out of date when events change,
  `getEvents` skipping goals without `payload.timerMs`, the atomic batches between events and the match.

After this change `match.goals` is the only place a goal is stored. Nothing reads or writes events.

## Names: by `playerId`, no saved names

`playerNameSnapshot` is dropped and not added to `MatchGoal`. Names are looked up by `playerId`, so a renamed
player shows their current name in every past match. A player can't disappear: "Delete player" and "Clear
guests" only set `isActive: false`, and nothing deletes a player doc. So the lookup always finds the player,
**as long as inactive players are loaded too** (`PlayersService.getInactivePlayers()` is lazy: `null` until loaded).

## Data model

`MatchGoal` stays as it is: `type`, `playerId`, `teamKey`, `minute`, `timerMs`. The order in the list is the order
the goals were recorded. `MatchEventRecord`, `MatchEventType` and `goalsAsEvents` go away once nothing uses them.

## Changes, by area

### Live game
- **Recording a goal / own goal** (`MatchEventsManagerService.recordPlayerGoalFromTimer`, `recordOwnGoalFromTimer`):
  add the goal to the live match with `arrayUnion` on `goals`, not a new event doc. `arrayUnion` is atomic, so two
  devices recording at once is safe. (Nothing removes a goal during a live game today, so no transaction needed.)
- **Live score and scorers** (`ParallelSlotsGameService`): listen to the live match doc and read its `goals`
  instead of `getAllEvents`. Scorer names by id from the players on the page.
- **Ending a game** (`GameService.saveEndedGame` → `endGameAndPersist`): the score comes from the match's `goals`.
  No events read; `endGameAndPersist` no longer writes `goals` (already there) nor the `team_result` event.
- **Abandon / discard** (`abandonMatch`): set `status: 'abandoned'` and clear `goals`; no events to delete.
- **Live game resume popup** (`describeLiveGames`): score from `match.goals`; no events read
  (`LiveMatchResumeApiService.getEvents` goes away).

### Match Events page (Edit Match / Add game)
- The edit form works on the match's `goals` list instead of `eventsResource` / `localEvents`: add, edit, remove
  goals in the list; Save writes the match with its new `goals` in one `updateMatch` (no `applyAtomicMatchSync`).
- `goal-order.util`, `goal-result.util`, `lineup-problem.util`, `add-match.service`, `added-match.util`
  take `MatchGoal[]`. Add game creates the match with its `goals` (no events batch).
- Goal rows show the name by id (inactive players loaded); the lineup editor's `nameSnapshots` is replaced by
  inactive players.

### Read-only pages
- **Match page** (`MatchDetailsService`): goals from `match.goals`; no `getEvents`. `goal-list.util` and
  `match-lineups.util` take `MatchGoal[]` and names from `playersById` (it already includes inactive players).
- **Timeline** (`MatchTimelineService`): scorers from each match's `goals`; the per-match `eventsResource`
  queries go away. Names by id; load inactive players.

### Statistics
- `AllMatchDataService` and the stats utils (`computed-statistics`, `winning-goal.util`, `match-summary.util`)
  read `MatchGoal[]` directly; `goalsAsEvents` is removed.

### Firestore api
- `MatchEventsApiService`: remove `getEvents`, `getAllEvents`, `addEvent`, `addEvents`, `updateEvent`,
  `deleteEvent`, `deleteEvents`, `applyAtomicMatchSync`. Add one method to add a goal to a live match
  (`arrayUnion`) and a way to listen to one match doc.
- `deleteAllFinishedMatches`: delete the match docs only (no events subcollections to read).
- `MatchDetailsApiService.getEvents` goes away.

## Existing data

**Changed 2026-12-11:** the migration script now also deletes every event, skips matches with no events (so it's safe
to re-run) and runs right after the deploy. The bullets below are the original plan; `Match-Goals-Snapshot.md` has the
current steps.

- **Run the migration (`firebase scripts/add goals to matches.txt`) one last time before deploying this**, so every
  match's `goals` matches its events.
- **Never run that script after this is deployed.** It rebuilds `goals` from events, and new matches have no events:
  it would wipe their goals. Delete the script (or put a warning at its top) when this ships.
- The old `events` subcollections stay in Firestore, unused. They can be deleted later with a one-time script.
- No backward compatibility: an old client that still writes events after the deploy won't be read.

## Order of work

1. Live game: record goals with `arrayUnion`, live score from the match doc, end game from `goals`, abandon, resume.
2. Match Events edit form and Add game on `MatchGoal[]`.
3. Match page and timeline from `goals`, names by id.
4. Statistics read `MatchGoal[]`; remove `goalsAsEvents`.
5. Remove the events api methods, `MatchEventRecord`, `playerNameSnapshot`, `team_result`; update specs.
6. `npx ng build --configuration development` and the production build (component style budgets).

## How to check it in the app

1. Start a game, record goals and an own goal from two devices: both see the live score; end it: the result and
   the statistics are right.
2. Edit that match (move a goal's time, delete one, add one) and add a game on Match Events: the match page,
   the timeline and the statistics all show the change without a refresh.
3. Rename a player: their name changes in past matches. Make a scorer inactive: their goals still show their name.
4. DevTools → Network on Timeline and the match page: only `matches` reads, no `events`.
