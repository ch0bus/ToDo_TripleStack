import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";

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
import { PropertyField } from "@/components/FormFields";
import { TagPicker } from "@/components/TagPicker";
import type { TodoRow } from "@/components/TodoList";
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
  formatDateStamp,
  formatDueCountdown,
  getCalendarDayDiff,
  getPriorityBorderClass,
  isOverdue,
  toDatetimeLocalValue,
} from "@/lib/utils";

export type TodoEditData = TodoRow;

interface TodoEditFormProps {
  todo: TodoEditData;
  tags: TagOption[];
  onSaved: (todo: TodoEditData) => void;
  backTo?: string;
  backLabel?: string;
  children?: ReactNode;
}

function sameIdSet(a: number[], b: number[]): boolean {
  if (a.length !== b.length) return false;
  const set = new Set(a);
  return b.every((id) => set.has(id));
}

export function TodoEditForm({
  todo,
  tags,
  onSaved,
  backTo = "/",
  backLabel = "Входящие",
  children,
}: TodoEditFormProps) {
  const { pushToast } = useToast();
  const navigate = useNavigate();
  const [title, setTitle] = useState(todo.title);
  const [description, setDescription] = useState(todo.description ?? "");
  const [priority, setPriority] = useState(todo.priority);
  const [status, setStatus] = useState(todo.status);
  const [eventDate, setEventDate] = useState(() =>
    toDatetimeLocalValue(todo.event_date),
  );
  const [dueDate, setDueDate] = useState(() => toDatetimeLocalValue(todo.due_date));
  const [tagIds, setTagIds] = useState<number[]>(
    () => todo.tags?.map((t) => t.id) ?? [],
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    setTitle(todo.title);
    setDescription(todo.description ?? "");
    setPriority(todo.priority);
    setStatus(todo.status);
    setEventDate(toDatetimeLocalValue(todo.event_date));
    setDueDate(toDatetimeLocalValue(todo.due_date));
    setTagIds(todo.tags?.map((t) => t.id) ?? []);
  }, [todo.id]);

  const dueIso = dueDate ? new Date(dueDate).toISOString() : null;
  const overdue = isOverdue(dueIso, status);
  const dueSoon =
    !!dueIso && !overdue && status !== "done" && getCalendarDayDiff(dueIso) === 0;
  const dueLabel = dueIso ? formatDueCountdown(dueIso, status) : "без срока";
  const isDone = status === "done";

  const dirty =
    title !== todo.title ||
    description !== (todo.description ?? "") ||
    priority !== todo.priority ||
    status !== todo.status ||
    eventDate !== toDatetimeLocalValue(todo.event_date) ||
    dueDate !== toDatetimeLocalValue(todo.due_date) ||
    !sameIdSet(tagIds, todo.tags?.map((t) => t.id) ?? []);

  function toggleTag(id: number) {
    setTagIds((prev) =>
      prev.includes(id) ? prev.filter((tagId) => tagId !== id) : [...prev, id],
    );
  }

  async function save() {
    const trimmed = title.trim();
    if (!trimmed || !dirty) return;

    try {
      setLoading(true);
      setError("");

      const res = await apiFetch(`/todos/${todo.id}/`, {
        method: "PATCH",
        body: JSON.stringify({
          title: trimmed,
          description: description.trim(),
          priority,
          status,
          event_date: eventDate ? new Date(eventDate).toISOString() : null,
          due_date: dueDate ? new Date(dueDate).toISOString() : null,
          tag_ids: tagIds,
        }),
      });

      if (!res.ok) throw new Error("Failed to update todo");

      const updated = (await res.json()) as TodoEditData;
      setTitle(updated.title);
      setDescription(updated.description ?? "");
      setPriority(updated.priority);
      setStatus(updated.status);
      setEventDate(toDatetimeLocalValue(updated.event_date));
      setDueDate(toDatetimeLocalValue(updated.due_date));
      setTagIds(updated.tags?.map((t) => t.id) ?? []);
      onSaved(updated);
      pushToast("Изменения сохранены", "success");
    } catch (err) {
      console.error(err);
      setError("Не удалось сохранить задачу");
      pushToast("Не удалось сохранить задачу", "error");
    } finally {
      setLoading(false);
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    await save();
  }

  async function remove() {
    try {
      setLoading(true);
      const res = await apiFetch(`/todos/${todo.id}/`, { method: "DELETE" });
      if (!res.ok && res.status !== 204) throw new Error("delete failed");
      pushToast("Задача удалена", "success");
      navigate("/");
    } catch (err) {
      console.error(err);
      pushToast("Не удалось удалить задачу", "error");
      setLoading(false);
      setConfirmDelete(false);
    }
  }

  const deleteButton = (
    <button
      type="button"
      disabled={loading}
      onClick={() => setConfirmDelete(true)}
      className={entityDeleteClass}
    >
      Удалить
    </button>
  );

  return (
    <>
      <EntitySheet
        onSubmit={handleSubmit}
        borderClass={getPriorityBorderClass(priority)}
        toolbar={
          <EntityPageNav
            backTo={backTo}
            backLabel={backLabel}
            saveDisabled={loading || !dirty || !title.trim()}
            saveBusy={loading}
            onDelete={() => setConfirmDelete(true)}
            deleteDisabled={loading}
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
              <label htmlFor="todo-title" className="sr-only">
                Заголовок
              </label>
              <input
                id="todo-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className={
                  entityTitleClass +
                  (isDone ? " text-app-subtle line-through" : " text-app")
                }
                placeholder="Название задачи"
                required
              />
            </EntitySheetHeader>
            <EntitySheetMain error={error} className="max-lg:order-5">
              <EntityDescriptionField
                id="todo-desc"
                value={description}
                onChange={setDescription}
                collapsibleEmpty
              />
            </EntitySheetMain>
            <div className="max-lg:order-6">{children}</div>
          </>
        }
        aside={
          <>
            <div className="max-lg:contents lg:flex lg:flex-1 lg:flex-col lg:gap-5 lg:px-5 lg:py-5">
              <div className="grid max-lg:order-1 grid-cols-2 gap-2 px-4 pt-4 lg:order-3 lg:grid-cols-1 lg:gap-5 lg:p-0">
                <PropertyField label="Событие" htmlFor="todo-event">
                  <DateTimeField
                    id="todo-event"
                    value={eventDate}
                    onChange={setEventDate}
                    emptyLabel="без события"
                  />
                </PropertyField>
                <PropertyField label="Срок" htmlFor="todo-due">
                  <p
                    title={dueIso ? new Date(dueIso).toLocaleString() : undefined}
                    className={
                      "hidden px-1.5 text-sm lg:block " +
                      (overdue
                        ? "font-medium text-[var(--app-danger)]"
                        : dueSoon
                          ? "font-medium text-app"
                          : "text-app-muted")
                    }
                  >
                    {dueLabel}
                  </p>
                  <DateTimeField
                    id="todo-due"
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
                  onToggle={toggleTag}
                />
              </div>

              <div className="max-lg:order-7 space-y-3 px-4 pb-2 lg:order-4 lg:px-0 lg:pb-0">
                {todo.created_at ? (
                  <PropertyField label="Создана">
                    <p
                      title={new Date(todo.created_at).toLocaleString()}
                      className="px-1.5 text-sm text-app-muted"
                    >
                      {formatDateStamp(todo.created_at)}
                    </p>
                  </PropertyField>
                ) : null}

                {status === "done" ? (
                  <PropertyField label="Готово">
                    <p
                      title={
                        todo.completed_at
                          ? new Date(todo.completed_at).toLocaleString()
                          : undefined
                      }
                      className="px-1.5 text-sm text-app-muted"
                    >
                      {todo.status === "done" && todo.completed_at
                        ? formatDateStamp(todo.completed_at)
                        : todo.status === "done"
                          ? "не зафиксирована"
                          : "запишется при сохранении"}
                    </p>
                  </PropertyField>
                ) : null}

              </div>
            </div>
            <EntitySheetActions mobile={false}>
              {dirty ? (
                <button
                  type="submit"
                  disabled={loading || !title.trim()}
                  className={btnPrimary + " w-full"}
                >
                  {loading ? "Сохранение..." : "Сохранить"}
                </button>
              ) : null}
              <div className="hidden lg:block">{deleteButton}</div>
            </EntitySheetActions>
          </>
        }
      />
      <ConfirmDialog
        open={confirmDelete}
        title="Удалить задачу?"
        message={`«${todo.title}» будет удалена.`}
        loading={loading}
        onConfirm={() => void remove()}
        onCancel={() => setConfirmDelete(false)}
      />
    </>
  );
}
