# Match goals: saved only on the match

## Why

Opening the app used to read the group's whole match history. The landing pages (Team Builder for admins,
Statistics for everyone else) load the statistics, and these opened a live listener on `matches` plus
**one live listener on every finished match's `events`**. Every app open read every goal ever logged and
kept those listeners open, so the app got slower and used more reads with every game played.

The statistics only need each finished match's goals (type, player, team, minute/timer). So the goals are
saved on the match itself. In a second step (`Goals-Only-Matches-Plan.md`) the `events` collection was
removed entirely: it held the same goals a second time, plus fields nothing read.

## How it works now

- **`match.goals: MatchGoal[]` is the only place goals are stored** (`type`, `playerId`, `teamKey`, `minute`,
  `timerMs`). Nothing reads or writes `matches/{id}/events` any more.
  - A live game adds each goal with `arrayUnion` (`MatchEventsApiService.addGoal`), and the game page listens
    to the live match doc for the score and scorers.
  - Ending a game saves the result from the score the page shows (`GameService.endGame`, a `createMutation`);
    a failed save keeps the match live with an error popup.
  - Edit Match and Add game write the match with its goals in match order (`sortGoalsByTime`).
  - Abandoning a match clears its goals.
- **Everything reads `match.goals`:** statistics (`AllMatchDataService.completedMatches`), the league table,
  the match page, the timeline (no per-match queries), the live game resume popup.
- **Names are looked up by `playerId`**, so a renamed player shows their new name in past matches. Players are
  never deleted (Delete player / Clear guests only set `isActive: false`), so pages that show past goals load
  the inactive players too (the match page and the timeline load them; Match Events uses `inactivePlayersResolver`).

## Existing data

- `firebase scripts/add goals to matches.txt` (gitignored): for every match that still has events, saves their goals
  on the match and deletes all its events. A match with no events is skipped, so it's safe to run again and never
  touches goals saved by the new app.
- Order: deploy the goals-only version → run the script (no game live) → remove the `events` block from the
  Firestore rules. The rules have to wait for the script, which needs them to read and delete the events.
- No backward compatibility: an old client still writing events after the deploy isn't read.

## How to check it in the app

1. Start a game, record goals and an own goal (from two devices if possible): both see the live score; end it:
   the result and the statistics are right.
2. Edit that match (change a goal's time, delete one, add one) and add a game on Match Events: the match page,
   the timeline and the statistics all show the change without a refresh.
3. Rename a player: their name changes in past matches. Make a scorer inactive: their goals still show their name.
4. DevTools → Network on Statistics, Timeline and the match page: only `matches` reads, no `events`.

## Things to know

- **Any new code that changes a match's goals writes `match.goals`** - there is no other copy to keep in sync.
- Goals are ordered by `timerMs` (else `minute`); goals typed with the same time are nudged 1 ms apart
  (`timerMsAfterSameTimeGoals`), so the winning goal is always well defined.
