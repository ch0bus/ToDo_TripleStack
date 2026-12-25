import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";

import { ArchiveCountLink } from "@/components/ArchiveCountLink";
import { CreateAddMenu } from "@/components/CreateAddMenu";
import { DashboardSidebar } from "@/components/DashboardSidebar";
import { DayNoteEditor } from "@/components/DayNoteEditor";
import { EventFilterBar } from "@/components/EventFilterBar";
import { EventList } from "@/components/EventList";
import { useAppShell } from "@/contexts/AppShellContext";
import { FilterBar, StatusFilter } from "@/components/FilterBar";
import { ChoiceChip } from "@/components/FormFields";
import { ListReveal } from "@/components/ListReveal";
import { LoadingBar } from "@/components/LoadingBar";
import { MobileSidebarDrawer } from "@/components/MobileSidebarDrawer";
import { SortBar } from "@/components/SortBar";
import { InboxSkeleton } from "@/components/skeletons/InboxSkeleton";
import { TodoItem } from "@/components/TodoItem";
import { TodoList, type TodoRow } from "@/components/TodoList";
import { WeekDayStrip } from "@/components/WeekDayStrip";
import { apiFetch } from "@/lib/api";
import { getAccessToken } from "@/lib/auth";
import {
  bootInboxCache,
  readInboxCache,
  writeInboxCache,
  type InboxPayload,
} from "@/lib/inboxCache";
import {
  addDays,
  formatInboxDayTitle,
  groupTodosForMonth,
  parseDateKey,
  seriesKey,
  startOfWeek,
  toDateKey,
  uniqueSeriesCount,
  type CalendarEntry,
} from "@/lib/calendar";
import { dayNotesMap, type DayNote } from "@/lib/dayNotes";
import {
  EVENT_SORT_OPTIONS,
  eventColorsInList,
  filterEventsByAttendance,
  filterEventsByColor,
  groupEventsForRange,
  inboxEventEntries,
  lastMissedEventEntries,
  parseEventAttn,
  parseEventSort,
  sortDayEventEntries,
  sortEventEntries,
  uniqueEventEntries,
  uniqueOpenEventsInRange,
  type CalendarEvent,
} from "@/lib/events";
import { archivePath, openPath } from "@/lib/archive";
import { locationFrom, newTodoPath } from "@/lib/nav";
import type { TileWhenMode } from "@/lib/tileWhen";
import {
  groupInboxTodos,
  hasActiveFilters,
  uniqueOpenTodosBySeries,
  inboxBusyDayKeys,
  parseInboxScope,
  todoInDateRange,
} from "@/lib/todoFilters";
import { parseTodoSort, sortInboxDayEntries, sortTodos } from "@/lib/todoSort";
import type { TagOption } from "@/lib/tags";
import { btnPrimary } from "@/lib/uiClasses";

function buildInboxQuery(params: {
  from: string;
  to: string;
  priority?: string;
  tag?: string;
}): string {
  const query = new URLSearchParams({ from: params.from, to: params.to });
  if (params.priority) query.set("priority", params.priority);
  if (params.tag) query.set("tag", params.tag);
  return `/inbox/?${query.toString()}`;
}

function InboxSection({
  id,
  title,
  todos,
  dayEntries,
  empty,
  lead,
  action,
  count,
  titleExtra,
  reveal = false,
  onUpdated,
  onDeleted,
  whenMode = "list",
}: {
  id: string;
  title: string;
  todos: TodoRow[];
  dayEntries?: CalendarEntry[];
  empty: string;
  lead?: ReactNode;
  action?: ReactNode;
  count?: number;
  titleExtra?: ReactNode;
  reveal?: boolean;
  onUpdated: (todo: TodoRow) => void;
  onDeleted: (id: number) => void;
  whenMode?: TileWhenMode;
}) {
  return (
    <section id={id} className="min-w-0 space-y-3 scroll-mt-24">
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex min-w-0 flex-wrap items-baseline gap-x-3 text-sm font-semibold uppercase tracking-wide text-app-muted">
          <span>
            {title}
            <span className="ml-2 font-normal text-app-subtle">
              {count ?? todos.length}
            </span>
          </span>
          {titleExtra}
        </h2>
        {action}
      </div>
      {lead}
      {dayEntries && dayEntries.length > 0 ? (
        <ul className="space-y-3">
          {dayEntries.map((entry) => (
              <TodoItem
                key={entry.todo.id}
                todo={entry.todo}
                onUpdated={onUpdated}
                onDeleted={onDeleted}
                whenMode={whenMode}
                occurrenceKey={entry.dateKey}
              />
          ))}
        </ul>
      ) : todos.length > 0 ? (
        reveal ? (
          <ListReveal items={todos}>
            {(visible) => (
              <TodoList
                todos={visible}
                onUpdated={onUpdated}
                onDeleted={onDeleted}
                whenMode={whenMode}
              />
            )}
          </ListReveal>
        ) : (
          <TodoList
            todos={todos}
            onUpdated={onUpdated}
            onDeleted={onDeleted}
            whenMode={whenMode}
          />
        )
      ) : empty ? (
        <p className="rounded-xl border border-dashed border-app px-4 py-6 text-sm text-app-subtle">
          {empty}
        </p>
      ) : null}
    </section>
  );
}

