import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useLocation, useSearchParams } from "react-router-dom";

import { ChoiceChip } from "@/components/FormFields";
import { PriorityMark } from "@/components/TodoMarks";
import { useAppShell } from "@/contexts/AppShellContext";
import { resolveNotesRange, type NotesPeriod } from "@/lib/dayNotes";
import { EVENT_SORT_OPTIONS } from "@/lib/events";
import {
  PRIORITY_SELECT_OPTIONS,
  STATUS_SELECT_OPTIONS,
} from "@/lib/labels";
import { TODO_SORT_OPTIONS } from "@/lib/todoSort";
import { useFocusTrap } from "@/lib/useFocusTrap";

const LIST_PARAMS = [
  "priority",
  "status",
  "overdue",
  "sort",
  "ecolor",
  "eattn",
  "esort",
  "page",
] as const;

const NOTE_PARAMS = ["period", "from", "to", "tag"] as const;

const NOTE_PERIODS: { value: Exclude<NotesPeriod, "custom">; label: string }[] = [
  { value: "week", label: "Неделя" },
  { value: "month", label: "Месяц" },
  { value: "year", label: "Год" },
  { value: "all", label: "Всё" },
];

const EVENT_ATTN_OPTIONS = [
  { value: "open", label: "Не отмечены" },
  { value: "attended", label: "Были" },
  { value: "missed", label: "Пропущено" },
  { value: "all", label: "Все" },
] as const;

const footerIconBtnClass =
  "inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-app-muted hover:bg-app-surface-muted hover:text-app focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-accent)] disabled:pointer-events-none disabled:opacity-30";

function FilterIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-5 w-5"
      aria-hidden
    >
      <path d="M4 5h16l-6.5 8v5l-3 1.5v-6.5L4 5z" />
    </svg>
  );
}

function CloseGlyph() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-5 w-5"
      aria-hidden
    >
      <path d="M18 6 6 18" />
      <path d="m6 6 12 12" />
    </svg>
  );
}

function ResetGlyph() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-5 w-5"
      aria-hidden
    >
      <path d="M3 12a9 9 0 1 0 3-6.7" />
      <path d="M3 4v5h5" />
    </svg>
  );
}

function listTabFromPath(pathname: string): "todos" | "events" {
  if (pathname.includes("/events")) return "events";
  return "todos";
}

function todoSortDefault(pathname: string): string {
  return pathname.startsWith("/calendar") ? "due" : "new";
}

function eventSortDefault(pathname: string): string {
  return pathname.startsWith("/archive/events") ? "new" : "start";
}

function eventAttnDefault(pathname: string): string {
  return pathname.startsWith("/open/events") ? "open" : "all";
}

function listFiltersActive(params: URLSearchParams): boolean {
  return LIST_PARAMS.some((key) => key !== "page" && params.get(key));
}

function notesFiltersActive(params: URLSearchParams): boolean {
  return Boolean(params.get("tag") || resolveNotesRange(params).period !== "all");
}

