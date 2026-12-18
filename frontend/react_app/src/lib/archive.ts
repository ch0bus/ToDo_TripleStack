import {
  addDays,
  formatMonthTitle,
  formatWeekRangeTitle,
  monthBounds,
  parseDateKey,
  startOfWeek,
  toDateKey,
} from "@/lib/calendar";
import type { TagRef } from "@/lib/tags";

export type ArchiveKind = "todos" | "events";
export type ListCollection = "archive" | "open";
export type ArchivePeriod = "week" | "month" | "all" | "custom";

export type ListPathParams = {
  from?: string;
  to?: string;
  period?: Exclude<ArchivePeriod, "custom">;
  day?: string;
  tag?: string;
  priority?: string;
  status?: string;
};

function listQuery(params?: ListPathParams): string {
  const query = new URLSearchParams();
  if (params?.from) query.set("from", params.from);
  if (params?.to) query.set("to", params.to);
  if (params?.period && params.period !== "week") {
    query.set("period", params.period);
  }
  if (params?.day) query.set("day", params.day);
  if (params?.tag) query.set("tag", params.tag);
  if (params?.priority) query.set("priority", params.priority);
  if (params?.status) query.set("status", params.status);
  return query.toString();
}

export function archivePath(
  kind: ArchiveKind,
  params?: ListPathParams,
): string {
  const qs = listQuery(params);
  return qs ? `/archive/${kind}?${qs}` : `/archive/${kind}`;
}

export function openPath(kind: ArchiveKind, params?: ListPathParams): string {
  const qs = listQuery(params);
  return qs ? `/open/${kind}?${qs}` : `/open/${kind}`;
}

export function resolveArchiveRange(
  search: URLSearchParams,
  today = new Date(),
): {
  from: string | null;
  to: string | null;
  period: ArchivePeriod;
  day: Date;
} {
  const anchor = parseDateKey(search.get("day") ?? "") ?? today;
  const from = search.get("from") ?? "";
  const to = search.get("to") ?? "";
  if (from && to && parseDateKey(from) && parseDateKey(to)) {
    const fromDate = parseDateKey(from) ?? anchor;
    const week = weekBounds(fromDate);
    if (from === week.from && to === week.to) {
      return { from, to, period: "week", day: fromDate };
    }
    const month = monthBounds(fromDate);
    if (from === month.from && to === month.to) {
      return { from, to, period: "month", day: fromDate };
    }
    return { from, to, period: "custom", day: fromDate };
  }
  if (search.get("period") === "all") {
    return { from: null, to: null, period: "all", day: anchor };
  }
  if (search.get("period") === "month") {
    const month = monthBounds(anchor);
    return { from: month.from, to: month.to, period: "month", day: anchor };
  }
  const week = weekBounds(anchor);
  return { from: week.from, to: week.to, period: "week", day: anchor };
}

export function weekBounds(day: Date): { from: string; to: string } {
  const start = startOfWeek(day);
  return { from: toDateKey(start), to: toDateKey(addDays(start, 6)) };
}

export function archivePeriodLabel(
  period: ArchivePeriod,
  from: string | null,
  to: string | null,
  day = new Date(),
): string {
  if (period === "all") return "всё время";
  if (period === "month") return formatMonthTitle(day);
  if (period === "week") return formatWeekRangeTitle(startOfWeek(day));
  if (from && to) {
    const start = parseDateKey(from);
    const end = parseDateKey(to);
    if (start && end) {
      return `${start.toLocaleDateString("ru-RU", { day: "numeric", month: "short" })} — ${end.toLocaleDateString("ru-RU", { day: "numeric", month: "short" })}`;
    }
  }
  return "";
}

export function tagCounts(
  rows: { tags?: TagRef[] | null }[],
  limit = 6,
): { name: string; count: number }[] {
  const map = new Map<string, number>();
  for (const row of rows) {
    for (const tag of row.tags ?? []) {
      map.set(tag.tag_name, (map.get(tag.tag_name) ?? 0) + 1);
    }
  }
  return [...map.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "ru"))
    .slice(0, limit)
    .map(([name, count]) => ({ name, count }));
}
