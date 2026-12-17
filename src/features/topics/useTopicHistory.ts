import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { createSqliteStudyEventRepository, useDatabase } from '@/db';
import type { StudyEvent } from '@/types';

export type UseTopicHistoryParams = {
  topicId: string;
  enabled: boolean;
  refreshToken: number;
};

export type TopicHistoryState = {
  events: StudyEvent[];
  loading: boolean;
  error: boolean;
  reload: () => void;
};

/**
 * Loads the append-only study history for a single topic from the active
 * SQLite connection. Every request carries a sequence number so a slow response
 * for a previous topic (or a fetch that settles after the sheet closed) can
 * never overwrite the current state.
 */
export function useTopicHistory({
  topicId,
  enabled,
  refreshToken,
}: UseTopicHistoryParams): TopicHistoryState {
  const { database, isReady, error: databaseError } = useDatabase();
  const repository = useMemo(
    () =>
      isReady && database && !databaseError ? createSqliteStudyEventRepository(database) : null,
    [database, isReady, databaseError],
  );

  const [events, setEvents] = useState<StudyEvent[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [reloadCounter, setReloadCounter] = useState(0);
  const requestSequence = useRef(0);

  const reload = useCallback(() => {
    setReloadCounter((counter) => counter + 1);
  }, []);

  useEffect(() => {
    setEvents([]);
    setError(false);
  }, [topicId, enabled]);

  useEffect(() => {
    if (!enabled || repository === null) {
      requestSequence.current += 1;
      setLoading(false);
      setError(false);
      return;
    }

    const sequence = ++requestSequence.current;
    setLoading(true);
    setError(false);

    repository
      .getByTopicId(topicId)
      .then((result) => {
        if (sequence !== requestSequence.current) {
          return;
        }

        setEvents(result);
        setLoading(false);
      })
      .catch(() => {
        if (sequence !== requestSequence.current) {
          return;
        }

        setEvents([]);
        setError(true);
        setLoading(false);
      });

    return () => {
      requestSequence.current += 1;
    };
  }, [topicId, enabled, refreshToken, reloadCounter, repository]);

  return { events, loading, error, reload };
}
