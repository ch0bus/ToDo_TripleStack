import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Navigate, useLocation, useNavigate, useSearchParams } from "react-router-dom";

import { ArchiveCountLink } from "@/components/ArchiveCountLink";
import { DayNoteMark, ShiftBonusMark, TodayHalo } from "@/components/CalendarNoteMarks";
import { ShiftBonusDialog } from "@/components/ShiftBonusDialog";
import { ShiftHoursDialog } from "@/components/ShiftHoursDialog";
import { CalendarSelectedDay } from "@/components/CalendarSelectedDay";
import { CalendarTimeGrid } from "@/components/CalendarTimeGrid";
import { CalendarViewSwitch } from "@/components/CalendarViewSwitch";
import { CalendarYearGrid } from "@/components/CalendarYearGrid";
import { CreateAddMenu } from "@/components/CreateAddMenu";
import { DashboardSidebar } from "@/components/DashboardSidebar";
import { EventFilterBar } from "@/components/EventFilterBar";
import { StatusFilter } from "@/components/FilterBar";
import { EventList } from "@/components/EventList";
import { ListReveal } from "@/components/ListReveal";
import { LoadingBar } from "@/components/LoadingBar";
import { MobileSidebarDrawer } from "@/components/MobileSidebarDrawer";
import { MonthDayBars, collectDayBars } from "@/components/MonthDayBars";
import { MonthShiftFill } from "@/components/MonthShiftFill";
import { MonthYearPicker } from "@/components/MonthYearPicker";
import { ShiftCalendarPicker } from "@/components/ShiftCalendarPicker";
import { ShiftDaySummary } from "@/components/ShiftDaySummary";
import { ShiftPaintBar } from "@/components/ShiftPaintBar";
import { SortBar } from "@/components/SortBar";
import { TodoList, type TodoRow } from "@/components/TodoList";
import { useAppShell } from "@/contexts/AppShellContext";
import { apiFetch } from "@/lib/api";
import { getAccessToken } from "@/lib/auth";
import {
  WEEKDAY_LABELS,
  addDays,
  addMonths,
  addYears,
  buildMonthGrid,
  formatDayTitle,
  formatMonthName,
  formatMonthTitle,
  formatWeekRangeTitle,
  formatYearTitle,
  groupTodosForMonth,
  monthBounds,
  parseCalendarView,
  parseDateKey,
  parseMonthKey,
  sortCalendarEntries,
  startOfWeek,
  uniqueTodosInRange,
  type CalendarEntry,
  type CalendarView,
  startOfMonth,
  toDateKey,
  toMonthKey,
  weekDates,
  yearBounds,
} from "@/lib/calendar";
import { dayNotesMap, type DayNote } from "@/lib/dayNotes";
import {
  EVENT_SORT_OPTIONS,
  attendedEventEntries,
  eventColorsInList,
  filterEventsByAttendance,
  filterEventsByColor,
  groupEventsForRange,
  parseEventAttn,
  parseEventSort,
  sortEventEntries,
  uniqueEventEntries,
  uniqueEventsInRange,
  type CalendarEvent,
} from "@/lib/events";
import {
  nextShiftCalendarName,
  bothShiftLayersVisible,
  bonusAmount,
  bonusForLayer,
  bonusesByDate,
  dayDurationHours,
  formatRub,
  loadHiddenShiftLayerIds,
  markColors,
  saveHiddenShiftLayerIds,
  shiftMarksByDate,
  summarizeBonuses,
  summarizeShiftDays,
  type PaintTool,
  type ShiftBonus,
  type ShiftCalendar,
  type ShiftDay,
  type ShiftKind,
  type ShiftLayer,
} from "@/lib/shifts";
import { archivePath } from "@/lib/archive";
import { locationFrom, shiftSettingsPath } from "@/lib/nav";
import type { TagOption } from "@/lib/tags";
import { parseTodoSort, sortTodos } from "@/lib/todoSort";

const PERIOD_SCOPE: Record<CalendarView, string> = {
  day: "дня",
  week: "недели",
  month: "месяца",
  year: "года",
};

const PERIOD_TODOS_EMPTY: Record<CalendarView, string> = {
  day: "В этот день нет задач со сроком или повтором.",
  week: "На этой неделе нет задач со сроком или повтором.",
  month: "В этом месяце нет задач со сроком или повтором.",
  year: "В этом году нет задач со сроком или повтором.",
};

const PERIOD_EVENTS_EMPTY: Record<CalendarView, string> = {
  day: "В этот день нет событий.",
  week: "На этой неделе нет событий.",
  month: "В этом месяце нет событий.",
  year: "В этом году нет событий.",
};

function CalendarSkeleton() {
  return (
    <div className="animate-pulse space-y-4" aria-hidden>
      <div className="grid grid-cols-7 gap-1">
        {Array.from({ length: 35 }).map((_, i) => (
          <div key={i} className="h-16 rounded-lg bg-app-border/60 sm:h-20" />
        ))}
      </div>
    </div>
  );
}

