import type { TodoRow } from "@/components/TodoList";
import {
  addDays,
  parseDateKey,
  startOfWeek,
  toDateKey,
} from "@/lib/calendar";
import type { DayNote } from "@/lib/dayNotes";
import type { CalendarEvent } from "@/lib/events";

const AUTH_USERNAME_KEY = "todo_auth_username";
const AUTH_ACCESS_KEY = "todo_access_token";

export type InboxPayload = {
  todos: TodoRow[];
  events: CalendarEvent[];
  todo_total: number;
  event_total: number;
  todo_done_total: number;
  todo_done_in_range: number;
  event_attended_total: number;
  event_attended_in_range: number;
};

export type InboxSnapshot = {
  inbox: InboxPayload;
  notes: DayNote[];
};

type InboxCacheKey = {
  from: string;
  to: string;
  priority?: string;
  tag?: string;
  user?: string | null;
};

const PREFIX = "haloday_inbox_v1:";

function storageKey(key: InboxCacheKey): string | null {
  const user =
    key.user ??
    (typeof window === "undefined" ? null : localStorage.getItem(AUTH_USERNAME_KEY));
  if (!user) return null;
  return [
    PREFIX,
    user,
    key.from,
    key.to,
    key.priority ?? "",
    key.tag ?? "",
  ].join(":");
}

function isInboxPayload(value: unknown): value is InboxPayload {
  if (!value || typeof value !== "object") return false;
  const row = value as InboxPayload;
  return Array.isArray(row.todos) && Array.isArray(row.events);
}

function isSnapshot(value: unknown): value is InboxSnapshot {
  if (!value || typeof value !== "object") return false;
  const row = value as InboxSnapshot;
  return isInboxPayload(row.inbox) && Array.isArray(row.notes);
}

export function readInboxCache(key: InboxCacheKey): InboxSnapshot | null {
  if (typeof window === "undefined") return null;
  const id = storageKey(key);
  if (!id) return null;
  try {
    const raw = localStorage.getItem(id);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    return isSnapshot(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function writeInboxCache(key: InboxCacheKey, snapshot: InboxSnapshot): void {
  if (typeof window === "undefined") return;
  const id = storageKey(key);
  if (!id) return;
  try {
    localStorage.setItem(id, JSON.stringify(snapshot));
  } catch {
    /* quota / private mode */
  }
}

export function clearInboxCache(): void {
  if (typeof window === "undefined") return;
  const drop: string[] = [];
  for (let i = 0; i < localStorage.length; i += 1) {
    const id = localStorage.key(i);
    if (id?.startsWith(PREFIX)) drop.push(id);
  }
  for (const id of drop) localStorage.removeItem(id);
}

/** Кэш текущей недели из URL — для первого кадра без скелетона. */
export function bootInboxCache(): InboxSnapshot | null {
  if (typeof window === "undefined") return null;
  if (!localStorage.getItem(AUTH_ACCESS_KEY)) return null;
  const params = new URLSearchParams(window.location.search);
  const today = new Date();
  const selected = parseDateKey(params.get("day") ?? "") ?? today;
  const weekStart = startOfWeek(selected);
  return readInboxCache({
    from: toDateKey(weekStart),
    to: toDateKey(addDays(weekStart, 6)),
    priority: params.get("priority") ?? undefined,
    tag: params.get("tag") ?? undefined,
  });
}