function InboxScopeSwitch({
  scope,
  onChange,
}: {
  scope: "week" | "all";
  onChange: (scope: "week" | "all") => void;
}) {
  return (
    <div className="flex shrink-0 gap-1" role="group" aria-label="Объём списков">
      <ChoiceChip selected={scope === "week"} onClick={() => onChange("week")}>
        Неделя
      </ChoiceChip>
      <ChoiceChip selected={scope === "all"} onClick={() => onChange("all")}>
        Все
      </ChoiceChip>
    </div>
  );
}

export function HomePage() {
  const { registerFiltersToggle, registerAddTarget, registerEventColors } =
    useAppShell();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const bootRef = useRef<ReturnType<typeof bootInboxCache> | undefined>(undefined);
  if (bootRef.current === undefined) bootRef.current = bootInboxCache();
  const boot = bootRef.current;
  const [todos, setTodos] = useState<TodoRow[]>(() => boot?.inbox.todos ?? []);
  const [tags, setTags] = useState<TagOption[]>([]);
  const [loading, setLoading] = useState(() => !boot);
  const [refreshing, setRefreshing] = useState(false);
  const loadedOnce = useRef(Boolean(boot));
  const [error, setError] = useState("");
  const [weekNotes, setWeekNotes] = useState<DayNote[]>(() => boot?.notes ?? []);
  const [events, setEvents] = useState<CalendarEvent[]>(() => boot?.inbox.events ?? []);
  const [todoTotal, setTodoTotal] = useState(() => boot?.inbox.todo_total ?? 0);
  const [eventTotal, setEventTotal] = useState(() => boot?.inbox.event_total ?? 0);
  const [todoDoneTotal, setTodoDoneTotal] = useState(
    () => boot?.inbox.todo_done_total ?? 0,
  );
  const [todoDoneInRange, setTodoDoneInRange] = useState(
    () => boot?.inbox.todo_done_in_range ?? 0,
  );
  const [eventAttendedTotal, setEventAttendedTotal] = useState(
    () => boot?.inbox.event_attended_total ?? 0,
  );
  const [eventAttendedInRange, setEventAttendedInRange] = useState(
    () => boot?.inbox.event_attended_in_range ?? 0,
  );
  const today = useMemo(() => new Date(), []);
  const todayKey = toDateKey(today);
  const selectedDate = useMemo(() => {
    return parseDateKey(searchParams.get("day") ?? "") ?? today;
  }, [searchParams, today]);
  const selectedKey = toDateKey(selectedDate);
  const selectedIsToday = selectedKey === todayKey;
  const weekStart = startOfWeek(selectedDate);
  const weekFrom = toDateKey(weekStart);
  const weekTo = toDateKey(addDays(weekStart, 6));
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const hasToken = !!getAccessToken();
  const status = searchParams.get("status") ?? undefined;
  const priority = searchParams.get("priority") ?? undefined;
  const tag = searchParams.get("tag") ?? undefined;
  const inboxScope = parseInboxScope(searchParams.get("scope"));

  const inboxCacheKey = useMemo(
    () => ({ from: weekFrom, to: weekTo, priority, tag }),
    [weekFrom, weekTo, priority, tag],
  );
  const notesRef = useRef(weekNotes);
  notesRef.current = weekNotes;
  const inboxRef = useRef<InboxPayload | null>(boot?.inbox ?? null);

  const fetchDashboard = useCallback(async () => {
    const res = await apiFetch(
      buildInboxQuery({
        from: weekFrom,
        to: weekTo,
        priority,
        tag,
      }),
    );
    if (!res.ok) throw new Error("Failed to load inbox");
    return (await res.json()) as InboxPayload;
  }, [priority, tag, weekFrom, weekTo]);

  const applyInbox = useCallback(
    (data: InboxPayload, notes: DayNote[] = notesRef.current) => {
      inboxRef.current = data;
      setTodos(data.todos);
      setEvents(data.events);
      setTodoTotal(data.todo_total);
      setEventTotal(data.event_total);
      setTodoDoneTotal(data.todo_done_total);
      setTodoDoneInRange(data.todo_done_in_range);
      setEventAttendedTotal(data.event_attended_total);
      setEventAttendedInRange(data.event_attended_in_range);
      writeInboxCache(inboxCacheKey, { inbox: data, notes });
    },
    [inboxCacheKey],
  );

  useEffect(() => {
    if (!hasToken) {
      registerFiltersToggle(null);
      return;
    }
    registerFiltersToggle(() => setSidebarOpen(true));
    return () => registerFiltersToggle(null);
  }, [hasToken, registerFiltersToggle]);

  useEffect(() => {
    if (!hasToken) {
      setLoading(false);
      return;
    }

    async function loadTags() {
      const res = await apiFetch("/tags/");
      if (res.ok) setTags((await res.json()) as TagOption[]);
    }
    loadTags();
  }, [hasToken, location.pathname]);

  useEffect(() => {
    if (!hasToken) return;
    let cancelled = false;
    async function loadWeekNotes() {
      const notesQuery = new URLSearchParams({ from: weekFrom, to: weekTo });
      if (tag) notesQuery.set("tag", tag);
      const res = await apiFetch(`/day-notes/?${notesQuery.toString()}`);
      if (!res.ok || cancelled) return;
      const notes = (await res.json()) as DayNote[];
      if (cancelled) return;
      setWeekNotes(notes);
      if (inboxRef.current) {
        writeInboxCache(inboxCacheKey, { inbox: inboxRef.current, notes });
      }
    }
    void loadWeekNotes();
    return () => {
      cancelled = true;
    };
  }, [hasToken, weekFrom, weekTo, tag, inboxCacheKey, location.pathname]);

  useEffect(() => {
    if (!hasToken) {
      setLoading(false);
      return;
    }

    let cancelled = false;
    let barTimer = 0;
    async function load() {
      try {
        setError("");
        const cached = readInboxCache(inboxCacheKey);
        if (cached) {
          applyInbox(cached.inbox, cached.notes);
          setWeekNotes(cached.notes);
          loadedOnce.current = true;
          setLoading(false);
        }
        if (loadedOnce.current) {
          barTimer = window.setTimeout(() => {
            if (!cancelled) setRefreshing(true);
          }, 150);
        } else {
          setLoading(true);
        }
        const data = await fetchDashboard();
        if (cancelled) return;
        applyInbox(data);
        loadedOnce.current = true;
      } catch (e) {
        console.error(e);
        if (!cancelled) setError("Не удалось загрузить задачи");
      } finally {
        window.clearTimeout(barTimer);
        if (!cancelled) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    }

    void load();
    return () => {
      cancelled = true;
      window.clearTimeout(barTimer);
    };
  }, [hasToken, fetchDashboard, applyInbox, inboxCacheKey, location.pathname]);

  const filtersActive = hasActiveFilters({
    priority,
    tag,
  });

  const grouped = useMemo(
    () => groupInboxTodos(todos, selectedDate),
    [todos, selectedDate],
  );
  const dayEntries = useMemo(
    () =>
      sortInboxDayEntries(
        groupTodosForMonth(todos, selectedKey, selectedKey).get(selectedKey) ??
          [],
      ),
    [todos, selectedKey],
  );
  const restSort = parseTodoSort(searchParams.get("sort"), "new");
  const restPool = useMemo(() => {
    if (inboxScope === "all") return grouped.rest;
    return grouped.rest.filter((todo) =>
      todoInDateRange(todo, weekFrom, weekTo),
    );
  }, [grouped.rest, inboxScope, weekFrom, weekTo]);
  const restTodos = useMemo(() => {
    const open = restPool.filter((todo) => todo.status !== "done");
    const rows =
      status && status !== "done"
        ? open.filter((todo) => todo.status === status)
        : open;
    return sortTodos(uniqueOpenTodosBySeries(rows), restSort);
  }, [restPool, restSort, status]);
  const doneInScope =
    inboxScope === "all" ? todoDoneTotal : todoDoneInRange;
  const weekTodoCount = useMemo(
    () =>
      uniqueSeriesCount(todos, (todo) =>
        todo.status !== "done" && todoInDateRange(todo, weekFrom, weekTo),
      ),
    [todos, weekFrom, weekTo],
  );
  const weekEventCount = useMemo(() => {
    const byDay = groupEventsForRange(events, weekFrom, weekTo);
    const ids = new Set<string>();
    for (const list of byDay.values()) {
      for (const entry of list) {
        if (entry.attended) continue;
        ids.add(seriesKey(entry.event));
      }
    }
    return ids.size;
  }, [events, weekFrom, weekTo]);
  const dayEvents = useMemo(() => {
    const byDay = groupEventsForRange(events, selectedKey, selectedKey);
    return sortDayEventEntries(
      uniqueEventEntries(byDay.get(selectedKey) ?? []),
    );
  }, [events, selectedKey]);
  const missedEvents = useMemo(
    () =>
      lastMissedEventEntries(events).filter(
        (entry) => entry.dateKey !== selectedKey,
      ),
    [events, selectedKey],
  );
  const hasTaskBlocks = todos.length > 0 || missedEvents.length > 0;
  const eventSort = parseEventSort(searchParams.get("esort"), "start");
  const eventColor = searchParams.get("ecolor");
  const eventAttn = parseEventAttn(searchParams.get("eattn"));
  const inboxEventsPool = useMemo(() => {
    const skipIds = new Set(
      [...dayEvents, ...missedEvents].map((entry) => seriesKey(entry.event)),
    );
    const source =
      inboxScope === "all"
        ? inboxEventEntries(events, todayKey)
        : uniqueOpenEventsInRange(
            groupEventsForRange(events, weekFrom, weekTo),
            weekFrom,
            weekTo,
            todayKey >= weekFrom && todayKey <= weekTo ? todayKey : weekFrom,
          );
    return source.filter((entry) => !skipIds.has(seriesKey(entry.event)));
  }, [
    events,
    todayKey,
    weekFrom,
    weekTo,
    inboxScope,
    dayEvents,
    missedEvents,
  ]);
  const inboxEventColors = useMemo(
    () => eventColorsInList(inboxEventsPool),
    [inboxEventsPool],
  );
  const inboxEvents = useMemo(() => {
    return sortEventEntries(
      filterEventsByAttendance(
        filterEventsByColor(inboxEventsPool, eventColor),
        eventAttn,
      ),
      eventSort,
    );
  }, [inboxEventsPool, eventColor, eventAttn, eventSort]);
  const attendedInScope =
    inboxScope === "all" ? eventAttendedTotal : eventAttendedInRange;
  const archiveLinkState = { from: locationFrom(location) };
  const archiveQuery =
    inboxScope === "all"
      ? { period: "all" as const, tag }
      : { from: weekFrom, to: weekTo, tag };
  const openQuery =
    inboxScope === "all"
      ? { period: "all" as const, tag, priority, status }
      : { day: selectedKey, tag, priority, status };
  const notesByDay = useMemo(() => dayNotesMap(weekNotes), [weekNotes]);
  const dayNote = notesByDay.get(selectedKey) ?? null;

  useEffect(() => {
    registerAddTarget({
      day: selectedKey,
      hasNote: Boolean(dayNote),
      attachDayToTodo: false,
    });
    return () => registerAddTarget(null);
  }, [selectedKey, dayNote, registerAddTarget]);

  useEffect(() => {
    registerEventColors(inboxEventColors);
    return () => registerEventColors([]);
  }, [inboxEventColors, registerEventColors]);

  const noteDays = useMemo(() => {
    const keys = new Set<string>();
    for (const note of weekNotes) {
      if (note.text.trim()) keys.add(note.date);
    }
    return keys;
  }, [weekNotes]);
  const busyDays = useMemo(() => {
    const keys = inboxBusyDayKeys(todos, weekFrom, weekTo);
    const byDay = groupEventsForRange(events, weekFrom, weekTo);
    for (const [key, list] of byDay) {
      if (list.length > 0) keys.add(key);
    }
    return keys;
  }, [todos, events, weekFrom, weekTo]);

  function setInboxScope(next: "week" | "all") {
    setSearchParams(
      (prev) => {
        const params = new URLSearchParams(prev);
        if (next === "week") params.delete("scope");
        else params.set("scope", "all");
        return params;
      },
      { replace: true },
    );
  }

  function selectDay(date: Date) {
    const key = toDateKey(date);
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (key === todayKey) next.delete("day");
        else next.set("day", key);
        return next;
      },
      { replace: true },
    );
  }

  async function handleTodoUpdated(updated: TodoRow) {
    setTodos((prev) =>
      prev.map((t) => (t.id === updated.id ? updated : t)),
    );
    try {
      applyInbox(await fetchDashboard());
    } catch {
      /* ignore */
    }
  }

  async function handleTodoDeleted(id: number) {
    setTodos((prev) => prev.filter((t) => t.id !== id));
    try {
      applyInbox(await fetchDashboard());
    } catch {
      /* ignore */
    }
  }

  async function handleEventUpdated(updated: CalendarEvent) {
    setEvents((prev) =>
      prev.map((item) => (item.id === updated.id ? updated : item)),
    );
    try {
      applyInbox(await fetchDashboard());
    } catch {
      /* ignore */
    }
  }

  async function handleEventDeleted(id: number) {
    setEvents((prev) => prev.filter((item) => item.id !== id));
    try {
      applyInbox(await fetchDashboard());
    } catch {
      /* ignore */
    }
  }

  function handleNoteChanged(note: DayNote | null) {
    setWeekNotes((prev) => {
      const next = prev.filter((item) => item.date !== selectedKey);
      if (note) next.push(note);
      if (inboxRef.current) {
        writeInboxCache(inboxCacheKey, { inbox: inboxRef.current, notes: next });
      }
      return next;
    });
  }

  if (!hasToken) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16 text-center">
        <h1 className="mb-3 text-2xl font-semibold">Входящие</h1>
        <p className="mb-6 text-sm text-app-muted">
          Войдите, чтобы видеть и создавать задачи.
        </p>
        <Link
          to="/login"
          className={btnPrimary + " inline-block"}
        >
          Войти
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto min-w-0 max-w-6xl px-4 pt-2 pb-6 md:py-8">
      {error && (
        <div className="mb-4 rounded-md border border-red-700 bg-red-900/40 px-3 py-2 text-sm text-red-200">
          {error}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,_240px)_minmax(0,_1fr)]">
        <div className="hidden lg:block">
          <DashboardSidebar
            tags={tags}
          />
        </div>

        <div className="min-w-0 space-y-4">
          {loading ? (
            <InboxSkeleton />
          ) : (
            <>
          <div className="relative">
          <div className="pointer-events-none absolute inset-x-0 -top-1 z-10">
            <LoadingBar active={refreshing} />
          </div>
          <div className="hidden min-w-0 w-full items-center gap-2 sm:flex">
            <CreateAddMenu
              className="min-w-0 flex-1"
              day={selectedKey}
              hasNote={Boolean(dayNote)}
              attachDayToTodo={false}
            />
          </div>
          </div>

          <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-app-muted">
              <Link
                to={openPath("todos", openQuery)}
                state={archiveLinkState}
                className="text-app-accent hover:underline"
                title={`Задачи за неделю ${weekTodoCount}, всего ${todoTotal}`}
              >
                Задачи {weekTodoCount}/{todoTotal}
              </Link>
              <span className="text-app-subtle"> · </span>
              <Link
                to={openPath("events", openQuery)}
                state={archiveLinkState}
                className="text-app-accent hover:underline"
                title={`События за неделю ${weekEventCount}, всего ${eventTotal}`}
              >
                События {weekEventCount}/{eventTotal}
              </Link>
            </p>
            <InboxScopeSwitch scope={inboxScope} onChange={setInboxScope} />
          </div>

          <WeekDayStrip
            selected={selectedDate}
            today={today}
            busyDays={busyDays}
            noteDays={noteDays}
            onSelect={selectDay}
          />

          <div
            className={
              "space-y-8 transition-opacity " +
              (refreshing ? "pointer-events-none opacity-50" : "")
            }
            aria-busy={refreshing}
          >
              <InboxSection
                id="inbox-today"
                title={formatInboxDayTitle(selectedDate, today)}
                todos={[]}
                dayEntries={dayEntries}
                count={dayEntries.length + dayEvents.length}
                whenMode="day"
                empty={
                  dayEvents.length > 0
                    ? ""
                    : selectedIsToday
                      ? "На сегодня ничего не запланировано"
                      : "На этот день ничего не запланировано"
                }
                lead={
                  <>
                    <DayNoteEditor
                      key={selectedKey}
                      dateKey={selectedKey}
                      note={dayNote ?? undefined}
                      onChanged={handleNoteChanged}
                    />
                    <EventList
                      entries={dayEvents}
                      onUpdated={handleEventUpdated}
                      onDeleted={handleEventDeleted}
                    />
                  </>
                }
                onUpdated={handleTodoUpdated}
                onDeleted={handleTodoDeleted}
              />
              <section id="inbox-events" className="min-w-0 space-y-3 scroll-mt-24">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="flex min-w-0 flex-wrap items-baseline gap-x-3 text-sm font-semibold uppercase tracking-wide text-app-muted">
                    <span>
                      События
                      <span className="ml-2 font-normal text-app-subtle">
                        {inboxEvents.length}
                      </span>
                    </span>
                    <ArchiveCountLink
                      to={archivePath("events", archiveQuery)}
                      state={archiveLinkState}
                      label="Был"
                      count={attendedInScope}
                    />
                  </h2>
                  {inboxEventsPool.length > 0 ? (
                    <div className="hidden shrink-0 items-center gap-2 sm:flex">
                      <EventFilterBar colors={inboxEventColors} />
                      <SortBar
                        paramName="esort"
                        defaultSort="start"
                        options={EVENT_SORT_OPTIONS}
                        label="Сортировка событий"
                      />
                    </div>
                  ) : null}
                </div>
                {inboxEvents.length > 0 ? (
                  <ListReveal items={inboxEvents}>
                    {(visible) => (
                      <EventList
                        entries={visible}
                        showDate
                        onUpdated={handleEventUpdated}
                        onDeleted={handleEventDeleted}
                      />
                    )}
                  </ListReveal>
                ) : (
                  <p className="rounded-xl border border-dashed border-app px-4 py-6 text-sm text-app-subtle">
                    {inboxEventsPool.length > 0 &&
                    (eventColor || (eventAttn && eventAttn !== "all"))
                      ? eventColor && eventAttn && eventAttn !== "all"
                        ? "Нет событий с выбранными фильтрами."
                        : eventAttn && eventAttn !== "all"
                          ? "Нет событий с этой отметкой."
                          : "Нет событий выбранного цвета."
                      : events.length > 0
                        ? inboxScope === "week"
                          ? "На этой неделе других событий нет"
                          : "Других событий нет"
                        : "Событий нет"}
                  </p>
                )}
              </section>
              {!hasTaskBlocks && !filtersActive && events.length === 0 ? (
                <Link
                  to={newTodoPath()}
                  state={{ from: locationFrom(location) }}
                  className={btnPrimary + " inline-flex"}
                >
                  Создать задачу
                </Link>
              ) : !hasTaskBlocks && filtersActive ? (
                <p className="rounded-xl border border-dashed border-app px-4 py-6 text-sm text-app-subtle">
                  По выбранным фильтрам задач нет
                </p>
              ) : hasTaskBlocks ? (
                <>
              <InboxSection
                id="inbox-all"
                title="Задачи"
                titleExtra={
                  <ArchiveCountLink
                    to={archivePath("todos", archiveQuery)}
                    state={archiveLinkState}
                    label="Готово"
                    count={doneInScope}
                  />
                }
                todos={restTodos}
                empty={
                  status
                    ? "Нет задач с этим статусом"
                    : inboxScope === "week"
                      ? "На этой неделе других задач нет"
                      : "Других задач нет"
                }
                reveal
                action={
                  restPool.some((todo) => todo.status !== "done") ? (
                    <div className="hidden shrink-0 items-center gap-2 sm:flex">
                      <StatusFilter />
                      <FilterBar />
                      <SortBar defaultSort="new" />
                    </div>
                  ) : undefined
                }
                onUpdated={handleTodoUpdated}
                onDeleted={handleTodoDeleted}
              />
              <InboxSection
                id="inbox-overdue"
                title="Просрочено"
                todos={grouped.overdue}
                count={grouped.overdue.length + missedEvents.length}
                empty={
                  missedEvents.length > 0 ? "" : "Просроченных задач нет"
                }
                lead={
                  <EventList
                    entries={missedEvents}
                    showDate
                    onUpdated={handleEventUpdated}
                    onDeleted={handleEventDeleted}
                  />
                }
                onUpdated={handleTodoUpdated}
                onDeleted={handleTodoDeleted}
              />
                </>
              ) : null}
            </div>
            </>
          )}
        </div>
      </div>

      <MobileSidebarDrawer
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      >
        <DashboardSidebar
          tags={tags}
          onNavigate={() => setSidebarOpen(false)}
          className="border-0 bg-transparent p-0"
        />
      </MobileSidebarDrawer>
    </div>
  );
}
