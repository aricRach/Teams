/** A save would give a player a name or email another player already has. */
export class PlayerDetailsClashError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PlayerDetailsClashError';
  }
}
