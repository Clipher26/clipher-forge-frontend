const FESTIVE_START = new Date(2026, 11, 25, 0, 0, 0, 0);
const FESTIVE_END = new Date(2027, 0, 7, 0, 0, 0, 0);

export function isFestiveSeason(now: Date = new Date()): boolean {
  return now >= FESTIVE_START && now < FESTIVE_END;
}

export function getLogoSrc(now: Date = new Date()): string {
  return isFestiveSeason(now) ? '/logo-festive.png' : '/logo.png';
}