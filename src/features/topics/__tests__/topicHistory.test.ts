import type { StudyEvent, TopicStatus } from '@/types';

import { formatStudyEventItem, formatStudyEventTimestamp } from '../topicHistory';

const STATUS_LABELS: Record<TopicStatus, string> = {
  not_started: 'Başlamadım',
  learning: 'Öğreniyorum',
  practice: 'Pratik',
  review: 'Tekrar',
  strong: 'Güçlü',
};

function localIso(year: number, monthIndex: number, day: number, hour: number, minute: number) {
  return new Date(year, monthIndex, day, hour, minute).toISOString();
}

function makeEvent(overrides: Partial<StudyEvent> = {}): StudyEvent {
  return {
    id: 'event-1',
    topicId: 'tyt_turkce_paragraf',
    eventType: 'studied',
    occurredAt: localIso(2026, 11, 17, 14, 5),
    previousStatus: null,
    newStatus: null,
    createdAt: localIso(2026, 11, 17, 14, 5),
    ...overrides,
  };
}

describe('formatStudyEventTimestamp', () => {
  it('formats a valid ISO timestamp in local Turkish time', () => {
    expect(formatStudyEventTimestamp(localIso(2026, 11, 17, 14, 5))).toBe('17 Aralık 2026, 14:05');
  });

  it('pads single-digit hours and minutes', () => {
    expect(formatStudyEventTimestamp(localIso(2026, 0, 3, 9, 7))).toBe('3 Ocak 2026, 09:07');
  });

  it('falls back safely for an invalid date', () => {
    expect(formatStudyEventTimestamp('not-a-date')).toBe('Tarih bilinmiyor');
  });
});

describe('formatStudyEventItem', () => {
  it('formats a studied event without a transition subtitle', () => {
    const item = formatStudyEventItem(makeEvent({ id: 'studied-1' }), STATUS_LABELS);

    expect(item).toEqual({
      id: 'studied-1',
      icon: 'checkmark-circle-outline',
      title: 'Çalışma kaydedildi',
      subtitle: null,
      timestamp: '17 Aralık 2026, 14:05',
    });
  });

  it('formats a status change with both labels', () => {
    const item = formatStudyEventItem(
      makeEvent({
        id: 'status-1',
        eventType: 'status_changed',
        previousStatus: 'learning',
        newStatus: 'practice',
      }),
      STATUS_LABELS,
    );

    expect(item).toEqual({
      id: 'status-1',
      icon: 'swap-horizontal-outline',
      title: 'Durum güncellendi',
      subtitle: 'Öğreniyorum → Pratik',
      timestamp: '17 Aralık 2026, 14:05',
    });
  });

  it('handles null statuses gracefully', () => {
    const item = formatStudyEventItem(
      makeEvent({
        id: 'status-2',
        eventType: 'status_changed',
        previousStatus: null,
        newStatus: 'strong',
      }),
      STATUS_LABELS,
    );

    expect(item.subtitle).toBe('Bilinmiyor → Güçlü');

    const bothNull = formatStudyEventItem(
      makeEvent({ id: 'status-3', eventType: 'status_changed' }),
      STATUS_LABELS,
    );

    expect(bothNull.subtitle).toBe('Bilinmiyor → Bilinmiyor');
  });

  it('preserves the repository order of events', () => {
    const events = [
      makeEvent({ id: 'newest', occurredAt: localIso(2026, 11, 17, 14, 5) }),
      makeEvent({ id: 'middle', occurredAt: localIso(2026, 10, 2, 8, 0) }),
      makeEvent({ id: 'oldest', occurredAt: localIso(2026, 0, 1, 0, 0) }),
    ];

    const items = events.map((event) => formatStudyEventItem(event, STATUS_LABELS));

    expect(items.map((item) => item.id)).toEqual(['newest', 'middle', 'oldest']);
  });
});
