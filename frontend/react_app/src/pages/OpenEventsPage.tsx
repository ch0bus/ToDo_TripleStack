import { useEffect, useMemo, useState } from "react";
import { useLocation, useSearchParams } from "react-router-dom";

import { ArchiveTagFilter, OpenEventAttnFilter } from "@/components/ArchiveFilters";
import { ArchiveShell } from "@/components/ArchiveShell";
import { EventFilterBar } from "@/components/EventFilterBar";
import { EventList } from "@/components/EventList";
import { ListPager } from "@/components/ListPager";
import { SortBar } from "@/components/SortBar";
import { useAppShell } from "@/contexts/AppShellContext";
import { apiFetch } from "@/lib/api";
import { resolveArchiveRange } from "@/lib/archive";
import {
  EVENT_SORT_OPTIONS,
  eventColorsInList,
  eventEntriesInRange,
  filterEventsByColor,
  missedEventEntriesInRange,
  parseEventSort,
  sortEventEntries,
  type CalendarEvent,
  type EventEntry,
} from "@/lib/events";
import {
  matchesArchiveQuery,
  pageSlice,
  parsePage,
  parsePageSize,
} from "@/lib/listPage";
import { backFromState } from "@/lib/nav";
import {
  useHiddenSystemTags,
  visibleTagOptions,
  type TagOption,
} from "@/lib/tags";

function eventMatchesTag(entry: EventEntry, tag: string): boolean {
  if (!tag) return true;
  return (entry.event.tags ?? []).some((item) => String(item.id) === tag);
}

function eventMatchesQuery(entry: EventEntry, q: string): boolean {
  return matchesArchiveQuery(
    [
      entry.event.title,
      entry.event.description,
      ...(entry.event.tags ?? []).map((item) => item.tag_name),
    ],
    q,
  );
}

export function OpenEventsPage() {
  const { registerEventColors } = useAppShell();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const backTo = backFromState(location.state);
  const tag = searchParams.get("tag") ?? "";
  const q = (searchParams.get("q") ?? "").trim();
  const color = searchParams.get("ecolor");
  const attn = searchParams.get("eattn") ?? "";
  const range = resolveArchiveRange(searchParams);
  const sort = parseEventSort(searchParams.get("esort"), "start");
  const { hidden } = useHiddenSystemTags();

  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [tags, setTags] = useState<TagOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        setError("");
        setLoading(true);
        const [eventsRes, tagsRes] = await Promise.all([
          apiFetch("/events/"),
          apiFetch("/tags/"),
        ]);
        if (!eventsRes.ok) throw new Error("load failed");
        const data = (await eventsRes.json()) as CalendarEvent[];
        if (cancelled) return;
        setEvents(data);
        if (tagsRes.ok) {
          setTags((await tagsRes.json()) as TagOption[]);
        }
      } catch (e) {
        console.error(e);
        if (!cancelled) setError("Не удалось загрузить события");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  const pool = useMemo(() => {
    if (attn === "missed") {
      return missedEventEntriesInRange(events, range.from, range.to);
    }
    const entries = eventEntriesInRange(events, range.from, range.to);
    if (attn === "attended") return entries.filter((entry) => entry.attended);
    if (attn === "all") return entries;
    return entries.filter((entry) => !entry.attended);
  }, [attn, events, range.from, range.to]);
  const rows = useMemo(() => {
    const filtered = filterEventsByColor(
      pool.filter((entry) => eventMatchesTag(entry, tag) && eventMatchesQuery(entry, q)),
      color,
    );
    return sortEventEntries(filtered, sort);
  }, [pool, tag, q, color, sort]);

  const pageSize = parsePageSize(searchParams.get("limit"));
  const pageCount = Math.max(1, Math.ceil(rows.length / pageSize));
  const page = parsePage(searchParams.get("page"), pageCount);
  const visible = pageSlice(rows, page, pageSize);
  const colors = useMemo(() => eventColorsInList(pool), [pool]);

  useEffect(() => {
    registerEventColors(colors);
    return () => registerEventColors([]);
  }, [colors, registerEventColors]);

  const facts = rows.length
    ? attn === "attended"
      ? `${rows.length} был`
      : attn === "missed"
        ? `${rows.length} пропущено`
        : attn === "all"
          ? `${rows.length}`
          : `${rows.length} не отмечено`
    : "";
  const tagOptions = visibleTagOptions(tags, hidden, tag ? [Number(tag)] : []);

  return (
    <ArchiveShell
      collection="open"
      kind="events"
      title="События"
      backTo={backTo}
      loading={loading}
      error={error}
      facts={loading ? "" : facts}
      extra={
        <div className="mt-3 space-y-2">
          <OpenEventAttnFilter />
          {tagOptions.length ? <ArchiveTagFilter tags={tags} /> : null}
        </div>
      }
      tools={
        <div className="flex items-center gap-2">
          <EventFilterBar colors={colors} />
          <SortBar
            paramName="esort"
            defaultSort="start"
            options={EVENT_SORT_OPTIONS}
            label="Сортировка событий"
          />
        </div>
      }
    >
      {rows.length > 0 ? (
        <>
          <EventList
            entries={visible}
            showDate
            onUpdated={(event) =>
              setEvents((prev) =>
                prev.map((row) => (row.id === event.id ? event : row)),
              )
            }
            onDeleted={(id) =>
              setEvents((prev) => prev.filter((row) => row.id !== id))
            }
          />
          <ListPager total={rows.length} />
        </>
      ) : loading ? null : (
        <p className="text-sm text-app-subtle">
          {q
            ? "Ничего не найдено"
            : tag || color || attn
              ? "Нет событий с этими фильтрами"
              : range.period === "all"
                ? "Нет событий"
                : "Нет событий за этот период"}
        </p>
      )}
    </ArchiveShell>
  );
}
