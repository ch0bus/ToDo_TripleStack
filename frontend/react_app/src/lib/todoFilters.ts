import type { TodoRow } from "@/components/TodoList";
import {
  dueDateKey,
  seriesKey,
  todoOccurrenceKeys,
  todoOccursInRange,
  todoOccursOnKey,
  toDateKey,
} from "@/lib/calendar";
import { getCalendarDayDiff, isOverdue as isDuePast } from "@/lib/utils";

export function isOverdue(todo: TodoRow, now = new Date()): boolean {
  return isDuePast(todo.due_date, todo.status, now);
}

export function isDueOnDay(todo: TodoRow, day: Date): boolean {
  if (!todo.due_date) return false;
  return getCalendarDayDiff(todo.due_date, day) === 0;
}

export function isEventOnDay(todo: TodoRow, day: Date): boolean {
  if (!todo.event_date) return false;
  return getCalendarDayDiff(todo.event_date, day) === 0;
}

export function isDueToday(todo: TodoRow, now = new Date()): boolean {
  return isDueOnDay(todo, now);
}

export function isEventToday(todo: TodoRow, now = new Date()): boolean {
  return isEventOnDay(todo, now);
}

export function inboxTodosForDay(todos: TodoRow[], day: Date): TodoRow[] {
  const key = toDateKey(day);
  return todos.filter((todo) => todoOccursOnKey(todo, key));
}

export type InboxScope = "week" | "all";

export function parseInboxScope(value: string | null | undefined): InboxScope {
  return value === "all" ? "all" : "week";
}

export function todoInDateRange(
  todo: TodoRow,
  rangeFrom: string,
  rangeTo: string,
): boolean {
  return todoOccursInRange(todo, rangeFrom, rangeTo);
}

export function inboxBusyDayKeys(
  todos: TodoRow[],
  rangeFrom: string,
  rangeTo: string,
): Set<string> {
  const keys = new Set<string>();
  for (const todo of todos) {
    for (const key of todoOccurrenceKeys(todo)) {
      if (key >= rangeFrom && key <= rangeTo) keys.add(key);
    }
  }
  return keys;
}

/** День (включая done) забирает свои строки; просрочено — только открытые не из дня. */
export function groupInboxTodos(
  todos: TodoRow[],
  selectedDay: Date,
  now = new Date(),
) {
  const today: TodoRow[] = [];
  const overdue: TodoRow[] = [];
  const rest: TodoRow[] = [];

  const selectedKey = toDateKey(selectedDay);
  for (const todo of todos) {
    if (todoOccursOnKey(todo, selectedKey)) {
      today.push(todo);
      continue;
    }
    if (todo.status !== "done" && isOverdue(todo, now)) {
      overdue.push(todo);
      continue;
    }
    rest.push(todo);
  }

  overdue.sort((a, b) => (a.due_date || "").localeCompare(b.due_date || ""));
  return {
    today,
    overdue: uniqueOpenTodosBySeries(overdue),
    rest,
  };
}

/** Одна открытая строка на серию — ближайшая по дате. */
export function uniqueOpenTodosBySeries(todos: TodoRow[]): TodoRow[] {
  const dated = [...todos].sort((a, b) => {
    const ak = todoOccurrenceKeys(a)[0] ?? "9999-99-99";
    const bk = todoOccurrenceKeys(b)[0] ?? "9999-99-99";
    return ak.localeCompare(bk) || a.id - b.id;
  });
  const seen = new Set<string>();
  const list: TodoRow[] = [];
  for (const todo of dated) {
    const key = seriesKey(todo);
    if (seen.has(key)) continue;
    seen.add(key);
    list.push(todo);
  }
  return list;
}

export function hasActiveFilters(params: {
  priority?: string;
  tag?: string;
}): boolean {
  return Boolean(params.priority || params.tag);
}

export function isCompletedLate(todo: TodoRow): boolean {
  if (todo.status !== "done" || !todo.due_date || !todo.completed_at) {
    return false;
  }
  return new Date(todo.completed_at).getTime() > new Date(todo.due_date).getTime();
}

export function todoCompletedInRange(
  todo: TodoRow,
  rangeFrom?: string | null,
  rangeTo?: string | null,
): boolean {
  if (todo.status !== "done" || !todo.completed_at) return false;
  if (!rangeFrom || !rangeTo) return true;
  const key = dueDateKey(todo.completed_at);
  if (!key) return false;
  return key >= rangeFrom && key <= rangeTo;
}