export function MobileListFilter() {
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const { eventColors, noteTags } = useAppShell();
  const onNotes = location.pathname === "/notes";
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<"todos" | "events">(() =>
    listTabFromPath(location.pathname),
  );
  const panelRef = useFocusTrap(open);

  const active = onNotes
    ? notesFiltersActive(searchParams)
    : listFiltersActive(searchParams);
  const notesRange = resolveNotesRange(searchParams);
  const noteTag = searchParams.get("tag") ?? "";
  const status = searchParams.get("status") ?? "";
  const overdue = searchParams.get("overdue") ?? "";
  const priority = searchParams.get("priority") ?? "";
  const sortDefault = todoSortDefault(location.pathname);
  const todoSort = searchParams.get("sort") || sortDefault;
  const eventColor = searchParams.get("ecolor") ?? "";
  const attnDefault = eventAttnDefault(location.pathname);
  const eventAttn = searchParams.get("eattn") || attnDefault;
  const esortDefault = eventSortDefault(location.pathname);
  const eventSort = searchParams.get("esort") || esortDefault;
  const colorSwatches = eventColor && !eventColors.includes(eventColor)
    ? [eventColor, ...eventColors]
    : eventColors;

  useEffect(() => {
    if (!open) return;
    setTab(listTabFromPath(location.pathname));
  }, [open, location.pathname]);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopImmediatePropagation();
        setOpen(false);
      }
    }
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [open]);

  function patch(mutate: (params: URLSearchParams) => void) {
    setSearchParams(
      (prev) => {
        const params = new URLSearchParams(prev);
        mutate(params);
        params.delete("page");
        return params;
      },
      { replace: true },
    );
  }

  function setParam(name: string, value: string) {
    patch((params) => {
      if (value) params.set(name, value);
      else params.delete(name);
    });
  }

  function setTodoStatus(next: string, nextOverdue = "") {
    patch((params) => {
      if (next) params.set("status", next);
      else params.delete("status");
      if (nextOverdue) params.set("overdue", nextOverdue);
      else params.delete("overdue");
    });
  }

  function setSort(name: string, value: string, fallback: string) {
    setParam(name, value === fallback ? "" : value);
  }

  function resetList() {
    patch((params) => {
      for (const key of onNotes ? NOTE_PARAMS : LIST_PARAMS) params.delete(key);
    });
  }

  function setNotePeriod(next: Exclude<NotesPeriod, "custom">) {
    patch((params) => {
      params.delete("from");
      params.delete("to");
      if (next === "all") params.delete("period");
      else params.set("period", next);
    });
  }

  const sheet =
    open &&
    createPortal(
      <div
        className="overlay-app fixed inset-0 z-[60] flex items-end sm:hidden"
        role="presentation"
        onMouseDown={(e) => {
          if (e.target === e.currentTarget) setOpen(false);
        }}
      >
        <div
          ref={panelRef}
          role="dialog"
          aria-modal="true"
          aria-label="Фильтр"
          className="flex max-h-[min(85dvh,36rem)] w-full flex-col rounded-t-2xl border border-app bg-app-modal shadow-app"
          style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}
        >
          <div className="mx-auto mt-2 h-1 w-10 rounded-full bg-app-border" />
          <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">
            {onNotes ? (
              <div className="space-y-4">
                <section className="space-y-1.5">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-app-subtle">
                    Период
                  </p>
                  <div className="flex flex-wrap gap-1" role="group" aria-label="Период">
                    {NOTE_PERIODS.map((option) => (
                      <ChoiceChip
                        key={option.value}
                        selected={notesRange.period === option.value}
                        onClick={() => setNotePeriod(option.value)}
                      >
                        {option.label}
                      </ChoiceChip>
                    ))}
                  </div>
                </section>
                {noteTags.length > 0 ? (
                  <section className="space-y-1.5">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-app-subtle">
                      Тег
                    </p>
                    <div className="flex flex-wrap gap-1" role="group" aria-label="Тег">
                      <ChoiceChip
                        selected={!noteTag}
                        onClick={() => setParam("tag", "")}
                      >
                        Все
                      </ChoiceChip>
                      {noteTags.map((option) => (
                        <ChoiceChip
                          key={option.id}
                          selected={noteTag === String(option.id)}
                          onClick={() =>
                            setParam(
                              "tag",
                              noteTag === String(option.id)
                                ? ""
                                : String(option.id),
                            )
                          }
                        >
                          {option.tag_name}
                        </ChoiceChip>
                      ))}
                    </div>
                  </section>
                ) : null}
              </div>
            ) : tab === "todos" ? (
              <div className="space-y-4">
                <section className="space-y-1.5">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-app-subtle">
                    Статус
                  </p>
                  <div className="flex flex-wrap gap-1" role="group" aria-label="Статус">
                    <ChoiceChip
                      selected={!status && !overdue}
                      onClick={() => setTodoStatus("")}
                    >
                      Открытые
                    </ChoiceChip>
                    {STATUS_SELECT_OPTIONS.filter(
                      (option) => option.value !== "done",
                    ).map((option) => (
                      <ChoiceChip
                        key={option.value}
                        selected={status === option.value && !overdue}
                        onClick={() =>
                          setTodoStatus(
                            status === option.value && !overdue
                              ? ""
                              : option.value,
                          )
                        }
                      >
                        {option.label}
                      </ChoiceChip>
                    ))}
                    <ChoiceChip
                      selected={overdue === "1"}
                      onClick={() =>
                        setTodoStatus("", overdue === "1" ? "" : "1")
                      }
                    >
                      Просрочено
                    </ChoiceChip>
                    <ChoiceChip
                      selected={status === "done"}
                      onClick={() =>
                        setTodoStatus(status === "done" ? "" : "done")
                      }
                    >
                      Готово
                    </ChoiceChip>
                    <ChoiceChip
                      selected={status === "all"}
                      onClick={() =>
                        setTodoStatus(status === "all" ? "" : "all")
                      }
                    >
                      Все
                    </ChoiceChip>
                  </div>
                </section>
                <section className="space-y-1.5">
                  <div className="flex items-center gap-1.5">
                    <PriorityMark priority={priority} />
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-app-subtle">
                      Приоритет
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-1" role="group" aria-label="Приоритет">
                    <ChoiceChip
                      selected={!priority}
                      onClick={() => setParam("priority", "")}
                    >
                      Все
                    </ChoiceChip>
                    {PRIORITY_SELECT_OPTIONS.map((option) => (
                      <ChoiceChip
                        key={option.value}
                        selected={priority === option.value}
                        onClick={() =>
                          setParam(
                            "priority",
                            priority === option.value ? "" : option.value,
                          )
                        }
                      >
                        {option.label}
                      </ChoiceChip>
                    ))}
                  </div>
                </section>
                <section className="space-y-1.5">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-app-subtle">
                    Сортировка
                  </p>
                  <div className="flex flex-wrap gap-1" role="group" aria-label="Сортировка задач">
                    {TODO_SORT_OPTIONS.map((option) => (
                      <ChoiceChip
                        key={option.value}
                        selected={todoSort === option.value}
                        onClick={() =>
                          setSort("sort", option.value, sortDefault)
                        }
                      >
                        {option.label}
                      </ChoiceChip>
                    ))}
                  </div>
                </section>
              </div>
            ) : (
              <div className="space-y-4">
                <section className="space-y-1.5">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-app-subtle">
                    Отметка
                  </p>
                  <div className="flex flex-wrap gap-1" role="group" aria-label="Отметка">
                    {EVENT_ATTN_OPTIONS.map((option) => (
                      <ChoiceChip
                        key={option.value}
                        selected={eventAttn === option.value}
                        onClick={() =>
                          setSort(
                            "eattn",
                            eventAttn === option.value
                              ? attnDefault
                              : option.value,
                            attnDefault,
                          )
                        }
                      >
                        {option.label}
                      </ChoiceChip>
                    ))}
                  </div>
                </section>
                <section className="space-y-1.5">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-app-subtle">
                    Цвет
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <ChoiceChip
                      selected={!eventColor}
                      onClick={() => setParam("ecolor", "")}
                    >
                      Все
                    </ChoiceChip>
                    {colorSwatches.map((color) => {
                      const selected = eventColor === color;
                      return (
                        <button
                          key={color}
                          type="button"
                          aria-label={color}
                          aria-pressed={selected}
                          onClick={() =>
                            setParam("ecolor", selected ? "" : color)
                          }
                          className={
                            "h-7 w-7 rounded-full border " +
                            (selected
                              ? "border-app-strong ring-2 ring-[var(--app-accent)]"
                              : "border-app")
                          }
                          style={{ backgroundColor: color }}
                        />
                      );
                    })}
                  </div>
                </section>
                <section className="space-y-1.5">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-app-subtle">
                    Сортировка
                  </p>
                  <div className="flex flex-wrap gap-1" role="group" aria-label="Сортировка событий">
                    {EVENT_SORT_OPTIONS.map((option) => (
                      <ChoiceChip
                        key={option.value}
                        selected={eventSort === option.value}
                        onClick={() =>
                          setSort("esort", option.value, esortDefault)
                        }
                      >
                        {option.label}
                      </ChoiceChip>
                    ))}
                  </div>
                </section>
              </div>
            )}
          </div>
          <div className="flex items-center gap-1 border-t border-app px-2 py-2">
            <button
              type="button"
              aria-label="Скрыть фильтр"
              onClick={() => setOpen(false)}
              className={footerIconBtnClass}
            >
              <CloseGlyph />
            </button>
            {onNotes ? (
              <div className="min-w-0 flex-1" />
            ) : (
              <div
                className="flex min-w-0 flex-1 items-center justify-center gap-3"
                role="tablist"
                aria-label="Тип списка"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={tab === "todos"}
                  onClick={() => setTab("todos")}
                  className={
                    "text-sm " +
                    (tab === "todos"
                      ? "font-medium text-app"
                      : "text-app-accent hover:underline")
                  }
                >
                  Задачи
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={tab === "events"}
                  onClick={() => setTab("events")}
                  className={
                    "text-sm " +
                    (tab === "events"
                      ? "font-medium text-app"
                      : "text-app-accent hover:underline")
                  }
                >
                  События
                </button>
              </div>
            )}
            <button
              type="button"
              aria-label="Сбросить фильтр"
              disabled={!active}
              onClick={resetList}
              className={footerIconBtnClass}
            >
              <ResetGlyph />
            </button>
          </div>
        </div>
      </div>,
      document.body,
    );

  return (
    <>
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label="Фильтр"
        onClick={() => setOpen((value) => !value)}
        className={
          "mobile-bottom-nav-tab " +
          (active || open ? "text-app" : "text-app-muted")
        }
      >
        <span className="relative flex h-5 w-5 items-center justify-center">
          <FilterIcon />
          {active ? (
            <span
              className="absolute -right-0.5 -top-0.5 h-1.5 w-1.5 rounded-full bg-[var(--app-accent)]"
              aria-hidden
            />
          ) : null}
        </span>
        <span>Фильтр</span>
      </button>
      {sheet}
    </>
  );
}
