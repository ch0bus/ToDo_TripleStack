import type { TodoRow } from "@/components/TodoList";
import { sortCalendarEntries, type CalendarEntry } from "@/lib/calendar";

export const TODO_SORTS = ["new", "created", "due", "priority"] as const;
export type TodoSort = (typeof TODO_SORTS)[number];

export const TODO_SORT_OPTIONS: { value: TodoSort; label: string }[] = [
  { value: "new", label: "Новые сверху" },
  { value: "created", label: "Старые сверху" },
  { value: "due", label: "По сроку" },
  { value: "priority", label: "По приоритету" },
];

const PRIORITY_RANK: Record<string, number> = {
  critical: 0,
  high: 1,
  medium: 2,
  low: 3,
};

export function parseTodoSort(
  value: string | null | undefined,
  fallback: TodoSort,
): TodoSort {
  if (value && (TODO_SORTS as readonly string[]).includes(value)) {
    return value as TodoSort;
  }
  return fallback;
}

function createdTime(todo: TodoRow): number {
  return todo.created_at ? new Date(todo.created_at).getTime() : 0;
}

function dueTime(todo: TodoRow): number | null {
  if (!todo.due_date) return null;
  const time = new Date(todo.due_date).getTime();
  return Number.isNaN(time) ? null : time;
}

function compareCreatedDesc(a: TodoRow, b: TodoRow): number {
    return createdTime(b) - createdTime(a) || a.id - b.id;
}

export function sortTodosCompleted(todos: TodoRow[]): TodoRow[] {
  return [...todos].sort((a, b) => {
    const aDone = a.completed_at ? new Date(a.completed_at).getTime() : 0;
    const bDone = b.completed_at ? new Date(b.completed_at).getTime() : 0;
    return bDone - aDone || compareCreatedDesc(a, b);
  });
}

export function sortArchiveTodos(todos: TodoRow[], sort: TodoSort): TodoRow[] {
  if (sort === "new") return sortTodosCompleted(todos);
  if (sort === "created") {
    return [...todos].sort((a, b) => {
      const aDone = a.completed_at ? new Date(a.completed_at).getTime() : 0;
      const bDone = b.completed_at ? new Date(b.completed_at).getTime() : 0;
      return aDone - bDone || a.id - b.id;
    });
  }
  return sortTodos(todos, sort);
}

/** Блок дня: открытые сверху, закрытые снизу по дате завершения. */
export function sortInboxDayTodos(todos: TodoRow[]): TodoRow[] {
  const open: TodoRow[] = [];
  const done: TodoRow[] = [];
  for (const todo of todos) {
    if (todo.status === "done") done.push(todo);
    else open.push(todo);
  }
  return [...open, ...sortTodosCompleted(done)];
}

export function sortInboxDayEntries(entries: CalendarEntry[]): CalendarEntry[] {
  const open: CalendarEntry[] = [];
  const done: CalendarEntry[] = [];
  for (const entry of entries) {
    if (entry.todo.status === "done") done.push(entry);
    else open.push(entry);
  }
  return [...sortCalendarEntries(open), ...sortCalendarEntries(done)];
}

export function sortTodos(todos: TodoRow[], sort: TodoSort): TodoRow[] {
  return [...todos].sort((a, b) => {
    if (sort === "created") {
      return createdTime(a) - createdTime(b) || a.id - b.id;
    }
    if (sort === "due") {
      const aDue = dueTime(a);
      const bDue = dueTime(b);
      if (aDue === null && bDue === null) return compareCreatedDesc(a, b);
      if (aDue === null) return 1;
      if (bDue === null) return -1;
      return aDue - bDue || compareCreatedDesc(a, b);
    }
    if (sort === "priority") {
      const aRank = PRIORITY_RANK[a.priority] ?? 4;
      const bRank = PRIORITY_RANK[b.priority] ?? 4;
      return aRank - bRank || compareCreatedDesc(a, b);
    }
    return compareCreatedDesc(a, b);
  });
}
