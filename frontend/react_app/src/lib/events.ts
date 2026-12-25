import { dueDateKey, parseDateKey, seriesKey, toDateKey } from "@/lib/calendar";
import { type RecurrenceValue } from "@/lib/recurrence";
import type { TagRef } from "@/lib/tags";

export const DEFAULT_EVENT_COLOR = "#e11d48";

export const EVENT_COLOR_PRESETS = [
  "#e11d48",
  "#f59e0b",
  "#10b981",
  "#3b82f6",
  "#8b5cf6",
  "#64748b",
] as const;

export function nextEventColor(color: string): string {
  const normalized = color.toLowerCase();
  const index = EVENT_COLOR_PRESETS.findIndex(
    (value) => value.toLowerCase() === normalized,
  );
  return EVENT_COLOR_PRESETS[(index + 1) % EVENT_COLOR_PRESETS.length];
}

export interface CalendarEvent {
  id: number;
  title: string;
  description: string;
  start_at: string;
  end_at: string | null;
  all_day: boolean;
  recurrence: RecurrenceValue | string;
  series_id?: string | null;
  color: string;
  tags?: TagRef[];
  attended?: boolean;
  attended_dates?: string[];
  created_at: string;
  updated_at: string;
}

export type EventEntry = {
  event: CalendarEvent;
  dateKey: string;
  occurrenceStartKey: string;
  virtual: boolean;
  attended: boolean;
};

function startOfLocalDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function addDays(date: Date, amount: number): Date {
  const next = new Date(date);
  next.setDate(next.getDate() + amount);
  return next;
}

function spanDays(event: CalendarEvent): number {
  const start = new Date(event.start_at);
  if (Number.isNaN(start.getTime())) return 0;
  if (!event.end_at) return 0;
  const end = new Date(event.end_at);
  if (Number.isNaN(end.getTime())) return 0;
  const a = startOfLocalDay(start);
  const b = startOfLocalDay(end);
  if (b < a) return 0;
  return Math.round((b.getTime() - a.getTime()) / 86_400_000);
}

function pushEntry(map: Map<string, EventEntry[]>, entry: EventEntry) {
  const list = map.get(entry.dateKey) ?? [];
  list.push(entry);
  map.set(entry.dateKey, list);
}

function paintOccurrence(
  map: Map<string, EventEntry[]>,
  event: CalendarEvent,
  occurrenceStart: Date,
  rangeFrom: string,
  rangeTo: string,
) {
  const occurrenceStartKey = toDateKey(occurrenceStart);
  const days = spanDays(event);
  for (let i = 0; i <= days; i += 1) {
    const key = toDateKey(addDays(occurrenceStart, i));
    if (key < rangeFrom || key > rangeTo) continue;
    pushEntry(map, {
      event,
      dateKey: key,
      occurrenceStartKey,
      virtual: false,
      attended: isEventOccurrenceAttended(event, occurrenceStartKey),
    });
  }
}

export function isEventOccurrenceAttended(
  event: CalendarEvent,
  occurrenceStartKey?: string,
): boolean {
  if (typeof event.attended === "boolean") return event.attended;
  const key = occurrenceStartKey ?? dueDateKey(event.start_at);
  if (!key) return false;
  return (event.attended_dates ?? []).includes(key);
}

export function searchEventEntry(event: CalendarEvent): EventEntry {
  const key = dueDateKey(event.start_at) ?? toDateKey(new Date());
  return {
    event,
    dateKey: key,
    occurrenceStartKey: key,
    virtual: false,
    attended: isEventOccurrenceAttended(event, key),
  };
}

function occurrenceStartAt(event: CalendarEvent, occurrenceStartKey: string): Date | null {
  const origin = new Date(event.start_at);
  if (Number.isNaN(origin.getTime())) return null;
  const occ = parseDateKey(occurrenceStartKey);
  if (!occ) return origin;
  return new Date(
    occ.getFullYear(),
    occ.getMonth(),
    occ.getDate(),
    origin.getHours(),
    origin.getMinutes(),
    origin.getSeconds(),
  );
}

export function occurrenceEndAt(
  event: CalendarEvent,
  occurrenceStart: Date,
): Date {
  if (event.all_day) {
    return addDays(
      new Date(
        occurrenceStart.getFullYear(),
        occurrenceStart.getMonth(),
        occurrenceStart.getDate(),
      ),
      1,
    );
  }
  if (event.end_at) {
    const originStart = new Date(event.start_at);
    const originEnd = new Date(event.end_at);
    if (
      !Number.isNaN(originStart.getTime()) &&
      !Number.isNaN(originEnd.getTime()) &&
      originEnd.getTime() > originStart.getTime()
    ) {
      return new Date(
        occurrenceStart.getTime() + (originEnd.getTime() - originStart.getTime()),
      );
    }
  }
  return new Date(occurrenceStart.getTime() + 60 * 60 * 1000);
}

