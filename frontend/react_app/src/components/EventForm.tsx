import { useEffect, useState, type CSSProperties, type FormEvent } from "react";

import { ConfirmDialog } from "@/components/ConfirmDialog";
import { DateTimeField } from "@/components/DateTimeField";
import {
  EntityDescriptionField,
  EntityPageNav,
  EntitySheet,
  EntitySheetActions,
  EntitySheetHeader,
  EntitySheetMain,
  entityDeleteClass,
  entityTitleClass,
} from "@/components/EntitySheet";
import { EventAttendanceColorRow, EventIcon } from "@/components/EventIcon";
import { PropertyField } from "@/components/FormFields";
import { TagPicker } from "@/components/TagPicker";
import { useToast } from "@/contexts/ToastContext";
import { apiFetch } from "@/lib/api";
import { dueDateKey } from "@/lib/calendar";
import {
  DEFAULT_EVENT_COLOR,
  EVENT_COLOR_PRESETS,
  isEventOccurrenceAttended,
  nextEventColor,
  type CalendarEvent,
} from "@/lib/events";
import { isHexColor } from "@/lib/shifts";
import type { TagOption } from "@/lib/tags";
import { btnPrimary } from "@/lib/uiClasses";
import { formatDateStamp, toDatetimeLocalValue } from "@/lib/utils";

interface EventFormProps {
  event?: CalendarEvent | null;
  tags: TagOption[];
  defaultStart?: string;
  occurrenceKey?: string | null;
  backTo?: string;
  backLabel?: string;
  onSaved?: (event: CalendarEvent) => void;
  onDeleted?: () => void;
}

function sameIdSet(a: number[], b: number[]): boolean {
  if (a.length !== b.length) return false;
  const set = new Set(a);
  return b.every((id) => set.has(id));
}

