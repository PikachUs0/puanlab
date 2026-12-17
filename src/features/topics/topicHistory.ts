import type { StudyEvent, TopicStatus } from '@/types';

const MONTH_NAMES_TR: readonly string[] = [
  'Ocak',
  'Şubat',
  'Mart',
  'Nisan',
  'Mayıs',
  'Haziran',
  'Temmuz',
  'Ağustos',
  'Eylül',
  'Ekim',
  'Kasım',
  'Aralık',
];

const INVALID_DATE_LABEL = 'Tarih bilinmiyor';
const UNKNOWN_STATUS_LABEL = 'Bilinmiyor';

export type StudyEventStatusLabels = Record<TopicStatus, string>;

export type StudyEventIcon = 'checkmark-circle-outline' | 'swap-horizontal-outline';

export type StudyEventItem = {
  id: string;
  icon: StudyEventIcon;
  title: string;
  subtitle: string | null;
  timestamp: string;
};

/** Deterministic local Turkish timestamp, e.g. "17 Aralık 2026, 14:05". */
export function formatStudyEventTimestamp(iso: string): string {
  const date = new Date(iso);

  if (Number.isNaN(date.getTime())) {
    return INVALID_DATE_LABEL;
  }

  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');

  return `${date.getDate()} ${MONTH_NAMES_TR[date.getMonth()]} ${date.getFullYear()}, ${hours}:${minutes}`;
}

function statusLabel(status: TopicStatus | null, statusLabels: StudyEventStatusLabels): string {
  if (status === null) {
    return UNKNOWN_STATUS_LABEL;
  }

  return statusLabels[status] ?? UNKNOWN_STATUS_LABEL;
}

/**
 * Presentation view-model for one stored study event. The caller's labels are
 * the single source of truth for status names; a missing status is rendered
 * calmly instead of dropping the row.
 */
export function formatStudyEventItem(
  event: StudyEvent,
  statusLabels: StudyEventStatusLabels,
): StudyEventItem {
  const timestamp = formatStudyEventTimestamp(event.occurredAt);

  if (event.eventType === 'status_changed') {
    return {
      id: event.id,
      icon: 'swap-horizontal-outline',
      title: 'Durum güncellendi',
      subtitle: `${statusLabel(event.previousStatus, statusLabels)} → ${statusLabel(event.newStatus, statusLabels)}`,
      timestamp,
    };
  }

  return {
    id: event.id,
    icon: 'checkmark-circle-outline',
    title: 'Çalışma kaydedildi',
    subtitle: null,
    timestamp,
  };
}
