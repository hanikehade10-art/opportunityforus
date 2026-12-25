export const OFU_SEASONAL_TIMEZONE = 'Africa/Lagos';

export type SeasonalGreetingMode = 'christmas' | 'new-year' | 'none';

/**
 * Inclusive YYYY-MM-DD display windows in Africa/Lagos (WAT, UTC+1).
 * - Christmas: through 31 December 2026 (removed automatically at 2027-01-01 00:00 WAT)
 * - New Year 2027: 1 January 2027 through 7 January 2027 (normal homepage restored 2027-01-08 00:00 WAT)
 */
export const CHRISTMAS_START_DATE = '2026-12-01';
export const CHRISTMAS_END_DATE = '2026-12-31';
export const NEW_YEAR_START_DATE = '2027-01-01';
export const NEW_YEAR_END_DATE = '2027-01-07';

/**
 * Formats any instant into YYYY-MM-DD in the Africa/Lagos timezone.
 */
export function getLagosDateKey(date: Date = new Date()): string {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: OFU_SEASONAL_TIMEZONE,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(date);

    const year = parts.find((p) => p.type === 'year')?.value;
    const month = parts.find((p) => p.type === 'month')?.value;
    const day = parts.find((p) => p.type === 'day')?.value;

    if (year && month && day) {
      return `${year}-${month}-${day}`;
    }
  } catch {
    // Fallback below using fixed Africa/Lagos UTC+1 offset
  }

  const lagosMs = date.getTime() + 60 * 60 * 1000;
  const lagosDate = new Date(lagosMs);
  const y = String(lagosDate.getUTCFullYear()).padStart(4, '0');
  const m = String(lagosDate.getUTCMonth() + 1).padStart(2, '0');
  const d = String(lagosDate.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Returns the active seasonal greeting for a given moment in Africa/Lagos time.
 */
export function getSeasonalGreetingMode(
  date: Date = new Date()
): SeasonalGreetingMode {
  const dateKey = getLagosDateKey(date);

  if (dateKey >= CHRISTMAS_START_DATE && dateKey <= CHRISTMAS_END_DATE) {
    return 'christmas';
  }

  if (dateKey >= NEW_YEAR_START_DATE && dateKey <= NEW_YEAR_END_DATE) {
    return 'new-year';
  }

  return 'none';
}

/**
 * Computes milliseconds until the next midnight in Africa/Lagos (UTC+1, no DST),
 * allowing an open browser tab to transition automatically at 00:00 WAT.
 */
export function getMillisecondsUntilNextLagosMidnight(
  date: Date = new Date()
): number {
  const ONE_HOUR_MS = 60 * 60 * 1000;
  const ONE_DAY_MS = 24 * ONE_HOUR_MS;
  const lagosEpochMs = date.getTime() + ONE_HOUR_MS;
  const msIntoLagosDay = ((lagosEpochMs % ONE_DAY_MS) + ONE_DAY_MS) % ONE_DAY_MS;
  return Math.max(1000, ONE_DAY_MS - msIntoLagosDay + 250);
}
