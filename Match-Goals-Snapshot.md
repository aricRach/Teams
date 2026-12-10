# Match goals snapshot: load only what the statistics need

## Why

Opening the app used to read the group's whole match history. The landing pages (Team Builder for admins,
Statistics for everyone else) load the statistics, and these opened a live listener on `matches` plus
**one live listener on every finished match's `events`**. Every app open read every goal ever logged and
kept those listeners open, so the app got slower and used more reads with every game played.

The statistics only need each finished match's goals (type, player, team, minute/timer). The rest of the
events data (team_result, deleted goals, audit fields) is used only on the match page and the live game,
which already load just their own match.

## How it works now

- **Goals are saved on the match itself.** Each match doc has a short `goals: MatchGoal[]` list
  (`type`, `playerId`, `teamKey`, `minute`, `timerMs`), built by `buildMatchGoals(events)`. It is written:
  - when a live game ends: `GameService.endGame` already reads the match's events for the score and passes
    them to `MatchEventsManagerService.endGameAndPersist`, which saves their goals with the result,
  - when a match is saved on the Edit Match form (`reconcileMatch`, in the same batch as the event changes),
  - when a finished game is added on Match Events (`buildAddedMatch` → `createFinishedMatch`, same batch).
- **The statistics read only the match list.** `AllMatchDataService` turns each match's `goals` back into
  event-shaped records (`goalsAsEvents`), so Statistics, Leaders, Player Stats, Team of the Week, the league
  table and the Team Builder attack/defense scores work unchanged.
- **The events stay the full history** (every goal, deleted goals, who added it). `goals` is a copy built from
  them and is never edited by hand.

## Existing matches: one-time migration

Matches saved before this change have no `goals`. Run `firebase scripts/add goals to matches.txt` once, as a
group admin, **before or right after deploying**: until it runs, those matches count no goals in the stats.
It reads each match's events once and saves its `goals`. Live matches are skipped (their goals are saved when
the game ends). There is no fallback in the app code: every match is expected to have `goals`.

It was run on 2026-12-10, before deploying. Run it once more right after deploying: games finished or edited on
the old site in between have missing or outdated `goals`, and the script rebuilds every match's goals from its events.

## Files

- New: `src/app/match-event-manager/utils/match-goals.util.ts` (`buildMatchGoals`, `goalsAsEvents`) and its spec.
- New: `firebase scripts/add goals to matches.txt` (the migration).
- Changed: `all-match-data.service.ts`, `match-events-manager.service.ts`, `game.service.ts`,
  `added-match.util.ts`, `match-event.model.ts` (`MatchGoal`, `goals`).

## How to check it in the app

1. Run the migration, then open Statistics with DevTools → Network open: only the `matches` query, no events.
2. Check that the statistics numbers are the same as before.
3. End a game, edit its goals, and add a game on Match Events: the statistics should update each time
   without a refresh.

## Things to know

- **Any new code that finishes a match or changes its goals must also save `goals: buildMatchGoals(events)`
  on the match**, or the statistics won't see those goals.
- If reading the events fails when a game ends, the game is not ended: an error popup asks to press End
  again, and the match, its slot and its stopwatch stay live. Saving it would store a 0–0 match with no goals.
