import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';

import { createSqliteStudyEventRepository, useDatabase } from '@/db';
import type { StudyEvent } from '@/types';

export type UseWeeklyStudyEventsResult = {
  events: StudyEvent[];
  /** Focus-refreshed reference date for the rolling seven-day window. */
  now: Date;
  /** True only until the first read settles, so refetches never flicker. */
  loading: boolean;
  /** True when the last read failed; the previous events are kept. */
  error: boolean;
  /** Re-runs the read (used by the card's retry action). */
  reload: () => void;
};

/**
 * Loads the study event history for the Home weekly summary.
 *
 * Reads run on mount / tab focus and on demand, with a sequence guard so a
 * slower earlier read can never overwrite a newer one and no state is set
 * after unmount. Read failures settle into `error: true` instead of throwing.
 */
export function useWeeklyStudyEvents(): UseWeeklyStudyEventsResult {
  const { database } = useDatabase();
  const [events, setEvents] = useState<StudyEvent[]>([]);
  const [now, setNow] = useState<Date>(() => new Date());
  const [hasLoaded, setHasLoaded] = useState(false);
  const [error, setError] = useState(false);
  const sequenceRef = useRef(0);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;

    return () => {
      mountedRef.current = false;
    };
  }, []);

  const load = useCallback(async () => {
    setNow(new Date());

    if (!database) {
      return;
    }

    const sequence = sequenceRef.current + 1;
    sequenceRef.current = sequence;

    try {
      const repository = createSqliteStudyEventRepository(database);
      const result = await repository.getAll();

      if (!mountedRef.current || sequenceRef.current !== sequence) {
        return;
      }

      setEvents(result);
      setError(false);
      setHasLoaded(true);
    } catch {
      if (!mountedRef.current || sequenceRef.current !== sequence) {
        return;
      }

      setError(true);
      setHasLoaded(true);
    }
  }, [database]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const reload = useCallback(() => {
    void load();
  }, [load]);

  return { events, now, loading: !hasLoaded, error, reload };
}
