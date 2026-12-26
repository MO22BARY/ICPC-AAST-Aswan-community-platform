// src/lib/standings.ts
// The one rule for a place in the community standings, shared by the scoreboard, the
// sidebar and the profile so the same person never carries two different numbers.

export interface RankedByXp {
  id: string;
  totalXp: number;
}

export function byXpDesc(a: RankedByXp, b: RankedByXp): number {
  return (b.totalXp || 0) - (a.totalXp || 0);
}

/**
 * Equal XP is the same place, and the places it takes are used up: 1, 2, 3, 3, 5.
 * Whoever has no XP yet has no place — otherwise a new season would put everybody first.
 */
export function placesByXp(people: RankedByXp[]): Map<string, number> {
  const places = new Map<string, number>();
  let place = 0;
  let previousXp: number | null = null;
  [...people].sort(byXpDesc).forEach((person, index) => {
    if (!(person.totalXp > 0)) return;
    if (person.totalXp !== previousXp) place = index + 1;
    previousXp = person.totalXp;
    places.set(person.id, place);
  });
  return places;
}
