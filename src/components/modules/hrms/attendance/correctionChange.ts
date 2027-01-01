/**
 * A hand correction's before / after (the server's previous_data / new_data,
 * and machine_data: the day before its first correction, i.e. what the face
 * terminal recorded). Each is JSON: { in_time, out_time, status, source }.
 */
export type DaySnapshot = { in_time?: string | null; out_time?: string | null; status?: string | null };

export const parseSnapshot = (value: unknown): DaySnapshot | null => {
  if (!value) return null;
  if (typeof value === 'object') return value as DaySnapshot;
  try {
    const parsed = JSON.parse(String(value));
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
};

/** "2027-01-01 08:12:00" -> "08:12"; "-" when empty. */
export const clockOf = (value?: string | null): string => {
  const match = String(value ?? '').match(/(\d{1,2}:\d{2})/);
  return match ? match[1].padStart(5, '0') : '-';
};

type T = (key: string) => string;

/** "In 08:12 · Out 17:05" -- a day's two clock times. */
export const timesText = (day: DaySnapshot, t: T): string =>
  `${t('attendanceEntry.inShort')} ${clockOf(day.in_time)} · ${t('attendanceEntry.outShort')} ${clockOf(day.out_time)}`;

/**
 * "In 08:12 → 08:00 · Out 17:05 → 17:30" -- only what changed; the status too
 * when it did. Empty when nothing the reader would see changed.
 */
export const changeText = (before: DaySnapshot | null, after: DaySnapshot | null, t: T, statusWord: (s: string) => string): string => {
  if (!before || !after) return '';
  const parts: string[] = [];
  const inA = clockOf(before.in_time);
  const inB = clockOf(after.in_time);
  const outA = clockOf(before.out_time);
  const outB = clockOf(after.out_time);
  if (inA !== inB) parts.push(`${t('attendanceEntry.inShort')} ${inA} → ${inB}`);
  if (outA !== outB) parts.push(`${t('attendanceEntry.outShort')} ${outA} → ${outB}`);
  if ((before.status || '') !== (after.status || '') && after.status) {
    parts.push(`${statusWord(String(before.status || '-'))} → ${statusWord(String(after.status))}`);
  }
  return parts.join(' · ');
};
