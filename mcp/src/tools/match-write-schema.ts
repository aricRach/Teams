import { z } from 'zod';

/** The teams and goals add_match and edit_match take. */
export const teamsSchema = z.array(z.object({
  team: z.string().describe('Team letter (A, B, C, D) or the team\'s name'),
  players: z.array(z.string()).min(1).describe('Who played for this team, by name'),
})).length(2);

export const goalsSchema = z.array(z.object({
  scorer: z.string().describe('Player name. For an own goal, the player who put it in their own net.'),
  ownGoal: z.boolean().optional().describe('True for an own goal: it counts for the other team'),
  minute: z.number().int().min(1).max(200).optional().describe('The minute as the match page shows it (1 = first minute)'),
})).describe('Every goal of the match, in the order they were scored');
