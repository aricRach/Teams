export interface PlayerNameAndEmail {
  name: string;
  email?: string;
}

/** Lists every name or email that repeats an earlier row (case and spaces ignored), with its 1-based row number. */
export function findDuplicateNamesAndEmails(players: PlayerNameAndEmail[]): string[] {
  const seenNames = new Set<string>();
  const seenEmails = new Set<string>();
  const duplicates: string[] = [];

  players.forEach((player, index) => {
    const nameKey = player.name?.trim().toLowerCase();
    const emailKey = player.email?.trim().toLowerCase();

    if (nameKey && seenNames.has(nameKey)) {
      duplicates.push(`Duplicate name "${player.name}" at row ${index + 1}`);
    }
    if (nameKey) seenNames.add(nameKey);

    if (emailKey && seenEmails.has(emailKey)) {
      duplicates.push(`Duplicate email "${player.email}" at row ${index + 1}`);
    }
    if (emailKey) seenEmails.add(emailKey);
  });

  return duplicates;
}
