import { useState, type FormEvent } from "react";

import { DateTimeField } from "@/components/DateTimeField";
import {
  EntityDescriptionField,
  EntityPageNav,
  EntitySheet,
  EntitySheetActions,
  EntitySheetHeader,
  EntitySheetMain,
  entityTitleClass,
} from "@/components/EntitySheet";
import { PropertyField } from "@/components/FormFields";
import { TagPicker } from "@/components/TagPicker";
import {
  StatusCycleButton,
  StatusCycleIcon,
  TodoStatusPriorityRow,
  nextPriority,
  nextStatus,
} from "@/components/TodoMarks";
import { useToast } from "@/contexts/ToastContext";
import { apiFetch } from "@/lib/api";
import { TODO_PRIORITIES, getPriorityLabel, getStatusLabel } from "@/lib/labels";
import type { TagOption } from "@/lib/tags";
import { btnPrimary } from "@/lib/uiClasses";
import {
  formatDueCountdown,
  getCalendarDayDiff,
  getPriorityBorderClass,
  isOverdue,
} from "@/lib/utils";

interface TodoFormProps {
  tags: TagOption[];
  onCreated?: (todo: unknown) => void;
  defaultEventDate?: string;
  defaultDueDate?: string;
  backTo?: string;
  backLabel?: string;
}

export function TodoForm({
  tags,
  onCreated,
  defaultEventDate = "",
  defaultDueDate = "",
  backTo = "/",
  backLabel = "Входящие",
}: TodoFormProps) {
  const { pushToast } = useToast();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState("low");
  const [status, setStatus] = useState("todo");
  const [eventDate, setEventDate] = useState(defaultEventDate);
  const [dueDate, setDueDate] = useState(defaultDueDate);
  const [tagIds, setTagIds] = useState<number[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const dueIso = dueDate ? new Date(dueDate).toISOString() : null;
  const overdue = isOverdue(dueIso, status);
  const dueSoon =
    !!dueIso && !overdue && status !== "done" && getCalendarDayDiff(dueIso) === 0;
  const dueLabel = dueIso ? formatDueCountdown(dueIso, status) : null;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) return;

    try {
      setLoading(true);
      setError("");

      const body: Record<string, unknown> = {
        title: trimmed,
        description: description.trim() || undefined,
        priority,
        status,
        recurrence: "never",
      };

      if (eventDate) {
        body.event_date = new Date(eventDate).toISOString();
      }
      if (dueDate) {
        body.due_date = new Date(dueDate).toISOString();
      }
      if (tagIds.length) {
        body.tag_ids = tagIds;
      }

      const res = await apiFetch("/todos/", {
        method: "POST",
        body: JSON.stringify(body),
      });

      if (!res.ok) throw new Error("Failed to create todo");

      const created = await res.json();
      onCreated?.(created);
      pushToast("Задача создана", "success");
    } catch (err) {
      console.error(err);
      setError("Не удалось создать задачу");
      pushToast("Не удалось создать задачу", "error");
    } finally {
      setLoading(false);
    }
  }

  return (
    <EntitySheet
      onSubmit={handleSubmit}
      borderClass={getPriorityBorderClass(priority)}
      toolbar={
        <EntityPageNav
          backTo={backTo}
          backLabel={backLabel}
          saveDisabled={loading || !title.trim()}
          saveBusy={loading}
          saveLabel="Создать задачу"
        />
      }
      main={
        <>
          <EntitySheetHeader
            className="max-lg:order-3"
            mark={
              <StatusCycleButton
                status={status}
                disabled={loading}
                onClick={() => setStatus(nextStatus(status))}
                className="mt-1 hidden lg:inline-flex"
                iconClassName="h-6 w-6"
              />
            }
          >
            <label htmlFor="new-todo-title-input" className="sr-only">
              Название задачи
            </label>
            <input
              id="new-todo-title-input"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className={entityTitleClass + " text-app"}
              placeholder="Название задачи"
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
              <PropertyField label="Событие" htmlFor="new-todo-event">
                <DateTimeField
                  id="new-todo-event"
                  value={eventDate}
                  onChange={setEventDate}
                  emptyLabel="без события"
                />
              </PropertyField>
              <PropertyField label="Срок" htmlFor="new-todo-due">
                {dueLabel ? (
                  <p
                    className={
                      "hidden px-1.5 text-xs lg:block " +
                      (overdue
                        ? "font-medium text-[var(--app-danger)]"
                        : dueSoon
                          ? "font-medium text-app"
                          : "text-app-muted")
                    }
                  >
                    {dueLabel}
                  </p>
                ) : null}
                <DateTimeField
                  id="new-todo-due"
                  value={dueDate}
                  onChange={setDueDate}
                  emptyLabel="без срока"
                />
              </PropertyField>
            </div>

            <div className="max-lg:order-2 lg:hidden">
              <TodoStatusPriorityRow
                status={status}
                priority={priority}
                disabled={loading}
                onStatus={() => setStatus(nextStatus(status))}
                onPriority={() => setPriority(nextPriority(priority))}
              />
            </div>

            <div className="hidden lg:order-1 lg:block">
              <PropertyField label="Статус">
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => setStatus(nextStatus(status))}
                  className="group/status flex w-full items-center gap-2 rounded-md px-1.5 py-1 text-left text-sm text-app hover:bg-app-surface-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-accent)] disabled:opacity-40"
                >
                  <StatusCycleIcon status={status} />
                  {getStatusLabel(status)}
                </button>
              </PropertyField>
            </div>

            <div className="hidden lg:order-2 lg:block">
              <PropertyField label="Приоритет">
                <div className="flex flex-col gap-0.5">
                  {TODO_PRIORITIES.map((value) => {
                    const selected = value === priority;
                    return (
                      <button
                        key={value}
                        type="button"
                        onClick={() => setPriority(value)}
                        aria-pressed={selected}
                        className={
                          "inline-flex items-center rounded-md px-1.5 py-1.5 text-left text-xs transition-colors " +
                          (selected
                            ? "bg-app-surface text-app shadow-sm"
                            : "text-app-subtle hover:bg-app-surface-muted hover:text-app")
                        }
                      >
                        {getPriorityLabel(value)}
                      </button>
                    );
                  })}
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
            </div>
            <EntitySheetActions mobile={false}>
            <button
              type="submit"
              disabled={loading || !title.trim()}
              className={btnPrimary + " w-full"}
            >
              {loading ? "Создаю..." : "Создать задачу"}
            </button>
          </EntitySheetActions>
        </>
      }
    />
  );
}