export function EventForm({
  event,
  tags,
  defaultStart = "",
  occurrenceKey,
  backTo = "/",
  backLabel = "Входящие",
  onSaved,
  onDeleted,
}: EventFormProps) {
  const { pushToast } = useToast();
  const editing = !!event;
  const [title, setTitle] = useState(event?.title ?? "");
  const [description, setDescription] = useState(event?.description ?? "");
  const [startAt, setStartAt] = useState(
    event ? toDatetimeLocalValue(event.start_at) : defaultStart,
  );
  const [endAt, setEndAt] = useState(
    event ? toDatetimeLocalValue(event.end_at) : "",
  );
  const [allDay, setAllDay] = useState(event?.all_day ?? false);
  const [color, setColor] = useState(event?.color || DEFAULT_EVENT_COLOR);
  const [tagIds, setTagIds] = useState<number[]>(
    () => event?.tags?.map((tag) => tag.id) ?? [],
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!event) return;
    setTitle(event.title);
    setDescription(event.description ?? "");
    setStartAt(toDatetimeLocalValue(event.start_at));
    setEndAt(toDatetimeLocalValue(event.end_at));
    setAllDay(event.all_day);
    setColor(event.color || DEFAULT_EVENT_COLOR);
    setTagIds(event.tags?.map((tag) => tag.id) ?? []);
  }, [event?.id]);

  const occKey =
    occurrenceKey || (event ? dueDateKey(event.start_at) : null);
  const attended =
    !!event && !!occKey && isEventOccurrenceAttended(event, occKey);

  const dirty = event
    ? title !== event.title ||
      description !== (event.description ?? "") ||
      startAt !== toDatetimeLocalValue(event.start_at) ||
      endAt !== toDatetimeLocalValue(event.end_at) ||
      allDay !== event.all_day ||
      color !== (event.color || DEFAULT_EVENT_COLOR) ||
      !sameIdSet(tagIds, event.tags?.map((tag) => tag.id) ?? [])
    : true;

  async function save() {
    const trimmed = title.trim();
    if (!trimmed || !startAt) return;
    if (editing && !dirty) return;
    if (!isHexColor(color)) {
      setError("Цвет в формате #RRGGBB.");
      return;
    }
    const startIso = new Date(startAt).toISOString();
    const endIso = endAt ? new Date(endAt).toISOString() : null;
    if (endIso && new Date(endIso) < new Date(startIso)) {
      setError("Конец не может быть раньше начала.");
      return;
    }

    try {
      setLoading(true);
      setError("");
      const body: Record<string, unknown> = {
        title: trimmed,
        description: description.trim(),
        start_at: startIso,
        end_at: endIso,
        all_day: allDay,
        color,
        tag_ids: tagIds,
      };
      if (!event) body.recurrence = "never";
      const res = await apiFetch(event ? `/events/${event.id}/` : "/events/", {
        method: event ? "PATCH" : "POST",
        body: JSON.stringify(body),
      });
      if (!res.ok) throw new Error("save failed");
      const saved = (await res.json()) as CalendarEvent;
      onSaved?.(saved);
      pushToast(editing ? "Событие сохранено" : "Событие создано", "success");
    } catch (err) {
      console.error(err);
      setError("Не удалось сохранить событие");
      pushToast("Не удалось сохранить событие", "error");
    } finally {
      setLoading(false);
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    await save();
  }

  async function toggleAttendance() {
    if (!event || !occKey) return;
    const next = !attended;
    try {
      setLoading(true);
      const res = await apiFetch(`/events/${event.id}/attendance/`, {
        method: "PUT",
        body: JSON.stringify({
          occurrence_date: occKey,
          attended: next,
        }),
      });
      if (!res.ok) throw new Error("attendance failed");
      onSaved?.((await res.json()) as CalendarEvent);
    } catch (err) {
      console.error(err);
      pushToast("Не удалось отметить посещение", "error");
    } finally {
      setLoading(false);
    }
  }

  async function remove() {
    if (!event) return;
    try {
      setLoading(true);
      const res = await apiFetch(`/events/${event.id}/`, { method: "DELETE" });
      if (!res.ok && res.status !== 204) throw new Error("delete failed");
      pushToast("Событие удалено", "success");
      onDeleted?.();
    } catch (err) {
      console.error(err);
      pushToast("Не удалось удалить событие", "error");
      setLoading(false);
      setConfirmDelete(false);
    }
  }

  const stripe = isHexColor(color) ? color : DEFAULT_EVENT_COLOR;
  const saveDisabled = loading || !title.trim() || !startAt || (editing && !dirty);

  return (
    <>
      <EntitySheet
        onSubmit={handleSubmit}
        borderClass="entity-frame"
        frameStyle={{ "--entity-frame-color": stripe } as CSSProperties}
        toolbar={
          <EntityPageNav
            backTo={backTo}
            backLabel={backLabel}
            saveDisabled={saveDisabled}
            saveBusy={loading}
            saveLabel={editing ? "Сохранить" : "Создать событие"}
            onDelete={editing ? () => setConfirmDelete(true) : undefined}
            deleteDisabled={loading}
          />
        }
        main={
          <>
            <EntitySheetHeader
              className="max-lg:order-3"
              mark={
                editing ? (
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => void toggleAttendance()}
                    className="mt-1 hidden rounded-md p-0.5 hover:bg-app-surface-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-accent)] disabled:opacity-40 lg:inline-flex"
                    aria-label={
                      attended ? "Снять отметку посещения" : "Отметить посещение"
                    }
                    aria-pressed={attended}
                  >
                    <EventIcon
                      className="h-6 w-6 shrink-0"
                      color={stripe}
                      attended={attended}
                    />
                  </button>
                ) : (
                  <EventIcon
                    className="mt-1 hidden h-6 w-6 shrink-0 lg:block"
                    color={stripe}
                  />
                )
              }
            >
              <label htmlFor="event-title-input" className="sr-only">
                Название события
              </label>
              <input
                id="event-title-input"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className={
                  entityTitleClass +
                  (attended ? " text-app-subtle" : " text-app")
                }
                placeholder="Название события"
                required
              />
            </EntitySheetHeader>
            <EntitySheetMain error={error} className="max-lg:order-5">
              <EntityDescriptionField
                value={description}
                onChange={setDescription}
                collapsibleEmpty
              />
            </EntitySheetMain>
          </>
        }
        aside={
          <>
            <div className="max-lg:contents lg:flex lg:flex-1 lg:flex-col lg:gap-5 lg:px-5 lg:py-5">
              <div className="grid max-lg:order-1 grid-cols-2 gap-2 px-4 pt-4 lg:order-3 lg:grid-cols-1 lg:gap-5 lg:p-0">
                <PropertyField label="Начало" htmlFor="event-start">
                  <DateTimeField
                    id="event-start"
                    value={startAt}
                    onChange={setStartAt}
                    emptyLabel="Выберите дату"
                  />
                </PropertyField>
                <PropertyField label="Конец" htmlFor="event-end">
                  <DateTimeField
                    id="event-end"
                    value={endAt}
                    onChange={setEndAt}
                    emptyLabel="без конца"
                  />
                </PropertyField>
                <label className="col-span-2 flex items-center gap-2 px-1.5 text-sm text-app lg:col-span-1">
                  <input
                    type="checkbox"
                    checked={allDay}
                    onChange={(e) => setAllDay(e.target.checked)}
                    className="rounded border-app"
                  />
                  Весь день
                </label>
              </div>

              <div className="max-lg:order-2 lg:hidden">
                <EventAttendanceColorRow
                  color={stripe}
                  attended={attended}
                  canToggleAttendance={editing}
                  disabled={loading}
                  onAttendance={() => void toggleAttendance()}
                  onColor={() => setColor(nextEventColor(color))}
                />
              </div>

              {editing ? (
                <div className="hidden lg:order-1 lg:block">
                  <PropertyField label="Посещение">
                    <button
                      type="button"
                      disabled={loading}
                      onClick={() => void toggleAttendance()}
                      className="flex w-full items-center gap-2 rounded-md px-1.5 py-1 text-left text-sm text-app hover:bg-app-surface-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-accent)] disabled:opacity-40"
                      aria-pressed={attended}
                    >
                      <EventIcon
                        className="h-5 w-5 shrink-0"
                        color={stripe}
                        attended={attended}
                      />
                      {attended ? "Были" : "Не отмечено"}
                    </button>
                  </PropertyField>
                </div>
              ) : null}

              <div className="hidden lg:order-2 lg:block">
                <PropertyField label="Цвет">
                  <div className="flex flex-wrap items-center gap-2">
                    {EVENT_COLOR_PRESETS.map((value) => (
                      <button
                        key={value}
                        type="button"
                        aria-label={value}
                        aria-pressed={color === value}
                        onClick={() => setColor(value)}
                        className={
                          "h-6 w-6 rounded-full border " +
                          (color === value
                            ? "border-app-strong ring-2 ring-[var(--app-accent)]"
                            : "border-app")
                        }
                        style={{ backgroundColor: value }}
                      />
                    ))}
                    <input
                      type="color"
                      value={isHexColor(color) ? color : DEFAULT_EVENT_COLOR}
                      onChange={(e) => setColor(e.target.value)}
                      className="h-6 w-8 cursor-pointer rounded border border-app bg-transparent"
                      aria-label="Свой цвет"
                    />
                  </div>
                </PropertyField>
              </div>

              <div className="max-lg:order-4 lg:order-5">
                <TagPicker
                  compact
                  tags={tags}
                  selectedIds={tagIds}
                  onToggle={(id) =>
                    setTagIds((prev) =>
                      prev.includes(id)
                        ? prev.filter((tagId) => tagId !== id)
                        : [...prev, id],
                    )
                  }
                />
              </div>

              {event?.created_at ? (
                <div className="max-lg:order-6 px-4 pb-2 lg:order-4 lg:px-0 lg:pb-0">
                  <PropertyField label="Создано">
                    <p
                      title={new Date(event.created_at).toLocaleString()}
                      className="px-1.5 text-sm text-app-muted"
                    >
                      {formatDateStamp(event.created_at)}
                    </p>
                  </PropertyField>
                </div>
              ) : null}
            </div>
            <EntitySheetActions mobile={false}>
              {!editing || dirty ? (
                <button
                  type="submit"
                  disabled={saveDisabled}
                  className={btnPrimary + " w-full"}
                >
                  {loading
                    ? editing
                      ? "Сохранение..."
                      : "Создаю..."
                    : editing
                      ? "Сохранить"
                      : "Создать событие"}
                </button>
              ) : null}
              {editing ? (
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => setConfirmDelete(true)}
                  className={entityDeleteClass}
                >
                  Удалить
                </button>
              ) : null}
            </EntitySheetActions>
          </>
        }
      />
      <ConfirmDialog
        open={confirmDelete}
        title="Удалить событие?"
        message={
          event ? `«${event.title}» будет удалено.` : "Событие будет удалено."
        }
        loading={loading}
        onConfirm={() => void remove()}
        onCancel={() => setConfirmDelete(false)}
      />
    </>
  );
}
