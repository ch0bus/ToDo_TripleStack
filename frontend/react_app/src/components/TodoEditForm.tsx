import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";

import { ConfirmDialog } from "@/components/ConfirmDialog";

import { DateTimeField } from "@/components/DateTimeField";
import { RecurrenceSelect } from "@/components/RecurrenceSelect";
import type { TodoRow } from "@/components/TodoList";
import {
  StatusCycleButton,
  StatusCycleIcon,
  nextStatus,
} from "@/components/TodoMarks";
import { useToast } from "@/contexts/ToastContext";
import { apiFetch } from "@/lib/api";
import {
  TODO_PRIORITIES,
  getPriorityLabel,
  getStatusLabel,
} from "@/lib/labels";
import { type RecurrenceValue } from "@/lib/recurrence";
import { useHiddenSystemTags, visibleTagOptions, type TagOption } from "@/lib/tags";
import { btnPrimary, btnSecondary, propertyControlClass } from "@/lib/uiClasses";
import {
  formatDateStamp,
  formatDueCountdown,
  getCalendarDayDiff,
  getPriorityBorderClass,
  getPriorityStripeClass,
  isOverdue,
  toDatetimeLocalValue,
} from "@/lib/utils";

export type TodoEditData = TodoRow;

interface TodoEditFormProps {
  todo: TodoEditData;
  tags: TagOption[];
  onSaved: (todo: TodoEditData) => void;
  children?: ReactNode;
}

