/**
 * Splits items into pitch rows of at most `maxPerRow`, smaller rows on top:
 * 4 -> [2, 2], 5 -> [2, 3], 7 -> [2, 2, 3].
 */
export function splitIntoPitchRows<T>(items: T[], maxPerRow = 3): T[][] {
  const rowCount = Math.ceil(items.length / maxPerRow);
  const rows: T[][] = [];
  let start = 0;
  for (let rowIndex = 0; rowIndex < rowCount; rowIndex++) {
    const rowsLeft = rowCount - rowIndex;
    const rowSize = Math.floor((items.length - start) / rowsLeft);
    rows.push(items.slice(start, start + rowSize));
    start += rowSize;
  }
  return rows;
}
