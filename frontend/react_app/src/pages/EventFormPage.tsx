import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";

import { EventForm } from "@/components/EventForm";
import { useToast } from "@/contexts/ToastContext";
import { apiFetch } from "@/lib/api";
import { defaultDueAtDay, dueDateKey, parseDateKey, toDateKey } from "@/lib/calendar";
import type { CalendarEvent } from "@/lib/events";
import { backFromState, backLabel } from "@/lib/nav";
import type { TagOption } from "@/lib/tags";
import { toDatetimeLocalValue } from "@/lib/utils";

function DetailSkeleton() {
  return (
    <div className="overflow-hidden rounded-xl border border-app bg-app-surface">
      <div className="flex animate-pulse">
        <div className="grid min-w-0 flex-1 lg:grid-cols-[minmax(0,1fr)_18rem]">
          <div className="space-y-4 p-5">
            <div className="flex items-center gap-3">
              <div className="h-6 w-6 rounded-full bg-app-border" />
              <div className="h-7 flex-1 rounded bg-app-border" />
            </div>
            <div className="h-24 rounded-lg bg-app-surface-muted" />
          </div>
          <div className="space-y-4 border-t border-app p-5 lg:border-l lg:border-t-0">
            <div className="h-4 w-16 rounded bg-app-border" />
            <div className="h-8 rounded bg-app-border" />
            <div className="h-4 w-20 rounded bg-app-border" />
            <div className="h-20 rounded bg-app-border" />
          </div>
        </div>
      </div>
    </div>
  );
}

export function EventFormPage() {
  const { eventId } = useParams();
  const id = eventId ? Number(eventId) : null;
  const editing = id != null && !Number.isNaN(id);
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { pushToast } = useToast();
  const backTo = backFromState(location.state);
  const queryDay = parseDateKey(searchParams.get("day") ?? "");
  const day = queryDay ?? new Date();
  const defaultStart = toDatetimeLocalValue(defaultDueAtDay(day).toISOString());

  const [event, setEvent] = useState<CalendarEvent | null>(null);
  const [tags, setTags] = useState<TagOption[]>([]);
  const [loading, setLoading] = useState(editing);
  const [error, setError] = useState("");

  const occurrenceKey = editing
    ? queryDay
      ? toDateKey(queryDay)
      : event
        ? dueDateKey(event.start_at)
        : null
    : null;

  useEffect(() => {
    async function loadTags() {
      const res = await apiFetch("/tags/");
      if (res.ok) setTags((await res.json()) as TagOption[]);
    }
    void loadTags();
  }, []);

  useEffect(() => {
    if (!editing) return;
    async function load() {
      try {
        setLoading(true);
        setError("");
        const res = await apiFetch(`/events/${id}/`);
        if (!res.ok) throw new Error("Failed to load event");
        setEvent((await res.json()) as CalendarEvent);
      } catch (e) {
        console.error(e);
        setError("Не удалось загрузить событие");
        pushToast("Не удалось загрузить событие", "error");
      } finally {
        setLoading(false);
      }
    }
    void load();
  }, [editing, id]);

  return (
    <div className="mx-auto max-w-5xl px-3 pb-8 pt-2 sm:px-4 sm:pt-6">
      {error && (
        <div className="chip-danger mb-4 rounded-lg border px-3 py-2 text-sm">
          {error}
        </div>
      )}

      {loading ? (
        <>
          <nav className="mb-4 flex items-center gap-3">
            <Link
              to={backTo}
              className="inline-flex items-center gap-1 text-sm text-app-muted transition-colors hover:text-app-accent"
            >
              <span aria-hidden>←</span>
              {backLabel(backTo)}
            </Link>
          </nav>
          <DetailSkeleton />
        </>
      ) : editing && !event ? (
        <nav className="mb-4 flex items-center gap-3">
          <Link
            to={backTo}
            className="inline-flex items-center gap-1 text-sm text-app-muted transition-colors hover:text-app-accent"
          >
            <span aria-hidden>←</span>
            {backLabel(backTo)}
          </Link>
        </nav>
      ) : (
        <EventForm
          key={event?.id ?? "new"}
          event={event}
          tags={tags}
          defaultStart={defaultStart}
          occurrenceKey={occurrenceKey}
          backTo={backTo}
          backLabel={backLabel(backTo)}
          onSaved={(saved) => {
            if (editing) {
              setEvent(saved);
              return;
            }
            navigate(`/events/${saved.id}`, {
              replace: true,
              state: { from: backTo },
            });
          }}
          onDeleted={() => navigate(backTo, { replace: true })}
        />
      )}
    </div>
  );
}