export function isEventOccurrenceMissed(
  event: CalendarEvent,
  occurrenceStartKey: string,
  now = new Date(),
): boolean {
  if (isEventOccurrenceAttended(event, occurrenceStartKey)) return false;
  const todayKey = toDateKey(now);
  if (occurrenceStartKey && occurrenceStartKey < todayKey) return true;
  const start = occurrenceStartAt(event, occurrenceStartKey);
  if (!start) return false;
  return occurrenceEndAt(event, start) <= now;
}

/** Самое раннее закончившееся вхождение без отметки — одно на серию. */
export function lastMissedEventEntries(
  events: CalendarEvent[],
  now = new Date(),
): EventEntry[] {
  const candidates: EventEntry[] = [];
  for (const event of events) {
    const key = dueDateKey(event.start_at);
    if (!key) continue;
    if (isEventOccurrenceAttended(event, key)) continue;
    if (!isEventOccurrenceMissed(event, key, now)) continue;
    candidates.push({
      event,
      dateKey: key,
      occurrenceStartKey: key,
      virtual: false,
      attended: false,
    });
  }
  candidates.sort(
    (a, b) =>
      a.occurrenceStartKey.localeCompare(b.occurrenceStartKey) ||
      a.event.id - b.event.id,
  );
  const seen = new Set<string>();
  const list: EventEntry[] = [];
  for (const entry of candidates) {
    const id = seriesKey(entry.event);
    if (seen.has(id)) continue;
    seen.add(id);
    list.push(entry);
  }
  return list;
}

/** Одна строка на серию: ближайшее неотмеченное вхождение от fromKey. */
export function inboxEventEntries(
  events: CalendarEvent[],
  fromKey: string,
): EventEntry[] {
  const byDay = groupEventsForRange(events, fromKey, "9999-12-31");
  return uniqueOpenEventsInRange(byDay, fromKey, "9999-12-31", fromKey);
}

/** Ближайшее неотмеченное вхождение от fromKey; отмеченная серия не пропадает целиком. */
export function inboxOpenEventEntries(
  events: CalendarEvent[],
  fromKey: string,
): EventEntry[] {
  return inboxEventEntries(events, fromKey);
}

/** События на каждый день видимого окна. Повтор — отдельные строки. */
export function groupEventsForRange(
  events: CalendarEvent[],
  rangeFrom: string,
  rangeTo: string,
): Map<string, EventEntry[]> {
  const map = new Map<string, EventEntry[]>();

  for (const event of events) {
    const start = new Date(event.start_at);
    if (Number.isNaN(start.getTime())) continue;
    paintOccurrence(map, event, start, rangeFrom, rangeTo);
  }

  return map;
}

export function uniqueEventEntries(entries: EventEntry[]): EventEntry[] {
  const seen = new Set<string>();
  const list: EventEntry[] = [];
  for (const entry of entries) {
    const id = `${entry.event.id}-${entry.occurrenceStartKey}`;
    if (seen.has(id)) continue;
    seen.add(id);
    list.push(entry);
  }
  return list.sort((a, b) => a.event.start_at.localeCompare(b.event.start_at));
}

/** Уникальные события диапазона: одна строка на серию, первое вхождение. */
export function uniqueEventsInRange(
  byDay: Map<string, EventEntry[]>,
  rangeFrom: string,
  rangeTo: string,
): EventEntry[] {
  const seen = new Set<string>();
  const list: EventEntry[] = [];
  const keys = [...byDay.keys()].sort();
  for (const key of keys) {
    if (key < rangeFrom || key > rangeTo) continue;
    for (const entry of uniqueEventEntries(byDay.get(key) ?? [])) {
      const id = seriesKey(entry.event);
      if (seen.has(id)) continue;
      seen.add(id);
      list.push(entry);
    }
  }
  return list;
}

/** Как uniqueEventsInRange, но пропускает отмеченные вхождения — серия остаётся. */
export function uniqueOpenEventsInRange(
  byDay: Map<string, EventEntry[]>,
  rangeFrom: string,
  rangeTo: string,
  preferFrom = rangeFrom,
): EventEntry[] {
  const seen = new Set<string>();
  const list: EventEntry[] = [];
  const keys = [...byDay.keys()].sort();
  const minKey = preferFrom > rangeFrom ? preferFrom : rangeFrom;
  for (const key of keys) {
    if (key < minKey || key > rangeTo) continue;
    for (const entry of uniqueEventEntries(byDay.get(key) ?? [])) {
      const id = seriesKey(entry.event);
      if (entry.attended || seen.has(id)) continue;
      seen.add(id);
      list.push(entry);
    }
  }
  for (const key of keys) {
    if (key < rangeFrom || key > rangeTo) continue;
    for (const entry of uniqueEventEntries(byDay.get(key) ?? [])) {
      const id = seriesKey(entry.event);
      if (entry.attended || seen.has(id)) continue;
      seen.add(id);
      list.push(entry);
    }
  }
  return list;
}

