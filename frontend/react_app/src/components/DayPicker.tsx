import { useEffect, useId, useMemo, useRef, useState } from "react";

import {
  WEEKDAY_LABELS,
  addMonths,
  buildMonthGrid,
  formatMonthTitle,
  startOfMonth,
  toDateKey,
} from "@/lib/calendar";

function CalendarIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-4 w-4 shrink-0"
      aria-hidden
    >
      <rect x="3.5" y="5" width="17" height="15.5" rx="2" />
      <path d="M8 3.5v3M16 3.5v3M3.5 10h17" />
    </svg>
  );
}

export function DayPicker({
  value,
  label,
  onChange,
  onPickRange,
  align = "center",
}: {
  value: Date;
  label: string;
  onChange: (day: Date) => void;
  onPickRange?: () => void;
  align?: "center" | "start";
}) {
  const panelId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const selectedKey = toDateKey(value);
  const [month, setMonth] = useState(() => startOfMonth(value));
  const cells = useMemo(() => buildMonthGrid(month), [month]);

  useEffect(() => {
    setMonth(startOfMonth(value));
  }, [value]);

  useEffect(() => {
    if (!open) return;
    function onPointerDown(e: PointerEvent) {
      if (rootRef.current?.contains(e.target as Node)) return;
      setOpen(false);
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    window.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="relative min-w-0 flex-1">
      <button
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((next) => !next)}
        className={
          "flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-sm text-app hover:bg-app-surface-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-accent)] " +
          (align === "start" ? "justify-start" : "justify-center")
        }
      >
        <CalendarIcon />
        <span className="truncate capitalize">{label}</span>
      </button>
      {open ? (
        <div
          id={panelId}
          role="dialog"
          aria-label="Выбор даты"
          className="absolute left-1/2 z-30 mt-1 w-[304px] -translate-x-1/2 rounded-xl border border-app bg-app-modal p-3 shadow-app"
        >
          <div className="mb-2 flex items-center justify-between">
            <button
              type="button"
              aria-label="Предыдущий месяц"
              onClick={() => setMonth(addMonths(month, -1))}
              className="flex h-8 w-8 items-center justify-center rounded-md text-app-muted hover:bg-app-surface-muted hover:text-app"
            >
              ‹
            </button>
            <p className="text-sm font-medium capitalize text-app">
              {formatMonthTitle(month)}
            </p>
            <button
              type="button"
              aria-label="Следующий месяц"
              onClick={() => setMonth(addMonths(month, 1))}
              className="flex h-8 w-8 items-center justify-center rounded-md text-app-muted hover:bg-app-surface-muted hover:text-app"
            >
              ›
            </button>
          </div>
          <div className="grid grid-cols-7">
            {WEEKDAY_LABELS.map((name) => (
              <div
                key={name}
                className="h-8 text-center text-[11px] font-medium text-app-subtle"
              >
                {name}
              </div>
            ))}
            {cells.map((cell) => {
              const selected = cell.key === selectedKey;
              return (
                <button
                  key={cell.key}
                  type="button"
                  onClick={() => {
                    onChange(cell.date);
                    setOpen(false);
                  }}
                  className={
                    "h-9 rounded-full text-sm " +
                    (selected
                      ? "bg-[var(--app-accent)] font-semibold text-white"
                      : cell.isToday
                        ? "font-semibold text-app-accent hover:bg-app-surface-muted"
                        : cell.inMonth
                          ? "text-app hover:bg-app-surface-muted"
                          : "text-app-subtle hover:bg-app-surface-muted")
                  }
                >
                  {cell.date.getDate()}
                </button>
              );
            })}
          </div>
          <div className="mt-2 flex items-center justify-between">
            {onPickRange ? (
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  onPickRange();
                }}
                className="rounded-md px-2 py-1 text-xs text-app-accent hover:bg-app-surface-muted hover:underline"
              >
                Период
              </button>
            ) : (
              <span />
            )}
            <button
              type="button"
              onClick={() => {
                onChange(new Date());
                setOpen(false);
              }}
              className="rounded-md px-2 py-1 text-xs text-app-accent hover:bg-app-surface-muted"
            >
              Сегодня
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
