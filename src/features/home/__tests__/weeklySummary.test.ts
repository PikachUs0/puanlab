import type { PracticeExam, StudyEvent } from '@/types';

import { buildWeeklySummary, WEEKLY_SUMMARY_DAYS } from '../weeklySummary';

/** Fixed reference "now": 15 March 2026, 12:00 local time. Never the real clock. */
const NOW = new Date(2026, 2, 15, 12, 0, 0);

/** Local date `days` calendar days before NOW, converted to the stored ISO string. */
function isoDaysBefore(days: number, hour = 9): string {
  const date = new Date(NOW);
  date.setDate(date.getDate() - days);
  date.setHours(hour, 0, 0, 0);

  return date.toISOString();
}

/** ISO string `days` calendar days after NOW. */
function isoDaysAfter(days: number, hour = 9): string {
  const date = new Date(NOW);
  date.setDate(date.getDate() + days);
  date.setHours(hour, 0, 0, 0);

  return date.toISOString();
}

function studyEvent(overrides: Partial<StudyEvent> & Pick<StudyEvent, 'id'>): StudyEvent {
  return {
    topicId: 't1',
    eventType: 'studied',
    occurredAt: isoDaysBefore(0),
    previousStatus: null,
    newStatus: null,
    createdAt: isoDaysBefore(0),
    ...overrides,
  };
}

function practiceExam(date: string, id = 'e1'): PracticeExam {
  return {
    id,
    type: 'TYT',
    scoreTypeSnapshot: 'SAY',
    name: 'Deneme',
    date,
    results: [],
    totalCorrect: 0,
    totalIncorrect: 0,
    totalBlank: 0,
    totalNet: 0,
    createdAt: isoDaysBefore(0),
    updatedAt: isoDaysBefore(0),
  };
}

describe('buildWeeklySummary', () => {
  it('exposes a 7-day window constant', () => {
    expect(WEEKLY_SUMMARY_DAYS).toBe(7);
  });

  it('returns a zeroed, inactive summary for empty input', () => {
    expect(buildWeeklySummary({ events: [], exams: [], now: NOW })).toEqual({
      studiedCount: 0,
      statusChangedCount: 0,
      examCount: 0,
      activeDayCount: 0,
      uniqueTopicCount: 0,
      hasActivity: false,
    });
  });

  it('includes day 0 (today) and day 6, excludes day 7 and future dates', () => {
    const events = [
      studyEvent({ id: 'today', occurredAt: isoDaysBefore(0) }),
      studyEvent({ id: 'd6', occurredAt: isoDaysBefore(6) }),
      studyEvent({ id: 'd7', occurredAt: isoDaysBefore(7) }),
      studyEvent({ id: 'future', occurredAt: isoDaysAfter(1) }),
    ];

    const summary = buildWeeklySummary({ events, exams: [], now: NOW });

    expect(summary.studiedCount).toBe(2);
    expect(summary.activeDayCount).toBe(2);
    expect(summary.hasActivity).toBe(true);
  });

  it('distinguishes studied and status_changed events', () => {
    const events = [
      studyEvent({ id: 's1', eventType: 'studied' }),
      studyEvent({
        id: 'c1',
        eventType: 'status_changed',
        previousStatus: 'learning',
        newStatus: 'practice',
      }),
    ];

    const summary = buildWeeklySummary({ events, exams: [], now: NOW });

    expect(summary.studiedCount).toBe(1);
    expect(summary.statusChangedCount).toBe(1);
    expect(summary.uniqueTopicCount).toBe(1);
  });

  it('compares ISO exam timestamps by local calendar day', () => {
    const exams = [
      practiceExam(isoDaysBefore(0), 'today'),
      practiceExam(isoDaysBefore(6), 'd6'),
      practiceExam(isoDaysBefore(7), 'd7'),
      practiceExam(isoDaysAfter(2), 'future'),
    ];

    const summary = buildWeeklySummary({ events: [], exams, now: NOW });

    expect(summary.examCount).toBe(2);
    expect(summary.activeDayCount).toBe(2);
    expect(summary.hasActivity).toBe(true);
  });

  it('parses YYYY-MM-DD exam dates as local midnight, not UTC', () => {
    const exams = [
      practiceExam('2026-03-15', 'today'),
      practiceExam('2026-03-09', 'd6'),
      practiceExam('2026-03-08', 'd7'),
      practiceExam('2026-03-16', 'future'),
    ];

    const summary = buildWeeklySummary({ events: [], exams, now: NOW });

    expect(summary.examCount).toBe(2);
    expect(summary.activeDayCount).toBe(2);
  });

  it('ignores invalid dates and unknown event types', () => {
    const events = [
      studyEvent({ id: 'bad-date', occurredAt: 'not-a-date' }),
      studyEvent({ id: 'empty-date', occurredAt: '' }),
      studyEvent({
        id: 'unknown-type',
        eventType: 'unknown' as StudyEvent['eventType'],
      }),
    ];
    const exams = [practiceExam('gecersiz', 'bad-exam')];

    const summary = buildWeeklySummary({ events, exams, now: NOW });

    expect(summary).toEqual({
      studiedCount: 0,
      statusChangedCount: 0,
      examCount: 0,
      activeDayCount: 0,
      uniqueTopicCount: 0,
      hasActivity: false,
    });
  });

  it('counts an event and an exam on the same day as one active day', () => {
    const events = [studyEvent({ id: 'e', occurredAt: isoDaysBefore(2) })];
    const exams = [practiceExam(isoDaysBefore(2), 'x')];

    const summary = buildWeeklySummary({ events, exams, now: NOW });

    expect(summary.activeDayCount).toBe(1);
    expect(summary.studiedCount).toBe(1);
    expect(summary.examCount).toBe(1);
  });

  it('deduplicates topics across events in the window', () => {
    const events = [
      studyEvent({ id: '1', topicId: 't1', occurredAt: isoDaysBefore(0) }),
      studyEvent({ id: '2', topicId: 't1', occurredAt: isoDaysBefore(1) }),
      studyEvent({ id: '3', topicId: 't2', occurredAt: isoDaysBefore(2) }),
      studyEvent({ id: '4', topicId: 't3', occurredAt: isoDaysBefore(8) }),
    ];

    const summary = buildWeeklySummary({ events, exams: [], now: NOW });

    expect(summary.uniqueTopicCount).toBe(2);
    expect(summary.studiedCount).toBe(3);
    expect(summary.activeDayCount).toBe(3);
  });
});
