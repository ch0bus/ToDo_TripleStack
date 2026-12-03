import type { TodoRow } from "@/components/TodoList";
import { nextTodoOccurrenceKey, parseDateKey, toDateKey } from "@/lib/calendar";
import {
  formatEventWhen,
  isEventOccurrenceAttended,
  isEventOccurrenceMissed,
  type EventEntry,
} from "@/lib/events";
import { getRecurrenceFact } from "@/lib/recurrence";
import {
  formatClock,
  formatDateCompact,
  formatDateStamp,
  getCalendarDayDiff,
  isOverdue,
  pluralRu,
} from "@/lib/utils";

export type TileWhenMode = "day" | "list" | "archive";

export type TileWhen = {
  datetime: string;
  facts: string[];
  headerLeft: string;
  headerRight: string;
  headerRightShort: string;
  created: string;
  createdTitle: string;
  overdue: boolean;
};

export function previewDescription(text?: string | null): {
  text: string;
  empty: boolean;
} {
  const trimmed = (text ?? "").replace(/\s+/g, " ").trim();
  if (!trimmed) return { text: "Нет описания", empty: true };
  return { text: trimmed, empty: false };
}

function urgencyLabel(
  value: string | Date,
  {
    allowOverdue,
    skipToday,
    done,
    now = new Date(),
    overdueWord = "просрочено",
  }: {
    allowOverdue: boolean;
    skipToday: boolean;
    done: boolean;
    now?: Date;
    overdueWord?: "просрочено" | "пропущено";
  },
): { full: string; short: string } {
  if (done) return { full: "", short: "" };
  const diff =
    value instanceof Date
      ? Math.round(
          (new Date(
            value.getFullYear(),
            value.getMonth(),
            value.getDate(),
          ).getTime() -
            new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()) /
            86_400_000,
        )
      : getCalendarDayDiff(value, now);
  if (diff === null) return { full: "", short: "" };
  if (diff < 0) {
    if (!allowOverdue) return { full: "", short: "" };
    const n = Math.abs(diff);
    return {
      full: `${overdueWord} ${n} ${pluralRu(n, "день", "дня", "дней")}`,
      short: `${overdueWord} ${n} дн.`,
    };
  }
  if (diff === 0) {
    if (allowOverdue && overdueWord === "пропущено") {
      return { full: "пропущено", short: "пропущено" };
    }
    const text = skipToday ? "" : "сегодня";
    return { full: text, short: text };
  }
  if (diff === 1) return { full: "завтра", short: "завтра" };
  return {
    full: `через ${diff} ${pluralRu(diff, "день", "дня", "дней")}`,
    short: `через ${diff} дн.`,
  };
}

function compactDay(iso: string | Date): string {
  return formatDateCompact(iso).replace(/\./g, "");
}

function withClock(iso: string): string {
  const day = compactDay(iso);
  const clock = formatClock(iso);
  return clock ? `${day}, ${clock}` : day;
}

function createdLabel(iso?: string | null): { created: string; createdTitle: string } {
  if (!iso) return { created: "", createdTitle: "" };
  return {
    created: `создано ${compactDay(iso)}`,
    createdTitle: formatDateStamp(iso),
  };
}

function closedVsDue(todo: TodoRow): { lateDays: number | null; overdue: boolean } {
  if (!todo.due_date || !todo.completed_at) {
    return { lateDays: null, overdue: false };
  }
  const completed = new Date(todo.completed_at);
  if (Number.isNaN(completed.getTime())) {
    return { lateDays: null, overdue: false };
  }
  const diff = getCalendarDayDiff(todo.due_date, completed);
  if (diff === null) return { lateDays: null, overdue: false };
  return { lateDays: -diff, overdue: diff < 0 };
}

export function todoArchiveLifetime(todo: TodoRow): string {
  if (!todo.created_at || !todo.completed_at) return "";
  const created = new Date(todo.created_at);
  if (Number.isNaN(created.getTime())) return "";
  const days = getCalendarDayDiff(todo.completed_at, created);
  if (days === null) return "";
  if (days <= 0) return "в день создания";
  return `${days} ${pluralRu(days, "день", "дня", "дней")} с создания`;
}

function subtaskFact(todo: TodoRow): string {
  const subTotal = todo.subtasks_summary?.total ?? 0;
  const subDone = todo.subtasks_summary?.done ?? 0;
  return subTotal > 0 ? `${subDone}/${subTotal}` : "";
}

function applyClock(sourceIso: string, dateKey: string): Date | null {
  const day = parseDateKey(dateKey);
  if (!day) return null;
  const src = new Date(sourceIso);
  if (!Number.isNaN(src.getTime())) {
    day.setHours(src.getHours(), src.getMinutes(), src.getSeconds(), 0);
  }
  return day;
}

function formatDayTime(date: Date): string {
  const day = compactDay(date);
  if (date.getHours() === 0 && date.getMinutes() === 0) return day;
  const clock = date.toLocaleTimeString("ru-RU", {
    hour: "2-digit",
    minute: "2-digit",
  });
  return `${day}, ${clock}`;
}