export function CalendarPage() {
  const { registerFiltersToggle, registerAddTarget, registerEventColors } =
    useAppShell();
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [todos, setTodos] = useState<TodoRow[]>([]);
  const [tags, setTags] = useState<TagOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const loadedOnce = useRef(false);
  const [error, setError] = useState("");
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [shiftCalendars, setShiftCalendars] = useState<ShiftCalendar[]>([]);
  const [shiftLayers, setShiftLayers] = useState<ShiftLayer[]>([]);
  const [shiftKinds, setShiftKinds] = useState<ShiftKind[]>([]);
  const [shiftDays, setShiftDays] = useState<ShiftDay[]>([]);
  const [shiftBonuses, setShiftBonuses] = useState<ShiftBonus[]>([]);
  const [dayNotes, setDayNotes] = useState<DayNote[]>([]);
  const [paint, setPaint] = useState<PaintTool>({ type: "select" });
  const [activeLayerId, setActiveLayerId] = useState<number | null>(null);
  const [showPaint, setShowPaint] = useState(false);
  const [bonusDialog, setBonusDialog] = useState<{
    date: string;
    layerId: number;
  } | null>(null);
  const [bonusBusy, setBonusBusy] = useState(false);
  const [hoursDialog, setHoursDialog] = useState<{
    date: string;
    layerId: number;
  } | null>(null);
  const [hoursBusy, setHoursBusy] = useState(false);
  const [hiddenLayerIds, setHiddenLayerIds] = useState<Set<number>>(
    () => new Set(),
  );

  const hasToken = !!getAccessToken();
  const today = useMemo(() => new Date(), []);

  const month = useMemo(() => {
    return parseMonthKey(searchParams.get("month") ?? "") ?? startOfMonth(today);
  }, [searchParams, today]);

  const calendarView = parseCalendarView(searchParams.get("view"));
  const calendarIdFromUrl = Number(searchParams.get("calendar") ?? "");
  const selectedShiftCalendar =
    shiftCalendars.find((row) => row.id === calendarIdFromUrl) ??
    shiftCalendars[0];

  const selectedDay = useMemo(() => {
    const fromUrl = parseDateKey(searchParams.get("day") ?? "");
    if (fromUrl) return fromUrl;
    if (
      today.getFullYear() === month.getFullYear() &&
      (calendarView === "year" || today.getMonth() === month.getMonth())
    ) {
      return today;
    }
    return startOfMonth(month);
  }, [searchParams, month, today, calendarView]);

  const cells = useMemo(() => buildMonthGrid(month, today), [month, today]);
  const weekStart = useMemo(() => startOfWeek(selectedDay), [selectedDay]);
  const weekDays = useMemo(() => weekDates(weekStart), [weekStart]);
  const rangeFrom = cells[0]?.key;
  const rangeTo = cells[cells.length - 1]?.key;
  const { from: yearFrom, to: yearTo } = yearBounds(month);
  const { from: monthFrom, to: monthTo } = monthBounds(month);
  const weekFrom = toDateKey(weekStart);
  const weekTo = toDateKey(weekDays[6] ?? weekStart);
  const dayKey = toDateKey(selectedDay);
  const queryFrom =
    calendarView === "year"
      ? yearFrom
      : calendarView === "week"
        ? weekFrom
        : calendarView === "day"
          ? dayKey
          : rangeFrom;
  const queryTo =
    calendarView === "year"
      ? yearTo
      : calendarView === "week"
        ? weekTo
        : calendarView === "day"
          ? dayKey
          : rangeTo;
  const byDay = useMemo(() => {
    if (!queryFrom || !queryTo) return new Map<string, CalendarEntry[]>();
    return groupTodosForMonth(todos, queryFrom, queryTo);
  }, [todos, queryFrom, queryTo]);
  const eventsByDay = useMemo(() => {
    if (!queryFrom || !queryTo) return new Map();
    return groupEventsForRange(events, queryFrom, queryTo);
  }, [events, queryFrom, queryTo]);
  const undated = useMemo(
    () => todos.filter((todo) => !todo.due_date && !todo.event_date),
    [todos],
  );
  const listFrom =
    calendarView === "year"
      ? yearFrom
      : calendarView === "week"
        ? weekFrom
        : calendarView === "day"
          ? dayKey
          : monthFrom;
  const listTo =
    calendarView === "year"
      ? yearTo
      : calendarView === "week"
        ? weekTo
        : calendarView === "day"
          ? dayKey
          : monthTo;
  const periodCaption =
    calendarView === "year"
      ? formatYearTitle(month)
      : calendarView === "week"
        ? formatWeekRangeTitle(weekStart)
        : calendarView === "day"
          ? formatDayTitle(selectedDay)
          : formatMonthTitle(month);
  const periodTodosUnsorted = useMemo(
    () => uniqueTodosInRange(byDay, listFrom, listTo),
    [byDay, listFrom, listTo],
  );
  const monthSort = parseTodoSort(searchParams.get("sort"), "due");
  const status = searchParams.get("status") ?? "";
  const periodTodos = useMemo(() => {
    const rows = status
      ? periodTodosUnsorted.filter((todo) => todo.status === status)
      : periodTodosUnsorted;
    return sortTodos(rows, monthSort);
  }, [periodTodosUnsorted, monthSort, status]);
  const periodEventsUnsorted = useMemo(
    () => uniqueEventsInRange(eventsByDay, listFrom, listTo),
    [eventsByDay, listFrom, listTo],
  );
  const eventColor = searchParams.get("ecolor");
  const eventAttn = parseEventAttn(searchParams.get("eattn"));
  const eventSort = parseEventSort(searchParams.get("esort"), "start");
  const periodEvents = useMemo(
    () =>
      sortEventEntries(
        filterEventsByAttendance(
          filterEventsByColor(periodEventsUnsorted, eventColor),
          eventAttn,
        ),
        eventSort,
      ),
    [periodEventsUnsorted, eventColor, eventAttn, eventSort],
  );
  const eventFilterColors = useMemo(
    () => eventColorsInList(periodEventsUnsorted),
    [periodEventsUnsorted],
  );
  const periodDoneCount = useMemo(
    () => periodTodosUnsorted.filter((todo) => todo.status === "done").length,
    [periodTodosUnsorted],
  );
  const periodAttendedCount = useMemo(
    () => attendedEventEntries(events, listFrom, listTo).length,
    [events, listFrom, listTo],
  );
  const archiveLinkState = { from: locationFrom(location) };
  const archiveQuery = { from: listFrom, to: listTo };
  const selectedKey = toDateKey(selectedDay);
  const selectedEntries = useMemo(
    () => sortCalendarEntries(byDay.get(selectedKey) ?? []),
    [byDay, selectedKey],
  );
  const selectedEventEntries = useMemo(
    () => uniqueEventEntries(eventsByDay.get(selectedKey) ?? []),
    [eventsByDay, selectedKey],
  );
  const shiftsByDay = useMemo(
    () => shiftMarksByDate(shiftDays, shiftLayers),
    [shiftDays, shiftLayers],
  );
  const notesByDay = useMemo(() => dayNotesMap(dayNotes), [dayNotes]);
  const bonusesMap = useMemo(() => bonusesByDate(shiftBonuses), [shiftBonuses]);
  const selectedDayBonuses = useMemo(() => {
    const map = new Map<number, ShiftBonus>();
    for (const row of bonusesMap.get(selectedKey) ?? []) {
      map.set(row.layer_id, row);
    }
    return map;
  }, [bonusesMap, selectedKey]);
  const hiddenPositions = useMemo(() => {
    const positions = new Set<number>();
    for (const layer of shiftLayers) {
      if (hiddenLayerIds.has(layer.id)) positions.add(layer.position);
    }
    return positions;
  }, [shiftLayers, hiddenLayerIds]);
  const splitCorners = bothShiftLayersVisible(hiddenPositions);
  const selectedMarks = shiftsByDay.get(selectedKey);
  const selectedNote = notesByDay.get(selectedKey);

  useEffect(() => {
    registerAddTarget({
      day: selectedKey,
      hasNote: Boolean(selectedNote),
      attachDayToTodo: true,
    });
    return () => registerAddTarget(null);
  }, [selectedKey, selectedNote, registerAddTarget]);

  const activeLayer =
    shiftLayers.find((layer) => layer.id === activeLayerId) ?? shiftLayers[0];
  const activeKinds = useMemo(
    () =>
      shiftKinds.filter((kind) => (activeLayer ? kind.layer_id === activeLayer.id : false)),
    [shiftKinds, activeLayer],
  );
  const monthLayerTotals = useMemo(
    () =>
      shiftLayers.map((layer) => ({
        layer,
        totals: summarizeShiftDays(shiftDays, monthFrom, monthTo, layer.id),
        bonus: summarizeBonuses(shiftBonuses, monthFrom, monthTo, layer.id),
      })),
    [shiftLayers, shiftDays, shiftBonuses, monthFrom, monthTo],
  );
  const yearLayerTotals = useMemo(
    () =>
      shiftLayers.map((layer) => ({
        layer,
        totals: summarizeShiftDays(shiftDays, yearFrom, yearTo, layer.id),
        bonus: summarizeBonuses(shiftBonuses, yearFrom, yearTo, layer.id),
      })),
    [shiftLayers, shiftDays, shiftBonuses, yearFrom, yearTo],
  );
  const weekLayerTotals = useMemo(
    () =>
      shiftLayers.map((layer) => ({
        layer,
        totals: summarizeShiftDays(shiftDays, weekFrom, weekTo, layer.id),
        bonus: summarizeBonuses(shiftBonuses, weekFrom, weekTo, layer.id),
      })),
    [shiftLayers, shiftDays, shiftBonuses, weekFrom, weekTo],
  );
  const dayLayerTotals = useMemo(
    () =>
      shiftLayers.map((layer) => ({
        layer,
        totals: summarizeShiftDays(shiftDays, dayKey, dayKey, layer.id),
        bonus: summarizeBonuses(shiftBonuses, dayKey, dayKey, layer.id),
      })),
    [shiftLayers, shiftDays, shiftBonuses, dayKey],
  );

  const loadCalendars = useCallback(async () => {
    const res = await apiFetch("/shift-calendars/");
    if (res.ok) setShiftCalendars((await res.json()) as ShiftCalendar[]);
  }, []);

  const loadShifts = useCallback(async () => {
    if (!queryFrom || !queryTo || !selectedShiftCalendar) return;
    const calendarQ = `calendar=${selectedShiftCalendar.id}`;
    const [layersRes, kindsRes, daysRes, bonusesRes] = await Promise.all([
      apiFetch(`/shift-layers/?${calendarQ}`),
      apiFetch(`/shift-kinds/?${calendarQ}`),
      apiFetch(`/shift-days/?from=${queryFrom}&to=${queryTo}&${calendarQ}`),
      apiFetch(`/shift-bonuses/?from=${queryFrom}&to=${queryTo}&${calendarQ}`),
    ]);
    if (layersRes.ok) {
      const layers = (await layersRes.json()) as ShiftLayer[];
      setShiftLayers(layers);
      setActiveLayerId((current) => {
        if (current && layers.some((layer) => layer.id === current)) return current;
        return layers[0]?.id ?? null;
      });
    }
    if (kindsRes.ok) setShiftKinds((await kindsRes.json()) as ShiftKind[]);
    if (daysRes.ok) setShiftDays((await daysRes.json()) as ShiftDay[]);
    if (bonusesRes.ok) setShiftBonuses((await bonusesRes.json()) as ShiftBonus[]);
  }, [queryFrom, queryTo, selectedShiftCalendar]);

  const loadNotes = useCallback(async () => {
    if (!queryFrom || !queryTo) return;
    const res = await apiFetch(`/day-notes/?from=${queryFrom}&to=${queryTo}`);
    if (res.ok) setDayNotes((await res.json()) as DayNote[]);
  }, [queryFrom, queryTo]);

  const loadTags = useCallback(async () => {
    const res = await apiFetch("/tags/");
    if (res.ok) setTags((await res.json()) as TagOption[]);
  }, []);

  const fetchPeriod = useCallback(async () => {
    if (!queryFrom || !queryTo) return null;
    const range = `from=${queryFrom}&to=${queryTo}`;
    const [todosRes, eventsRes] = await Promise.all([
      apiFetch(`/todos/?${range}`),
      apiFetch(`/events/?${range}`),
    ]);
    if (!todosRes.ok) throw new Error("Failed to load todos");
    const nextTodos = (await todosRes.json()) as TodoRow[];
    const nextEvents = eventsRes.ok
      ? ((await eventsRes.json()) as CalendarEvent[])
      : [];
    return { todos: nextTodos, events: nextEvents };
  }, [queryFrom, queryTo]);

  useEffect(() => {
    registerFiltersToggle(() => setSidebarOpen(true));
    return () => registerFiltersToggle(null);
  }, [registerFiltersToggle]);

  useEffect(() => {
    registerEventColors(eventFilterColors);
    return () => registerEventColors([]);
  }, [eventFilterColors, registerEventColors]);

  useEffect(() => {
    void loadTags();
  }, [loadTags]);

  useEffect(() => {
    let cancelled = false;
    let barTimer = 0;
    async function run() {
      try {
        setError("");
        if (loadedOnce.current) {
          barTimer = window.setTimeout(() => {
            if (!cancelled) setRefreshing(true);
          }, 150);
        } else {
          setLoading(true);
        }
        const data = await fetchPeriod();
        if (cancelled || !data) return;
        setTodos(data.todos);
        setEvents(data.events);
        loadedOnce.current = true;
      } catch (e) {
        console.error(e);
        if (!cancelled) setError("Не удалось загрузить календарь");
      } finally {
        window.clearTimeout(barTimer);
        if (!cancelled) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    }
    void run();
    return () => {
      cancelled = true;
      window.clearTimeout(barTimer);
    };
  }, [fetchPeriod]);

  useEffect(() => {
    void loadCalendars();
  }, [loadCalendars]);

  useEffect(() => {
    void loadShifts();
  }, [loadShifts]);

  useEffect(() => {
    setHiddenLayerIds(
      new Set(loadHiddenShiftLayerIds(selectedShiftCalendar?.id)),
    );
  }, [selectedShiftCalendar?.id]);

  useEffect(() => {
    void loadNotes();
  }, [loadNotes]);

  useEffect(() => {
    if (calendarView === "month") return;
    setShowPaint(false);
    setPaint({ type: "select" });
  }, [calendarView]);

  useEffect(() => {
    if (!shiftCalendars.length) return;
    if (shiftCalendars.some((row) => row.id === calendarIdFromUrl)) return;
    setSearchParams(
      (prev) => {
        const params = new URLSearchParams(prev);
        params.set("calendar", String(shiftCalendars[0].id));
        return params;
      },
      { replace: true },
    );
  }, [shiftCalendars, calendarIdFromUrl, setSearchParams]);

  function handleNoteChanged(note: DayNote | null) {
    setDayNotes((prev) => {
      const next = prev.filter((item) => item.date !== selectedKey);
      if (note) next.push(note);
      return next;
    });
  }

  function writeView(params: URLSearchParams, view: CalendarView) {
    if (view === "month") params.delete("view");
    else params.set("view", view);
  }

  function setMonth(next: Date) {
    setSearchParams((prev) => {
      const params = new URLSearchParams(prev);
      params.set("month", toMonthKey(next));
      const day = parseDateKey(params.get("day") ?? "");
      if (day && day.getMonth() !== next.getMonth()) {
        params.set("day", toDateKey(startOfMonth(next)));
      }
      return params;
    });
  }

  function setCalendarView(next: CalendarView) {
    setSearchParams((prev) => {
      const params = new URLSearchParams(prev);
      writeView(params, next);
      if (!params.get("day")) params.set("day", toDateKey(selectedDay));
      params.set("month", toMonthKey(selectedDay));
      return params;
    });
  }

  function handleToday() {
    setSearchParams((prev) => {
      const params = new URLSearchParams(prev);
      params.set("month", toMonthKey(today));
      params.set("day", toDateKey(today));
      writeView(params, calendarView);
      return params;
    });
  }

  function handleYearMonth(date: Date) {
    setSearchParams((prev) => {
      const params = new URLSearchParams(prev);
      params.set("month", toMonthKey(date));
      params.set("day", toDateKey(date));
      params.delete("view");
      return params;
    });
  }

  function selectDay(date: Date) {
    setSearchParams((prev) => {
      const params = new URLSearchParams(prev);
      params.set("month", toMonthKey(date));
      params.set("day", toDateKey(date));
      writeView(params, calendarView);
      return params;
    });
  }

  function shiftPeriod(delta: number) {
    if (calendarView === "day") {
      selectDay(addDays(selectedDay, delta));
      return;
    }
    if (calendarView === "week") {
      selectDay(addDays(selectedDay, delta * 7));
      return;
    }
    if (calendarView === "year") {
      setMonth(addYears(month, delta));
      return;
    }
    setMonth(addMonths(month, delta));
  }

  async function handleDayClick(date: Date) {
    selectDay(date);
    const key = toDateKey(date);
    if (!showPaint || paint.type === "select") return;
    if (!activeLayer) return;
    if (paint.type === "bonus") {
      if (calendarView !== "month") return;
      setBonusDialog({ date: key, layerId: activeLayer.id });
      return;
    }
    try {
      if (paint.type === "pattern") {
        await apiFetch(`/shift-days/${key}/?layer=${activeLayer.id}`, {
          method: "DELETE",
        });
      } else {
        const res = await apiFetch("/shift-days/", {
          method: "PUT",
          body: JSON.stringify({
            date: key,
            layer_id: activeLayer.id,
            kind_id: paint.type === "off" ? null : paint.id,
          }),
        });
        if (!res.ok) throw new Error("shift paint failed");
      }
      await loadShifts();
    } catch (e) {
      console.error(e);
    }
  }

  async function handleSaveBonus(payload: { amount: number; comment: string }) {
    if (!bonusDialog) return;
    setBonusBusy(true);
    try {
      const res = await apiFetch("/shift-bonuses/", {
        method: "PUT",
        body: JSON.stringify({
          date: bonusDialog.date,
          layer_id: bonusDialog.layerId,
          amount: payload.amount,
          comment: payload.comment,
        }),
      });
      if (!res.ok) throw new Error("bonus save failed");
      setBonusDialog(null);
      await loadShifts();
    } catch (e) {
      console.error(e);
    } finally {
      setBonusBusy(false);
    }
  }

  async function handleSaveHours(hours: number) {
    if (!hoursDialog) return;
    const mark = shiftDays.find(
      (row) =>
        row.date === hoursDialog.date && row.layer_id === hoursDialog.layerId,
    );
    if (!mark?.kind) return;
    setHoursBusy(true);
    try {
      const res = await apiFetch("/shift-days/", {
        method: "PUT",
        body: JSON.stringify({
          date: hoursDialog.date,
          layer_id: hoursDialog.layerId,
          kind_id: mark.kind.id,
          duration_hours: hours,
        }),
      });
      if (!res.ok) throw new Error("hours save failed");
      setHoursDialog(null);
      await loadShifts();
    } catch (e) {
      console.error(e);
    } finally {
      setHoursBusy(false);
    }
  }

  async function handleDeleteBonus() {
    if (!bonusDialog) return;
    setBonusBusy(true);
    try {
      const res = await apiFetch(
        `/shift-bonuses/${bonusDialog.date}/?layer=${bonusDialog.layerId}`,
        { method: "DELETE" },
      );
      if (!res.ok && res.status !== 404) throw new Error("bonus delete failed");
      setBonusDialog(null);
      await loadShifts();
    } catch (e) {
      console.error(e);
    } finally {
      setBonusBusy(false);
    }
  }

  function handleTogglePaint() {
    if (showPaint) {
      setPaint({ type: "select" });
      setShowPaint(false);
    } else {
      setShowPaint(true);
    }
  }

  function handleActiveLayerChange(id: number) {
    setActiveLayerId(id);
    setPaint({ type: "select" });
  }

  function handleToggleLayerHidden(id: number) {
    setHiddenLayerIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      if (selectedShiftCalendar) {
        saveHiddenShiftLayerIds(selectedShiftCalendar.id, next);
      }
      return next;
    });
  }

  function handleShiftCalendarChange(id: number) {
    setPaint({ type: "select" });
    setActiveLayerId(null);
    setBonusDialog(null);
    setHoursDialog(null);
    setSearchParams((prev) => {
      const params = new URLSearchParams(prev);
      params.set("calendar", String(id));
      return params;
    });
  }

  async function handleCreateShiftCalendar() {
    const name = nextShiftCalendarName(shiftCalendars);
    const res = await apiFetch("/shift-calendars/", {
      method: "POST",
      body: JSON.stringify({ name }),
    });
    if (!res.ok) return;
    const created = (await res.json()) as ShiftCalendar;
    const fromParams = new URLSearchParams(location.search);
    fromParams.set("calendar", String(created.id));
    navigate(shiftSettingsPath(created.id), {
      state: { from: `${location.pathname}?${fromParams.toString()}` },
    });
  }

  async function handleTodoUpdated(updated: TodoRow) {
    setTodos((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
    try {
      const data = await fetchPeriod();
      if (data) {
        setTodos(data.todos);
        setEvents(data.events);
      }
    } catch {
      /* ignore */
    }
  }

  async function handleTodoDeleted(id: number) {
    setTodos((prev) => prev.filter((t) => t.id !== id));
    try {
      const data = await fetchPeriod();
      if (data) {
        setTodos(data.todos);
        setEvents(data.events);
      }
    } catch {
      /* ignore */
    }
  }

  function handleEventUpdated(updated: CalendarEvent) {
    setEvents((prev) =>
      prev.map((item) => (item.id === updated.id ? updated : item)),
    );
  }

  function handleEventDeleted(id: number) {
    setEvents((prev) => prev.filter((item) => item.id !== id));
  }

  const paintBar =
    showPaint && activeLayer ? (
      <div className="rounded-xl border border-app bg-app-surface px-3 py-2.5">
        <ShiftPaintBar
          layers={shiftLayers}
          activeLayer={activeLayer}
          kinds={activeKinds}
          paint={paint}
          onActiveLayerChange={handleActiveLayerChange}
          onPaintChange={setPaint}
          onClose={handleTogglePaint}
        />
      </div>
    ) : null;

  const periodTotals =
    calendarView === "year"
      ? yearLayerTotals
      : calendarView === "week"
        ? weekLayerTotals
        : calendarView === "day"
          ? dayLayerTotals
          : monthLayerTotals;

  const shiftSummary = (
    <ShiftDaySummary
      title={formatDayTitle(selectedDay)}
      dateKey={selectedKey}
      layers={shiftLayers}
      marks={selectedMarks}
      totals={periodTotals}
      periodLabel={(layer) =>
        calendarView === "year"
          ? `За ${month.getFullYear()} · ${layer.name}`
          : calendarView === "week"
            ? `За неделю · ${layer.name}`
            : calendarView === "day"
              ? `За день · ${layer.name}`
              : `За ${formatMonthName(month).toLowerCase()} · ${layer.name}`
      }
      calendarId={selectedShiftCalendar?.id}
      painting={showPaint}
      onTogglePaint={
        calendarView === "month" ? handleTogglePaint : undefined
      }
      hiddenLayerIds={hiddenLayerIds}
      onToggleLayerHidden={handleToggleLayerHidden}
      dayBonuses={selectedDayBonuses}
      onEditBonus={(layerId) =>
        setBonusDialog({ date: selectedKey, layerId })
      }
      onEditHours={(layerId) =>
        setHoursDialog({ date: selectedKey, layerId })
      }
    />
  );

  const selectedDayPanel = {
    selectedDay,
    selectedKey,
    selectedNote,
    selectedEntries,
    selectedEventEntries,
    shiftSummary,
    onNoteChanged: handleNoteChanged,
    onTodoUpdated: handleTodoUpdated,
    onTodoDeleted: handleTodoDeleted,
    onEventUpdated: handleEventUpdated,
    onEventDeleted: handleEventDeleted,
  };

  const pickerLabel =
    calendarView === "day"
      ? formatDayTitle(selectedDay)
      : calendarView === "week"
        ? formatWeekRangeTitle(weekStart)
        : undefined;

  const periodAria =
    calendarView === "day"
      ? "Предыдущий день"
      : calendarView === "week"
        ? "Предыдущая неделя"
        : calendarView === "year"
          ? "Предыдущий год"
          : "Предыдущий месяц";
  const periodAriaNext =
    calendarView === "day"
      ? "Следующий день"
      : calendarView === "week"
        ? "Следующая неделя"
        : calendarView === "year"
          ? "Следующий год"
          : "Следующий месяц";

  if (!hasToken) {
    return <Navigate to="/login" replace />;
  }

  return (
    <div className="mx-auto min-w-0 max-w-6xl px-4 pt-2 pb-6 md:py-8">
      {error && (
        <div className="chip-danger mb-4 rounded-md border px-3 py-2 text-sm">
          {error}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,_240px)_minmax(0,_1fr)]">
        <div className="hidden lg:block">
          <DashboardSidebar
            tags={tags}
          />
        </div>

        <div className="min-w-0 space-y-6">
              <div className="relative flex flex-col gap-2">
              <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
                <ShiftCalendarPicker
                  className="min-w-0 w-full md:w-auto md:flex-none"
                  calendars={shiftCalendars}
                  value={selectedShiftCalendar?.id ?? null}
                  onChange={handleShiftCalendarChange}
                  onCreate={() => void handleCreateShiftCalendar()}
                />
                <div className="hidden w-full sm:block md:w-auto md:min-w-[10rem]">
                  <CreateAddMenu
                    day={selectedKey}
                    hasNote={Boolean(selectedNote)}
                  />
                </div>
              </div>
              <CalendarViewSwitch
                value={calendarView}
                onChange={setCalendarView}
              />
              <div className="flex items-center justify-center gap-1 sm:gap-2">
                  <button
                    type="button"
                    onClick={() => shiftPeriod(-1)}
                    className="shrink-0 rounded-md px-2 py-1 text-app-muted hover:bg-app-surface-muted hover:text-app"
                    aria-label={periodAria}
                  >
                    ←
                  </button>
                  <MonthYearPicker
                    value={month}
                    mode={calendarView === "year" ? "year" : "month"}
                    label={pickerLabel}
                    onChange={setMonth}
                    onToday={handleToday}
                  />
                  <button
                    type="button"
                    onClick={() => shiftPeriod(1)}
                    className="shrink-0 rounded-md px-2 py-1 text-app-muted hover:bg-app-surface-muted hover:text-app"
                    aria-label={periodAriaNext}
                  >
                    →
                  </button>
              </div>
              <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 translate-y-full">
                <LoadingBar active={loading || refreshing} />
              </div>
              </div>

              {loading ? (
                <CalendarSkeleton />
              ) : (
              <div
                className={
                  "space-y-6 transition-opacity " +
                  (refreshing ? "pointer-events-none opacity-50" : "")
                }
                aria-busy={refreshing}
              >
              {calendarView === "year" ? (
                <>
                <CalendarYearGrid
                  year={month.getFullYear()}
                  today={today}
                  selectedKey={selectedKey}
                  byDay={byDay}
                  eventsByDay={eventsByDay}
                  marksByDay={shiftsByDay}
                  notesByDay={notesByDay}
                  hiddenPositions={hiddenPositions}
                  onSelectMonth={handleYearMonth}
                  onSelectDay={(date) => void handleDayClick(date)}
                />
                <CalendarSelectedDay
                  {...selectedDayPanel}
                  showTodos={false}
                  eventListClassName="pt-2"
                />
                </>
              ) : calendarView === "day" || calendarView === "week" ? (
                <>
                  <CalendarTimeGrid
                    days={calendarView === "day" ? [selectedDay] : weekDays}
                    today={today}
                    selectedKey={selectedKey}
                    eventsByDay={eventsByDay}
                    todosByDay={byDay}
                    notesByDay={notesByDay}
                    shiftsByDay={shiftsByDay}
                    shiftLayers={shiftLayers}
                    hiddenLayerIds={hiddenLayerIds}
                    onSelectDay={selectDay}
                  />
                  <CalendarSelectedDay
                    {...selectedDayPanel}
                    showEvents={false}
                  />
                </>
              ) : (
              <>
              <div className="overflow-hidden rounded-xl border border-app bg-app-surface">
                <div className="grid grid-cols-7 border-b border-app bg-app-surface-muted/50">
                  {WEEKDAY_LABELS.map((label) => (
                    <div
                      key={label}
                      className="px-1 py-2 text-center text-[11px] font-medium uppercase tracking-wide text-app-subtle"
                    >
                      {label}
                    </div>
                  ))}
                </div>
                <div className="grid grid-cols-7">
                  {cells.map((cell) => {
                    const dayEntries = byDay.get(cell.key) ?? [];
                    const selected = cell.key === selectedKey;
                    const dayMarks = shiftsByDay.get(cell.key);
                    const note = notesByDay.get(cell.key);
                    const dayEvents = eventsByDay.get(cell.key) ?? [];
                    const eventTitles = uniqueEventEntries(dayEvents).map(
                      (entry) => entry.event.title,
                    );
                    const colors = markColors(dayMarks, hiddenPositions);
                    const hasNote = Boolean(note?.text?.trim());
                    const dayBonuses = bonusesMap.get(cell.key) ?? [];
                    const dayBars = collectDayBars(dayEvents, dayEntries);
                    const shiftNames = shiftLayers
                      .map((layer, index) => {
                        if (hiddenLayerIds.has(layer.id)) return "";
                        const kind = dayMarks?.[index as 0 | 1]?.kind;
                        return kind ? `${layer.name}: ${kind.name}` : "";
                      })
                      .filter(Boolean);
                    return (
                      <button
                        key={cell.key}
                        type="button"
                        onClick={() => void handleDayClick(cell.date)}
                        title={
                          [
                            ...shiftNames,
                            ...dayBonuses.map((row) => {
                              const layer = shiftLayers.find(
                                (item) => item.id === row.layer_id,
                              );
                              const name = layer?.name ?? "Слой";
                              return `${name}: доплата ${formatRub(bonusAmount(row))}${
                                row.comment ? ` · ${row.comment}` : ""
                              }`;
                            }),
                            ...eventTitles,
                            ...dayEntries.map((entry) => entry.todo.title),
                            note?.text,
                          ]
                            .filter(Boolean)
                            .join(" · ") || undefined
                        }
                        className={
                          "relative flex min-h-[4.5rem] flex-col overflow-hidden border-b border-r border-app px-1 py-1 text-left last:border-r-0 sm:min-h-28 sm:px-1.5 sm:py-1.5 " +
                          (selected
                            ? "bg-[var(--app-accent-soft)]"
                            : "hover:bg-app-surface-muted") +
                          (cell.inMonth ? "" : " opacity-40")
                        }
                      >
                        <MonthShiftFill colors={colors} splitCorners={splitCorners} />
                        <span className="relative z-[1] flex items-center">
                          <span className="relative isolate inline-flex h-7 w-7 shrink-0 items-center justify-center text-xs">
                            {cell.isToday ? <TodayHalo size={28} /> : null}
                            {hasNote ? <DayNoteMark /> : null}
                            <span
                              className={
                                "relative " +
                                (selected
                                  ? "font-semibold text-app-accent"
                                  : cell.isToday
                                    ? "font-semibold text-app"
                                    : "text-app-muted")
                              }
                            >
                              {cell.date.getDate()}
                            </span>
                          </span>
                          {dayBonuses.length ? (
                            <span className="relative -ml-0.5" aria-hidden>
                              <ShiftBonusMark />
                            </span>
                          ) : null}
                        </span>
                        <MonthDayBars items={dayBars} />
                      </button>
                    );
                  })}
                </div>
              </div>
              {paintBar}
              </>
              )}

              {calendarView === "month" && (
                <CalendarSelectedDay {...selectedDayPanel} showEmpty />
              )}

              <section className="space-y-3">
                <h2 className="text-sm font-semibold uppercase tracking-wide text-app-muted">
                  Без даты
                </h2>
                {undated.length > 0 ? (
                  <ListReveal
                    items={undated}
                    enabled={calendarView === "month" || calendarView === "year"}
                  >
                    {(visible) => (
                      <TodoList
                        todos={visible}
                        onUpdated={handleTodoUpdated}
                        onDeleted={handleTodoDeleted}
                      />
                    )}
                  </ListReveal>
                ) : (
                  <p className="text-sm text-app-subtle">
                    Все задачи с указанным сроком.
                  </p>
                )}
              </section>

              <section className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="flex min-w-0 flex-wrap items-baseline gap-x-3 text-sm font-semibold uppercase tracking-wide text-app-muted">
                    <span>
                      Задачи {PERIOD_SCOPE[calendarView]}
                      <span className="ml-2 font-normal text-app-subtle">
                        {periodTodos.length
                          ? `${periodTodos.length} · ${periodCaption}`
                          : periodCaption}
                      </span>
                    </span>
                    <ArchiveCountLink
                      to={archivePath("todos", archiveQuery)}
                      state={archiveLinkState}
                      label="Готово"
                      count={periodDoneCount}
                    />
                  </h2>
                  <div className="hidden shrink-0 items-center gap-2 sm:flex">
                    <StatusFilter includeDone />
                    <SortBar defaultSort="due" />
                  </div>
                </div>
                {periodTodos.length > 0 ? (
                  <ListReveal
                    items={periodTodos}
                    enabled={calendarView === "month" || calendarView === "year"}
                  >
                    {(visible) => (
                      <TodoList
                        todos={visible}
                        onUpdated={handleTodoUpdated}
                        onDeleted={handleTodoDeleted}
                        whenMode={calendarView === "day" ? "day" : "list"}
                      />
                    )}
                  </ListReveal>
                ) : (
                  <p className="rounded-xl border border-dashed border-app px-4 py-6 text-sm text-app-subtle">
                    {periodTodosUnsorted.length && status
                      ? "Нет задач с этим статусом"
                      : PERIOD_TODOS_EMPTY[calendarView]}
                  </p>
                )}
              </section>
              <section className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="flex min-w-0 flex-wrap items-baseline gap-x-3 text-sm font-semibold uppercase tracking-wide text-app-muted">
                    <span>
                      События {PERIOD_SCOPE[calendarView]}
                      <span className="ml-2 font-normal text-app-subtle">
                        {periodEvents.length
                          ? `${periodEvents.length} · ${periodCaption}`
                          : periodCaption}
                      </span>
                    </span>
                    <ArchiveCountLink
                      to={archivePath("events", archiveQuery)}
                      state={archiveLinkState}
                      label="Был"
                      count={periodAttendedCount}
                    />
                  </h2>
                  <div className="hidden shrink-0 items-center gap-2 sm:flex">
                    <EventFilterBar colors={eventFilterColors} attendance />
                    <SortBar
                      paramName="esort"
                      defaultSort="start"
                      options={EVENT_SORT_OPTIONS}
                      label="Сортировка событий"
                    />
                  </div>
                </div>
                {periodEvents.length > 0 ? (
                  <ListReveal
                    items={periodEvents}
                    enabled={calendarView === "month" || calendarView === "year"}
                  >
                    {(visible) => (
                      <EventList
                        entries={visible}
                        onUpdated={handleEventUpdated}
                        onDeleted={handleEventDeleted}
                        showDate={calendarView !== "day"}
                      />
                    )}
                  </ListReveal>
                ) : (
                  <p className="rounded-xl border border-dashed border-app px-4 py-6 text-sm text-app-subtle">
                    {periodEventsUnsorted.length
                      ? eventAttn && eventColor
                        ? "Нет событий с выбранными фильтрами."
                        : eventAttn
                          ? "Нет событий с этой отметкой."
                          : "Нет событий выбранного цвета."
                      : PERIOD_EVENTS_EMPTY[calendarView]}
                  </p>
                )}
              </section>
              </div>
              )}
        </div>
      </div>

      <ShiftHoursDialog
        open={Boolean(hoursDialog)}
        dateLabel={
          hoursDialog
            ? [
                formatDayTitle(parseDateKey(hoursDialog.date) ?? selectedDay),
                shiftLayers.find((layer) => layer.id === hoursDialog.layerId)
                  ?.name,
              ]
                .filter(Boolean)
                .join(" · ")
            : ""
        }
        hours={
          hoursDialog
            ? dayDurationHours(
                shiftDays.find(
                  (row) =>
                    row.date === hoursDialog.date &&
                    row.layer_id === hoursDialog.layerId,
                ),
              )
            : 0
        }
        busy={hoursBusy}
        onSave={(value) => void handleSaveHours(value)}
        onCancel={() => {
          if (!hoursBusy) setHoursDialog(null);
        }}
      />

      <ShiftBonusDialog
        open={Boolean(bonusDialog)}
        dateLabel={
          bonusDialog
            ? [
                formatDayTitle(parseDateKey(bonusDialog.date) ?? selectedDay),
                shiftLayers.find((layer) => layer.id === bonusDialog.layerId)
                  ?.name,
              ]
                .filter(Boolean)
                .join(" · ")
            : ""
        }
        bonus={
          bonusDialog
            ? bonusForLayer(shiftBonuses, bonusDialog.date, bonusDialog.layerId)
            : null
        }
        busy={bonusBusy}
        onSave={(payload) => void handleSaveBonus(payload)}
        onDelete={
          bonusDialog &&
          bonusForLayer(shiftBonuses, bonusDialog.date, bonusDialog.layerId)
            ? () => void handleDeleteBonus()
            : undefined
        }
        onCancel={() => {
          if (!bonusBusy) setBonusDialog(null);
        }}
      />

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