function SideProperty({
  label,
  htmlFor,
  children,
}: {
  label: string;
  htmlFor?: string;
  children: ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <label
        htmlFor={htmlFor}
        className="text-[10px] font-semibold uppercase tracking-wider text-app-subtle"
      >
        {label}
      </label>
      <div className="min-w-0">{children}</div>
    </div>
  );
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
  children,
}: TodoEditFormProps) {
  const { pushToast } = useToast();
  const navigate = useNavigate();
  const { hidden } = useHiddenSystemTags();
  const [title, setTitle] = useState(todo.title);
  const [description, setDescription] = useState(todo.description ?? "");
  const [priority, setPriority] = useState(todo.priority);
  const [status, setStatus] = useState(todo.status);
  const [eventDate, setEventDate] = useState(() =>
    toDatetimeLocalValue(todo.event_date),
  );
  const [dueDate, setDueDate] = useState(() => toDatetimeLocalValue(todo.due_date));
  const [recurrence, setRecurrence] = useState<RecurrenceValue>(
    (todo.recurrence as RecurrenceValue) || "never",
  );
  const [tagIds, setTagIds] = useState<number[]>(
    () => todo.tags?.map((t) => t.id) ?? [],
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [confirmFuture, setConfirmFuture] = useState(false);
  const [confirmAll, setConfirmAll] = useState(false);

  useEffect(() => {
    setTitle(todo.title);
    setDescription(todo.description ?? "");
    setPriority(todo.priority);
    setStatus(todo.status);
    setEventDate(toDatetimeLocalValue(todo.event_date));
    setDueDate(toDatetimeLocalValue(todo.due_date));
    setRecurrence((todo.recurrence as RecurrenceValue) || "never");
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
    recurrence !== ((todo.recurrence as RecurrenceValue) || "never") ||
    !sameIdSet(tagIds, todo.tags?.map((t) => t.id) ?? []);

  function toggleTag(id: number) {
    setTagIds((prev) =>
      prev.includes(id) ? prev.filter((t) => t !== id) : [...prev, id],
    );
  }

  async function save(scope: "this" | "future" | "all") {
    const trimmed = title.trim();
    if (!trimmed) return;
    if (scope === "this" && !dirty) return;

    try {
      setLoading(true);
      setError("");

      const body: Record<string, unknown> = {
        title: trimmed,
        description: description.trim(),
        priority,
        status,
        recurrence,
        event_date: eventDate ? new Date(eventDate).toISOString() : null,
        due_date: dueDate ? new Date(dueDate).toISOString() : null,
        tag_ids: tagIds,
        series_scope: scope,
      };

      const res = await apiFetch(`/todos/${todo.id}/`, {
        method: "PATCH",
        body: JSON.stringify(body),
      });

      if (!res.ok) throw new Error("Failed to update todo");

      const updated = (await res.json()) as TodoEditData;
      setTitle(updated.title);
      setDescription(updated.description ?? "");
      setPriority(updated.priority);
      setStatus(updated.status);
      setEventDate(toDatetimeLocalValue(updated.event_date));
      setDueDate(toDatetimeLocalValue(updated.due_date));
      setRecurrence((updated.recurrence as RecurrenceValue) || "never");
      setTagIds(updated.tags?.map((t) => t.id) ?? []);
      onSaved(updated);
      pushToast(
        scope === "all"
          ? "Сохранено для всей серии"
          : scope === "future"
            ? "Сохранено для будущих дней"
            : "Изменения сохранены",
        "success",
      );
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
    await save("this");
  }

  async function deleteSeries(scope: "future" | "all") {
    try {
      setLoading(true);
      const res = await apiFetch(
        `/todos/${todo.id}/?series_scope=${scope}`,
        { method: "DELETE" },
      );
      if (!res.ok && res.status !== 204) throw new Error("delete failed");
      pushToast(
        scope === "all" ? "Серия удалена" : "Будущие дни серии удалены",
        "success",
      );
      navigate("/");
    } catch (err) {
      console.error(err);
      pushToast("Не удалось удалить серию", "error");
      setLoading(false);
      setConfirmFuture(false);
      setConfirmAll(false);
    }
  }

  const allTags = visibleTagOptions(tags, hidden, tagIds);

  return (
    <form
      onSubmit={handleSubmit}
      className={
        "flex min-w-0 overflow-hidden rounded-xl border bg-app-surface shadow-app " +
        getPriorityBorderClass(priority)
      }
    >
      <div
        className={
          "shrink-0 self-stretch " +
          "w-1 " +
          getPriorityStripeClass(priority)
        }
        title={`Приоритет: ${getPriorityLabel(priority)}`}
        aria-hidden
      />

      <div className="grid min-w-0 flex-1 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <div className="min-w-0">
          <header className="px-4 py-4 sm:px-5 sm:py-5">
            <div className="flex items-start gap-3">
              <StatusCycleButton
                status={status}
                disabled={loading}
                onClick={() => setStatus(nextStatus(status))}
                className="mt-1"
                iconClassName="h-6 w-6"
              />
              <label htmlFor="todo-title" className="sr-only">
                Заголовок
              </label>
              <input
                id="todo-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className={
                  "min-w-0 flex-1 border-0 bg-transparent px-0 py-0 text-xl font-semibold leading-snug placeholder:text-app-subtle focus:ring-0 focus:outline-none sm:text-2xl " +
                  (isDone ? "text-app-subtle line-through" : "text-app")
                }
                placeholder="Название задачи"
                required
              />
            </div>
          </header>

          <div className="px-4 pb-5 sm:px-5">
            {error && (
              <div className="chip-danger mb-4 rounded-md border px-3 py-2 text-xs">
                {error}
              </div>
            )}
            <section>
              <h3 className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-app-subtle">
                Описание
              </h3>
              <textarea
                id="todo-desc"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={8}
                placeholder="Добавьте детали, ссылки, чеклист…"
                className="w-full resize-y rounded-md border border-transparent bg-transparent px-0 py-1 text-sm leading-relaxed text-app placeholder:text-app-subtle focus:border-app focus:bg-app-input focus:px-3 focus:py-2 focus:ring-2 focus:ring-[var(--app-accent)] focus:outline-none"
              />
            </section>
          </div>

          {children}
        </div>

        <aside className="flex flex-col border-t border-app bg-app-surface-muted/40 lg:border-l lg:border-t-0">
          <div className="flex flex-1 flex-col gap-5 px-4 py-4 sm:px-5 sm:py-5">
            <SideProperty label="Статус">
              <button
                type="button"
                disabled={loading}
                onClick={() => setStatus(nextStatus(status))}
                className="group/status flex w-full items-center gap-2 rounded-md px-1.5 py-1 text-left text-sm text-app hover:bg-app-surface-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-accent)] disabled:opacity-40"
              >
                <StatusCycleIcon status={status} />
                {getStatusLabel(status)}
              </button>
            </SideProperty>

            <SideProperty label="Приоритет">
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
            </SideProperty>

            <SideProperty label="Событие" htmlFor="todo-event">
              <DateTimeField
                id="todo-event"
                value={eventDate}
                onChange={setEventDate}
              />
            </SideProperty>

            <SideProperty label="Срок" htmlFor="todo-due">
              <p
                title={dueIso ? new Date(dueIso).toLocaleString() : undefined}
                className={
                  "px-1.5 text-sm " +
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
              />
            </SideProperty>

            <SideProperty label="Повтор" htmlFor="todo-recurrence">
              <RecurrenceSelect
                id="todo-recurrence"
                value={recurrence}
                onChange={setRecurrence}
                className={propertyControlClass}
              />
              {recurrence !== "never" && (
                <p className="px-1.5 text-[10px] leading-snug text-app-subtle">
                  Правило серии. Сохранение меняет только этот день.
                </p>
              )}
            </SideProperty>

            {todo.created_at && (
              <SideProperty label="Создана">
                <p
                  title={new Date(todo.created_at).toLocaleString()}
                  className="px-1.5 text-sm text-app-muted"
                >
                  {formatDateStamp(todo.created_at)}
                </p>
              </SideProperty>
            )}

            {status === "done" && (
              <SideProperty label="Готово">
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
              </SideProperty>
            )}

            {allTags.length > 0 && (
              <SideProperty label="Теги">
                <div className="flex flex-wrap gap-1.5">
                  {allTags.map((tag) => {
                    const active = tagIds.includes(tag.id);
                    return (
                      <button
                        key={tag.id}
                        type="button"
                        onClick={() => toggleTag(tag.id)}
                        className={
                          "rounded-full border px-2.5 py-1 text-xs font-medium transition-colors " +
                          (active
                            ? "chip-accent border"
                            : "chip-default border hover:opacity-90")
                        }
                      >
                        #{tag.tag_name}
                      </button>
                    );
                  })}
                </div>
              </SideProperty>
            )}
          </div>

          {(dirty || todo.series_id) && (
            <div className="sticky bottom-0 mt-auto space-y-2 border-t border-app bg-app-header px-4 py-3 backdrop-blur lg:static lg:bg-transparent">
              {dirty ? (
                <button
                  type="submit"
                  disabled={loading || !title.trim()}
                  className={btnPrimary + " w-full"}
                >
                  {loading ? "Сохранение..." : "Сохранить"}
                </button>
              ) : null}
              {todo.series_id ? (
                <>
                  <button
                    type="button"
                    disabled={loading || !title.trim()}
                    onClick={() => void save("future")}
                    className={btnSecondary + " w-full"}
                  >
                    Применить к будущим
                  </button>
                  <button
                    type="button"
                    disabled={loading || !title.trim()}
                    onClick={() => void save("all")}
                    className={btnSecondary + " w-full"}
                  >
                    Применить ко всем
                  </button>
                </>
              ) : null}
              {todo.series_id ? (
                <>
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => setConfirmFuture(true)}
                    className="w-full rounded-md px-4 py-2 text-sm text-[var(--app-danger)] hover:bg-red-500/10 disabled:opacity-50"
                  >
                    Удалить будущие
                  </button>
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => setConfirmAll(true)}
                    className="w-full rounded-md px-4 py-2 text-sm text-[var(--app-danger)] hover:bg-red-500/10 disabled:opacity-50"
                  >
                    Удалить все
                  </button>
                </>
              ) : null}
            </div>
          )}
        </aside>
      </div>
      <ConfirmDialog
        open={confirmFuture}
        title="Удалить будущие дни?"
        message={`«${todo.title}» и все более поздние дни этой серии будут удалены.`}
        loading={loading}
        onConfirm={() => void deleteSeries("future")}
        onCancel={() => setConfirmFuture(false)}
      />
      <ConfirmDialog
        open={confirmAll}
        title="Удалить всю серию?"
        message={`«${todo.title}» и все дни этой серии в периоде повтора будут удалены.`}
        loading={loading}
        onConfirm={() => void deleteSeries("all")}
        onCancel={() => setConfirmAll(false)}
      />
    </form>
  );
}
