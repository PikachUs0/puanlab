/**
 * Pure rules behind the Home "Son 7 Gün" weekly summary.
 *
 * The window is measured on the device's local calendar day: day `0` is today
 * and day `6` is the oldest counted day. Invalid and future dates are ignored.
 * Nothing here touches React, React Native, Zustand or SQLite.
 */

import type { PracticeExam, StudyEvent } from '@/types';

import { calendarDayDiff, parseIsoTimestamp, startOfLocalDay } from './dateUtils';

/** Number of local calendar days the weekly summary covers. */
export const WEEKLY_SUMMARY_DAYS = 7;

export type WeeklySummaryInput = {
  events: readonly StudyEvent[];
  exams: readonly PracticeExam[];
  now: Date;
};

export type WeeklySummary = {
  /** `studied` events inside the window. */
  studiedCount: number;
  /** `status_changed` events inside the window. */
  statusChangedCount: number;
  /** Practice exams dated inside the window. */
  examCount: number;
  /** Distinct local calendar days (0..6) with any event or exam. */
  activeDayCount: number;
  /** Distinct `topicId` values across events inside the window. */
  uniqueTopicCount: number;
  /** True when at least one event or exam falls inside the window. */
  hasActivity: boolean;
};

const DATE_ONLY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * Parses a stored date as a local calendar date.
 *
 * `YYYY-MM-DD` values (and exams stored that way) are read as local midnight
 * so the device timezone can never shift them to another day. Full ISO
 * timestamps are parsed as instants and resolved to their local day later.
 */
function parseCalendarDate(value: string): Date | null {
  const trimmed = value.trim();
  const match = DATE_ONLY_PATTERN.exec(trimmed);

  if (!match) {
    return parseIsoTimestamp(trimmed);
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const local = new Date(year, month - 1, day);

  if (
    local.getFullYear() !== year ||
    local.getMonth() !== month - 1 ||
    local.getDate() !== day
  ) {
    return null;
  }

  return local;
}

/**
 * Local calendar-day offset from `now`, or `null` when the value is invalid
 * or falls on a future local day. `0` is today, `1` is yesterday.
 */
function dayOffset(value: unknown, now: Date): number | null {
  if (typeof value !== 'string' || value.trim().length === 0) {
    return null;
  }

  const parsed = parseCalendarDate(value);

  if (!parsed) {
    return null;
  }

  if (startOfLocalDay(parsed) > startOfLocalDay(now)) {
    return null;
  }

  return calendarDayDiff(parsed.toISOString(), now);
}

/** Counts study events and practice exams in the last seven local days. */
export function buildWeeklySummary({ events, exams, now }: WeeklySummaryInput): WeeklySummary {
  let studiedCount = 0;
  let statusChangedCount = 0;
  let examCount = 0;
  const activeDays = new Set<number>();
  const topicIds = new Set<string>();

  for (const event of events) {
    const offset = dayOffset(event.occurredAt, now);

    if (offset === null || offset >= WEEKLY_SUMMARY_DAYS) {
      continue;
    }

    if (event.eventType === 'studied') {
      studiedCount += 1;
    } else if (event.eventType === 'status_changed') {
      statusChangedCount += 1;
    } else {
      // Unknown event types never count toward activity or active days.
      continue;
    }

    activeDays.add(offset);
    topicIds.add(event.topicId);
  }

  for (const exam of exams) {
    const offset = dayOffset(exam.date, now);

    if (offset === null || offset >= WEEKLY_SUMMARY_DAYS) {
      continue;
    }

    activeDays.add(offset);
    examCount += 1;
  }

  return {
    studiedCount,
    statusChangedCount,
    examCount,
    activeDayCount: activeDays.size,
    uniqueTopicCount: topicIds.size,
    hasActivity: studiedCount + statusChangedCount + examCount > 0,
  };
}