/** События диапазона с флагом посещения; без дат — все. */
export function eventEntriesInRange(
  events: CalendarEvent[],
  rangeFrom?: string | null,
  rangeTo?: string | null,
): EventEntry[] {
  const list: EventEntry[] = [];
  for (const event of events) {
    const key = dueDateKey(event.start_at);
    if (!key) continue;
    if (rangeFrom && key < rangeFrom) continue;
    if (rangeTo && key > rangeTo) continue;
    list.push({
      event,
      dateKey: key,
      occurrenceStartKey: key,
      virtual: false,
      attended: isEventOccurrenceAttended(event, key),
    });
  }
  return list;
}

/** Открытые события (без «Был»); без дат — все. */
export function openEventEntries(
  events: CalendarEvent[],
  rangeFrom?: string | null,
  rangeTo?: string | null,
): EventEntry[] {
  const list: EventEntry[] = [];
  for (const event of events) {
    const key = dueDateKey(event.start_at);
    if (!key) continue;
    if (isEventOccurrenceAttended(event, key)) continue;
    if (rangeFrom && key < rangeFrom) continue;
    if (rangeTo && key > rangeTo) continue;
    list.push({
      event,
      dateKey: key,
      occurrenceStartKey: key,
      virtual: false,
      attended: false,
    });
  }
  return list;
}

/** Отмеченные экземпляры; без дат — все. Новые сверху. */
export function attendedEventEntries(
  events: CalendarEvent[],
  rangeFrom?: string | null,
  rangeTo?: string | null,
): EventEntry[] {
  const list: EventEntry[] = [];
  for (const event of events) {
    const key = dueDateKey(event.start_at);
    if (!key) continue;
    if (!isEventOccurrenceAttended(event, key)) continue;
    if (rangeFrom && key < rangeFrom) continue;
    if (rangeTo && key > rangeTo) continue;
    list.push({
      event,
      dateKey: key,
      occurrenceStartKey: key,
      virtual: false,
      attended: true,
    });
  }
  return list.sort(
    (a, b) =>
      b.occurrenceStartKey.localeCompare(a.occurrenceStartKey) ||
      a.event.id - b.event.id,
  );
}

/** Законченные экземпляры без отметки в окне (пустое окно — до сегодня). */
export function missedEventEntriesInRange(
  events: CalendarEvent[],
  rangeFrom: string | null,
  rangeTo: string | null,
  now = new Date(),
): EventEntry[] {
  const list: EventEntry[] = [];
  const toKey = rangeTo ?? toDateKey(now);
  for (const event of events) {
    const key = dueDateKey(event.start_at);
    if (!key) continue;
    if (rangeFrom && key < rangeFrom) continue;
    if (key > toKey) continue;
    if (
      !isEventOccurrenceAttended(event, key) &&
      isEventOccurrenceMissed(event, key, now)
    ) {
      list.push({
        event,
        dateKey: key,
        occurrenceStartKey: key,
        virtual: false,
        attended: false,
      });
    }
  }
  return list;
}

export const EVENT_SORTS = ["start", "new", "title"] as const;
export type EventSort = (typeof EVENT_SORTS)[number];

export const EVENT_SORT_OPTIONS: { value: EventSort; label: string }[] = [
  { value: "start", label: "По времени" },
  { value: "new", label: "Новые сверху" },
  { value: "title", label: "По названию" },
];

export function parseEventSort(
  value: string | null | undefined,
  fallback: EventSort = "start",
): EventSort {
  if (value && (EVENT_SORTS as readonly string[]).includes(value)) {
    return value as EventSort;
  }
  return fallback;
}

function occurrenceTime(entry: EventEntry): number {
  const date = parseDateKey(entry.occurrenceStartKey);
  if (!date) {
    const start = new Date(entry.event.start_at);
    return Number.isNaN(start.getTime()) ? 0 : start.getTime();
  }
  if (entry.event.all_day) return date.getTime();
  const start = new Date(entry.event.start_at);
  if (Number.isNaN(start.getTime())) return date.getTime();
  return new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate(),
    start.getHours(),
    start.getMinutes(),
    start.getSeconds(),
  ).getTime();
}

