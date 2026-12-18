import { useEffect, useMemo, useState } from "react";

import {
  WEEKDAY_LABELS,
  addMonths,
  buildMonthGrid,
  formatMonthTitle,
  parseDateKey,
  startOfMonth,
  toDateKey,
} from "@/lib/calendar";
import { btnPrimary, btnSecondary } from "@/lib/uiClasses";
import { useFocusTrap } from "@/lib/useFocusTrap";
import { formatDateCompact } from "@/lib/utils";

function rangeLabel(from: string, to: string): string {
  const start = parseDateKey(from);
  const end = parseDateKey(to);
  if (!start || !end) return "";
  return `${formatDateCompact(start)} — ${formatDateCompact(end)}`;
}

export function RangePeriodDialog({
  open,
  from,
  to,
  onApply,
  onCancel,
}: {
  open: boolean;
  from: string | null;
  to: string | null;
  onApply: (from: string, to: string) => void;
  onCancel: () => void;
}) {
  const panelRef = useFocusTrap(open);
  const today = useMemo(() => new Date(), []);
  const [draftFrom, setDraftFrom] = useState(from);
  const [draftTo, setDraftTo] = useState(to);
  const [month, setMonth] = useState(() =>
    startOfMonth(parseDateKey(from ?? "") ?? today),
  );
  const cells = useMemo(() => buildMonthGrid(month), [month]);

  useEffect(() => {
    if (!open) return;
    setDraftFrom(from);
    setDraftTo(to);
    setMonth(startOfMonth(parseDateKey(from ?? "") ?? today));
  }, [open, from, to, today]);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        onCancel();
      }
    }
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [open, onCancel]);

  if (!open) return null;

  function pick(key: string) {
    if (!draftFrom || (draftFrom && draftTo)) {
      setDraftFrom(key);
      setDraftTo(null);
      return;
    }
    if (key < draftFrom) {
      setDraftTo(draftFrom);
      setDraftFrom(key);
      return;
    }
    setDraftTo(key);
  }

  const canApply = Boolean(draftFrom && draftTo);

  return (
    <div
      className="overlay-app fixed inset-0 z-[70] flex items-center justify-center p-4"
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onCancel();
      }}
    >
      <div
        ref={panelRef}
        className="w-full max-w-sm rounded-xl border border-app bg-app-modal p-5 shadow-app"
        role="dialog"
        aria-modal="true"
        aria-labelledby="range-period-title"
      >
        <h2 id="range-period-title" className="text-lg font-semibold text-app">
          Период
        </h2>
        <p className="mt-1 text-sm text-app-muted">
          {draftFrom && draftTo
            ? rangeLabel(draftFrom, draftTo)
            : draftFrom
              ? `С ${formatDateCompact(parseDateKey(draftFrom) ?? today)} — выберите дату «по»`
              : "Выберите дату «с», затем «по»"}
        </p>

        <div className="mt-4">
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
              const inRange =
                draftFrom &&
                draftTo &&
                cell.key >= draftFrom &&
                cell.key <= draftTo;
              const isEdge = cell.key === draftFrom || cell.key === draftTo;
              return (
                <button
                  key={cell.key}
                  type="button"
                  onClick={() => pick(cell.key)}
                  className={
                    "h-9 text-sm " +
                    (isEdge
                      ? "rounded-full bg-[var(--app-accent)] font-semibold text-white"
                      : inRange
                        ? "bg-[var(--app-accent)]/15 text-app"
                        : cell.isToday
                          ? "rounded-full font-semibold text-app-accent hover:bg-app-surface-muted"
                          : cell.inMonth
                            ? "rounded-full text-app hover:bg-app-surface-muted"
                            : "rounded-full text-app-subtle hover:bg-app-surface-muted")
                  }
                >
                  {cell.date.getDate()}
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" onClick={onCancel} className={btnSecondary}>
            Отмена
          </button>
          <button
            type="button"
            disabled={!canApply}
            onClick={() => {
              if (!draftFrom || !draftTo) return;
              onApply(draftFrom, draftTo);
            }}
            className={btnPrimary}
          >
            Применить
          </button>
        </div>
      </div>
    </div>
  );
}
