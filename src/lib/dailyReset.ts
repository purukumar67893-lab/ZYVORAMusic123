export const FIXED_DAILY_AI_LIMIT = 15;
export const DEFAULT_CONFIGURED_TIMEZONE = 'America/Los_Angeles';

export interface ZonedDateParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

export function isValidIanaTimeZone(tz: string): boolean {
  try {
    Intl.DateTimeFormat('en-US', { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

export function getZonedParts(epochMs: number, timeZone: string): ZonedDateParts {
  const fmt = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  });
  const map: Record<string, string> = {};
  for (const part of fmt.formatToParts(new Date(epochMs))) {
    if (part.type !== 'literal') {
      map[part.type] = part.value;
    }
  }
  return {
    year: Number(map.year),
    month: Number(map.month),
    day: Number(map.day),
    hour: Number(map.hour),
    minute: Number(map.minute),
    second: Number(map.second),
  };
}

function getTzOffsetMs(epochMs: number, timeZone: string): number {
  const p = getZonedParts(epochMs, timeZone);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return asUtc - epochMs;
}

export interface DailyPeriodWindow {
  periodKey: string;
  nextResetAtMs: number;
  timeZone: string;
}

export function getDailyPeriodWindow(nowMs: number, rawTimeZone: string): DailyPeriodWindow {
  const timeZone = isValidIanaTimeZone(rawTimeZone) ? rawTimeZone : DEFAULT_CONFIGURED_TIMEZONE;
  const p = getZonedParts(nowMs, timeZone);
  const periodKey = `${String(p.year).padStart(4, '0')}-${String(p.month).padStart(2, '0')}-${String(p.day).padStart(2, '0')}`;

  // Target 00:00:00 of the next calendar day in the configured timezone
  const targetWallUtc = Date.UTC(p.year, p.month - 1, p.day + 1, 0, 0, 0);
  const offset1 = getTzOffsetMs(targetWallUtc, timeZone);
  let candidate = targetWallUtc - offset1;
  const offset2 = getTzOffsetMs(candidate, timeZone);
  candidate = targetWallUtc - offset2;

  // Guard against exact millisecond boundary
  if (candidate <= nowMs) {
    const nextWallUtc = Date.UTC(p.year, p.month - 1, p.day + 2, 0, 0, 0);
    const nextOff = getTzOffsetMs(nextWallUtc, timeZone);
    candidate = nextWallUtc - nextOff;
  }

  return {
    periodKey,
    nextResetAtMs: candidate,
    timeZone,
  };
}

export function formatCountdownHms(remainingMs: number): string {
  const clamped = Math.max(0, Math.floor(remainingMs / 1000));
  const hrs = Math.floor(clamped / 3600);
  const mins = Math.floor((clamped % 3600) / 60);
  const secs = clamped % 60;
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatResetTimestamp(epochMs: number, timeZone: string): string {
  try {
    return new Intl.DateTimeFormat('en-US', {
      timeZone,
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      timeZoneName: 'short',
    }).format(new Date(epochMs));
  } catch {
    return new Date(epochMs).toISOString();
  }
}
