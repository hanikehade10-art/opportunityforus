import { useEffect, useState } from 'react';
import {
  getMillisecondsUntilNextLagosMidnight,
  getSeasonalGreetingMode,
  SeasonalGreetingMode,
} from '../lib/seasonalGreeting';
import { ChristmasCelebrationBanner } from './ChristmasCelebrationBanner';
import { NewYearCelebrationBanner } from './NewYearCelebrationBanner';

/**
 * Automatically switches between Christmas (through 31 Dec 2026 WAT),
 * New Year 2027 (1 Jan - 7 Jan 2027 WAT), and normal homepage (`null`)
 * using the Africa/Lagos timezone.
 */
export function SeasonalGreetingBanner() {
  const [mode, setMode] = useState<SeasonalGreetingMode>(() =>
    getSeasonalGreetingMode()
  );

  useEffect(() => {
    const syncMode = () => {
      setMode(getSeasonalGreetingMode());
    };

    syncMode();

    let timerId: number | undefined;
    const scheduleNextMidnightCheck = () => {
      const msUntilMidnight = getMillisecondsUntilNextLagosMidnight();
      // Guard against 32-bit signed setTimeout overflow (~24.8 days)
      const safeDelay = Math.min(msUntilMidnight, 2_000_000_000);
      timerId = window.setTimeout(() => {
        syncMode();
        scheduleNextMidnightCheck();
      }, safeDelay);
    };

    scheduleNextMidnightCheck();
    window.addEventListener('focus', syncMode);
    document.addEventListener('visibilitychange', syncMode);

    return () => {
      if (timerId !== undefined) {
        window.clearTimeout(timerId);
      }
      window.removeEventListener('focus', syncMode);
      document.removeEventListener('visibilitychange', syncMode);
    };
  }, []);

  if (mode === 'christmas') {
    return <ChristmasCelebrationBanner />;
  }

  if (mode === 'new-year') {
    return <NewYearCelebrationBanner />;
  }

  return null;
}
