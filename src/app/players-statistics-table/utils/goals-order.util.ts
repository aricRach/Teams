import {GridRow} from 'ui';

/** The table's default order: most goals first, then most wins, then by name. Returns a new array. */
export function sortRowsByGoals(rows: GridRow[]): GridRow[] {
  return [...rows].sort((row1, row2) =>
    row2['goals'].value - row1['goals'].value
    || row2['wins'].value - row1['wins'].value
    || String(row1['name'].value).localeCompare(String(row2['name'].value)));
}
