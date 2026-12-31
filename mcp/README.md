# Teams MCP server

Lets Claude answer questions about your football groups, and lets admins set the teams and add and fix matches.

- Live: `https://teams-mcp.teams-rach.workers.dev/mcp` (Cloudflare Worker)
- Runs as the signed-in user (their Firebase token), so Firestore rules apply.
- Only the user's own groups. Names only, never emails. Ratings only for group admins.

## Connect

claude.ai → Settings → Connectors → Add custom connector → paste the URL above → sign in with Google.
Works in the Claude web, desktop and mobile apps.

## Tools

| Tool | What it does |
|---|---|
| `list_my_groups` | Your groups and your role |
| `get_current_teams` | The teams saved on the Teams page, and the bench |
| `get_matches` | Matches on one date (Israel time) |
| `get_match_history` | All matches over a range of game days |
| `get_player_stats` | Player Stats page numbers (last 5 / 10 / all game days) |
| `get_fantasy` | Fantasy leaderboard and one day's picks with points |
| `get_team_of_the_week` | The saved team of the week |
| `get_player_ratings` | Skill ratings and current team, admins only, for balancing teams |
| `set_teams` | Admins: change the teams on the Teams page (not during a live game) |
| `add_match` | Admins: add a finished match (like Add game) |
| `edit_match` | Admins: change lineups or goals, or void a match (live game: goals only) |
| `start_match` | Admins: start a live game from the chat |
| `add_goal` | Admins: add a goal to the live game (game clock, or a given minute) |
| `end_match` | Admins: end the live game (result from goals), or abandon it |

Writes check the user is an admin, and the Firestore rules check again. Claude asks before saving.
Added and ended matches are saved exactly like the app's, so stats, leaders and fantasy count them right away.
After `set_teams`, refresh any open app page: saving from a stale page overwrites the new teams.

## Live games from the chat

"Start a game: A (Dan, Yossi) vs B (Avi, Moshe)" → "Dan scored" → "End the game".

- Run a game either in the chat or on the app's Game page, not both.
- If the app is opened during a chat game, it may offer to resume or discard it: discard abandons the game.
- The clock is time since kickoff, with no pause. Say the minute ("Dan scored, 12th minute") or fix it later with `edit_match`.
- Lineups wait on the live match (`liveLineups`) and are removed at the end.
- A game started in the app is run and ended in the app: `add_goal` refuses it, since the app saves no lineups on it.
- Without minutes, goals are saved in the order given; the order decides the winning goal.

## Deploy

Not automatic. After changing anything in `mcp/` or the app utils it imports:

```sh
cd mcp
npm test
npm run deploy
```

Firebase settings are Worker secrets (`npx wrangler secret put FIREBASE_API_KEY`, plus `FIREBASE_PROJECT_ID`,
`FIREBASE_AUTH_DOMAIN`). The Worker host must be in Firebase → Authentication → Authorized domains.

## Run locally

```sh
cd mcp
npm install
cp .env.example .env     # Firebase apiKey / projectId / authDomain
npm run login            # Google sign-in, saves .token
```

- Claude Code: `claude mcp add teams -- node <repo>/mcp/node_modules/tsx/dist/cli.mjs <repo>/mcp/src/index.ts`
- Worker locally: `cp .env .dev.vars && npm run dev:worker` → `http://127.0.0.1:8787/mcp`

`.env`, `.dev.vars` and `.token` are gitignored. Never commit them.

## Code

- `src/tools/`: one file per tool, registered in `src/server.ts`
- `src/firestore.ts`: Firestore REST reads and writes, strips emails
- `src/membership.ts`: refuses groups you're not in
- `src/worker/`: Cloudflare Worker, OAuth and the sign-in page
- Stats come from the app's own utils (`src/app/statistics/utils`, `src/app/fantasy/utils`)