function todoWhenLine(
  todo: TodoRow,
  mode: TileWhenMode,
  occurrenceKey?: string | null,
): {
  datetime: string;
  facts: string[];
} {
  const facts: string[] = [];
  const subs = subtaskFact(todo);
  if (mode === "archive") {
    const datetime = todo.completed_at
      ? `закрыто ${withClock(todo.completed_at)}`
      : "без даты";
    if (todo.due_date) facts.push(`срок ${compactDay(todo.due_date)}`);
    if (subs) facts.push(subs);
    return { datetime, facts };
  }

  const calendar = todo.event_date || todo.due_date;
  const whenKey =
    occurrenceKey ||
    (calendar
      ? nextTodoOccurrenceKey(todo, toDateKey(new Date())) ||
        compactDayKey(calendar)
      : null);
  const datetime =
    whenKey && calendar
      ? formatDayTime(applyClock(calendar, whenKey) ?? parseDateKey(whenKey) ?? new Date())
      : calendar
        ? withClock(calendar)
        : "без даты";
  if (todo.event_date && todo.due_date) {
    const onCalendar = compactDay(todo.event_date);
    const due = compactDay(todo.due_date);
    if (onCalendar !== due) facts.push(`срок ${due}`);
  }
  if (subs) facts.push(subs);
  return { datetime, facts };
}

function compactDayKey(iso?: string | null): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return toDateKey(date);
}

export function todoTileWhen(
  todo: TodoRow,
  mode: TileWhenMode,
  occurrenceKey?: string | null,
): TileWhen {
  const created = createdLabel(todo.created_at);
  const headerLeft = [
    getRecurrenceFact(todo.recurrence),
    mode === "archive" ? todoArchiveLifetime(todo) : "",
  ]
    .filter(Boolean)
    .join(" · ");

  if (mode === "archive") {
    const { lateDays, overdue } = closedVsDue(todo);
    const vsDue =
      lateDays === null
        ? ""
        : lateDays === 0
          ? "вовремя"
          : lateDays > 0
            ? `+${lateDays} дн.`
            : `−${Math.abs(lateDays)} дн.`;
    return {
      ...todoWhenLine(todo, mode),
      headerLeft,
      headerRight: vsDue,
      headerRightShort: vsDue,
      overdue,
      ...created,
    };
  }

  const done = todo.status === "done";
  const overdue = isOverdue(todo.due_date, todo.status);
  const todayKey = toDateKey(new Date());
  const upcoming = nextTodoOccurrenceKey(todo, todayKey);
  const whenKey =
    occurrenceKey || upcoming || compactDayKey(todo.due_date || todo.event_date);
  if (done) {
    const doneDay = todo.completed_at
      ? compactDay(todo.completed_at)
      : whenKey
        ? compactDay(whenKey)
        : "";
    return {
      ...todoWhenLine(todo, mode, whenKey),
      headerLeft,
      headerRight: doneDay ? `выполнено ${doneDay}` : "",
      headerRightShort: doneDay,
      overdue: false,
      ...created,
    };
  }
  const allowOverdue = Boolean(
    todo.due_date &&
      (occurrenceKey ? occurrenceKey < todayKey && !upcoming : !upcoming),
  );
  const urgency = whenKey
    ? urgencyLabel(whenKey, {
        allowOverdue,
        skipToday: mode === "day",
        done: false,
      })
    : { full: "", short: "" };
  return {
    ...todoWhenLine(todo, mode, whenKey),
    headerLeft,
    headerRight: urgency.full,
    headerRightShort: urgency.short,
    overdue,
    ...created,
  };
}

function eventDateTime(entry: EventEntry): string {
  const day =
    parseDateKey(entry.occurrenceStartKey) ?? parseDateKey(entry.dateKey);
  const dateLabel = day ? compactDay(day) : "";
  const when = formatEventWhen(entry.event);
  if (dateLabel && when) return `${dateLabel}, ${when}`;
  return dateLabel || when || "без даты";
}

export function eventTileWhen(entry: EventEntry, mode: TileWhenMode): TileWhen {
  const { event } = entry;
  const created = createdLabel(event.created_at);
  const day =
    parseDateKey(entry.occurrenceStartKey) ?? parseDateKey(entry.dateKey);
  const attended =
    entry.attended ||
    isEventOccurrenceAttended(event, entry.occurrenceStartKey);
  const missed = isEventOccurrenceMissed(event, entry.occurrenceStartKey);
  const headerLeft =
    entry.virtual && (!event.recurrence || event.recurrence === "never")
      ? "повтор"
      : getRecurrenceFact(event.recurrence);
  if (attended) {
    const doneDay = compactDay(entry.occurrenceStartKey);
    return {
      datetime: eventDateTime(entry),
      facts: [],
      headerLeft,
      headerRight: `был ${doneDay}`,
      headerRightShort: doneDay,
      overdue: false,
      ...created,
    };
  }
  const urgency = day
    ? urgencyLabel(day, {
        allowOverdue: missed,
        skipToday: mode === "day" && !missed,
        done: false,
        overdueWord: missed ? "пропущено" : "просрочено",
      })
    : { full: "", short: "" };
  return {
    datetime: eventDateTime(entry),
    facts: [],
    headerLeft,
    headerRight: urgency.full,
    headerRightShort: urgency.short,
    overdue: missed,
    ...created,
  };
}