export function filterEventsByColor(
  entries: EventEntry[],
  color: string | null | undefined,
): EventEntry[] {
  if (!color) return entries;
  return entries.filter((entry) => entry.event.color === color);
}

export const EVENT_ATTN_VALUES = ["open", "attended", "missed", "all"] as const;
export type EventAttn = (typeof EVENT_ATTN_VALUES)[number];

export function parseEventAttn(
  value: string | null | undefined,
): EventAttn | undefined {
  if (value && (EVENT_ATTN_VALUES as readonly string[]).includes(value)) {
    return value as EventAttn;
  }
  return undefined;
}

export function filterEventsByAttendance(
  entries: EventEntry[],
  attn: EventAttn | undefined,
): EventEntry[] {
  if (attn === "open") return entries.filter((entry) => !entry.attended);
  if (attn === "attended") return entries.filter((entry) => entry.attended);
  if (attn === "missed") {
    return entries.filter(
      (entry) =>
        !entry.attended &&
        isEventOccurrenceMissed(entry.event, entry.occurrenceStartKey),
    );
  }
  return entries;
}

/** Блок дня: сначала без отметки, отмеченные ниже. */
export function sortDayEventEntries(entries: EventEntry[]): EventEntry[] {
  return [...entries].sort((a, b) => {
    if (a.attended !== b.attended) return a.attended ? 1 : -1;
    return occurrenceTime(a) - occurrenceTime(b) || a.event.id - b.event.id;
  });
}

export function sortArchiveEventEntries(
  entries: EventEntry[],
  sort: EventSort,
): EventEntry[] {
  if (sort === "new") {
    return [...entries].sort(
      (a, b) =>
        b.occurrenceStartKey.localeCompare(a.occurrenceStartKey) ||
        a.event.id - b.event.id,
    );
  }
  return sortEventEntries(entries, sort);
}

export function sortEventEntries(
  entries: EventEntry[],
  sort: EventSort,
): EventEntry[] {
  return [...entries].sort((a, b) => {
    if (sort === "new") {
      return (
        b.event.created_at.localeCompare(a.event.created_at) ||
        a.event.id - b.event.id
      );
    }
    if (sort === "title") {
      return (
        a.event.title.localeCompare(b.event.title, "ru") ||
        occurrenceTime(a) - occurrenceTime(b)
      );
    }
    return occurrenceTime(a) - occurrenceTime(b) || a.event.id - b.event.id;
  });
}

export function eventColorsInList(entries: EventEntry[]): string[] {
  const seen = new Set<string>();
  const colors: string[] = [];
  for (const preset of EVENT_COLOR_PRESETS) {
    seen.add(preset);
    colors.push(preset);
  }
  for (const entry of entries) {
    const color = entry.event.color || DEFAULT_EVENT_COLOR;
    if (seen.has(color)) continue;
    seen.add(color);
    colors.push(color);
  }
  return colors;
}

export function formatEventWhen(event: CalendarEvent): string {
  const start = new Date(event.start_at);
  if (Number.isNaN(start.getTime())) return "";
  if (event.all_day) {
    if (!event.end_at) return "весь день";
    const end = new Date(event.end_at);
    if (Number.isNaN(end.getTime())) return "весь день";
    const startKey = toDateKey(start);
    const endKey = toDateKey(end);
    if (startKey === endKey) return "весь день";
    return `${start.toLocaleDateString("ru-RU", { day: "numeric", month: "short" })} — ${end.toLocaleDateString("ru-RU", { day: "numeric", month: "short" })}`;
  }
  const startTime = start.toLocaleTimeString("ru-RU", {
    hour: "2-digit",
    minute: "2-digit",
  });
  if (!event.end_at) return startTime;
  const end = new Date(event.end_at);
  if (Number.isNaN(end.getTime())) return startTime;
  const endTime = end.toLocaleTimeString("ru-RU", {
    hour: "2-digit",
    minute: "2-digit",
  });
  if (toDateKey(start) === toDateKey(end)) return `${startTime}–${endTime}`;
  return `${startTime} — ${end.toLocaleDateString("ru-RU", { day: "numeric", month: "short" })} ${endTime}`;
}

export function formatEventEntryWhen(
  entry: EventEntry,
  includeDate = false,
): string {
  const when = formatEventWhen(entry.event);
  if (!includeDate) return when;
  const date = parseDateKey(entry.dateKey);
  if (!date) return when;
  const label = date.toLocaleDateString("ru-RU", {
    day: "numeric",
    month: "short",
  });
  return when ? `${label} · ${when}` : label;
}
