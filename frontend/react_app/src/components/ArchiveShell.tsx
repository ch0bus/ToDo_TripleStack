import { useState, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router-dom";

import { ArchiveSearch } from "@/components/ArchiveFilters";
import { DayPicker } from "@/components/DayPicker";
import { ChoiceChip } from "@/components/FormFields";
import { LoadingBar } from "@/components/LoadingBar";
import { RangePeriodDialog } from "@/components/RangePeriodDialog";
import {
  archivePeriodLabel,
  resolveArchiveRange,
  type ArchiveKind,
  type ArchivePeriod,
  type ListCollection,
} from "@/lib/archive";
import { addDays, addMonths, parseDateKey, toDateKey } from "@/lib/calendar";
import { backLabel } from "@/lib/nav";

const PERIODS: { value: Exclude<ArchivePeriod, "custom">; label: string }[] = [
  { value: "week", label: "Неделя" },
  { value: "month", label: "Месяц" },
  { value: "all", label: "Всё" },
];

const TABS: Record<
  ListCollection,
  { kind: ArchiveKind; to: string; label: string }[]
> = {
  archive: [
    { kind: "todos", to: "/archive/todos", label: "Завершённые задачи" },
    { kind: "events", to: "/archive/events", label: "Отмеченные события" },
  ],
  open: [
    { kind: "todos", to: "/open/todos", label: "Задачи" },
    { kind: "events", to: "/open/events", label: "События" },
  ],
};

export function ArchiveShell({
  kind,
  collection = "archive",
  title,
  backTo,
  loading,
  error,
  facts,
  extra,
  tools,
  children,
}: {
  kind: ArchiveKind;
  collection?: ListCollection;
  title: string;
  backTo: string;
  loading?: boolean;
  error?: string;
  facts: string;
  extra?: ReactNode;
  tools?: ReactNode;
  children: ReactNode;
}) {
  const [searchParams, setSearchParams] = useSearchParams();
  const [rangeOpen, setRangeOpen] = useState(false);
  const range = resolveArchiveRange(searchParams);
  const qs = searchParams.toString();
  const suffix = qs ? `?${qs}` : "";
  const tabs = TABS[collection];
  const periodLabel = archivePeriodLabel(
    range.period,
    range.from,
    range.to,
    range.day,
  );

  function setPeriod(next: Exclude<ArchivePeriod, "custom">) {
    setSearchParams(
      (prev) => {
        const params = new URLSearchParams(prev);
        params.delete("from");
        params.delete("to");
        if (next === "week") params.delete("period");
        else params.set("period", next);
        params.delete("page");
        return params;
      },
      { replace: true },
    );
  }

  function setDay(next: Date) {
    setSearchParams(
      (prev) => {
        const params = new URLSearchParams(prev);
        params.delete("from");
        params.delete("to");
        const key = toDateKey(next);
        const today = toDateKey(new Date());
        if (key === today) params.delete("day");
        else params.set("day", key);
        params.delete("page");
        return params;
      },
      { replace: true },
    );
  }

  function setCustomRange(from: string, to: string) {
    setSearchParams(
      (prev) => {
        const params = new URLSearchParams(prev);
        params.set("from", from);
        params.set("to", to);
        params.delete("period");
        params.delete("day");
        params.delete("page");
        return params;
      },
      { replace: true },
    );
  }

  function shift(delta: number) {
    if (range.period === "custom" && range.from && range.to) {
      const start = parseDateKey(range.from);
      const end = parseDateKey(range.to);
      if (!start || !end) return;
      const span =
        Math.round((end.getTime() - start.getTime()) / 86_400_000) + 1;
      setCustomRange(
        toDateKey(addDays(start, delta * span)),
        toDateKey(addDays(end, delta * span)),
      );
      return;
    }
    if (range.period === "month") {
      setDay(addMonths(range.day, delta));
      return;
    }
    setDay(addDays(range.day, delta * 7));
  }

  return (
    <div className="mx-auto min-w-0 max-w-6xl px-4 pt-2 pb-6 md:py-8">
      <div className="relative space-y-6">
        <nav className="flex items-center gap-3">
          <Link
            to={backTo}
            className="inline-flex items-center gap-1 text-sm text-app-muted transition-colors hover:text-app-accent"
          >
            <span aria-hidden>←</span>
            {backLabel(backTo)}
          </Link>
        </nav>

        <div>
          <div className="mb-3 flex flex-wrap items-center gap-1">
            {tabs.map((tab) => (
              <Link
                key={tab.kind}
                to={`${tab.to}${suffix}`}
                state={{ from: backTo }}
                className={
                  "rounded-md px-2 py-1.5 text-sm " +
                  (kind === tab.kind
                    ? "bg-app-surface-muted font-medium text-app"
                    : "text-app-subtle hover:bg-app-surface-muted hover:text-app")
                }
              >
                {tab.label}
              </Link>
            ))}
          </div>
          <h1 className="text-2xl font-semibold">{title}</h1>
          <div className="mt-2 flex items-center gap-1">
            {range.period !== "all" ? (
              <button
                type="button"
                aria-label={
                  range.period === "month"
                    ? "Предыдущий месяц"
                    : range.period === "custom"
                      ? "Предыдущий период"
                      : "Предыдущая неделя"
                }
                onClick={() => shift(-1)}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-app-muted hover:bg-app-surface-muted hover:text-app"
              >
                ‹
              </button>
            ) : null}
            <DayPicker
              value={range.day}
              label={periodLabel}
              onChange={setDay}
              onPickRange={() => setRangeOpen(true)}
            />
            {range.period !== "all" ? (
              <button
                type="button"
                aria-label={
                  range.period === "month"
                    ? "Следующий месяц"
                    : range.period === "custom"
                      ? "Следующий период"
                      : "Следующая неделя"
                }
                onClick={() => shift(1)}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-app-muted hover:bg-app-surface-muted hover:text-app"
              >
                ›
              </button>
            ) : null}
          </div>
          <div className="mt-3 flex flex-wrap gap-1" role="group" aria-label="Период">
            {PERIODS.map((option) => (
              <ChoiceChip
                key={option.value}
                selected={range.period === option.value}
                onClick={() => setPeriod(option.value)}
              >
                {option.label}
              </ChoiceChip>
            ))}
            <ChoiceChip
              selected={range.period === "custom"}
              onClick={() => setRangeOpen(true)}
            >
              Период
            </ChoiceChip>
          </div>
          <RangePeriodDialog
            open={rangeOpen}
            from={range.from}
            to={range.to}
            onCancel={() => setRangeOpen(false)}
            onApply={(from, to) => {
              setCustomRange(from, to);
              setRangeOpen(false);
            }}
          />
          {extra}
          <div className="mt-3">
            <ArchiveSearch />
          </div>
          <div className="pointer-events-none absolute inset-x-0 z-10">
            <LoadingBar active={Boolean(loading)} />
          </div>
        </div>

        {error && (
          <div className="rounded-md border border-red-700 bg-red-900/40 px-3 py-2 text-sm text-red-200">
            {error}
          </div>
        )}

        {facts || tools ? (
          <div
            className={
              "flex flex-wrap items-center justify-between gap-2" +
              (!facts ? " max-sm:hidden" : "")
            }
          >
            {facts ? <p className="text-sm text-app-muted">{facts}</p> : <span />}
            {tools ? (
              <div className="hidden items-center gap-2 sm:flex">{tools}</div>
            ) : null}
          </div>
        ) : null}

        <div
          className={loading ? "pointer-events-none opacity-50" : ""}
          aria-busy={loading}
        >
          {children}
        </div>
      </div>
    </div>
  );
}
