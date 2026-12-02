export interface TeamSizeHint {
  text: string;
  isEven: boolean;
}

/**
 * How big the teams come out: "12 players + 3 captains = 5 per team", or a warning with the sizes
 * when they can't be even. Empty text until there are at least 2 captains.
 */
export function teamSizeHint(playerCount: number, captainCount: number): TeamSizeHint {
  if (captainCount < 2) return {text: '', isEven: true};
  const total = playerCount + captainCount;
  const smallTeam = Math.floor(total / captainCount);
  const isEven = total % captainCount === 0;
  const players = `${playerCount} ${playerCount === 1 ? 'player' : 'players'} + ${captainCount} captains`;
  return isEven
    ? {text: `${players} = ${smallTeam} per team`, isEven}
    : {text: `${players}: teams of ${smallTeam + 1} and ${smallTeam}, not even`, isEven};
}
