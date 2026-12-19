import { useEffect, useState, type CSSProperties } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";

import { ConfirmDialog } from "@/components/ConfirmDialog";
import { NoteGlyph } from "@/components/DayNoteList";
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
import { useToast } from "@/contexts/ToastContext";
import { apiFetch } from "@/lib/api";
import { formatDayTitle, parseDateKey } from "@/lib/calendar";
import {
  formatDayNoteLabel,
  joinNoteText,
  splitNoteText,
  type DayNote,
} from "@/lib/dayNotes";
import { backFromState, backLabel } from "@/lib/nav";
import type { TagOption } from "@/lib/tags";
import { formatDateStamp } from "@/lib/utils";
import { btnPrimary } from "@/lib/uiClasses";

function sameIdSet(a: number[], b: number[]): boolean {
  if (a.length !== b.length) return false;
  const set = new Set(a);
  return b.every((id) => set.has(id));
}

const noteFrame = {
  "--entity-frame-color": "var(--calendar-note-frame)",
} as CSSProperties;

function DetailSkeleton() {
  return (
    <div className="overflow-hidden rounded-xl border border-app bg-app-surface shadow-app">
      <div className="grid animate-pulse lg:grid-cols-[minmax(0,1fr)_18rem]">
        <div className="space-y-4 p-5">
          <div className="flex items-center gap-3">
            <div className="h-6 w-6 rounded bg-app-border" />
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
  );
}

export function DayNotePage() {
  const { date } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { pushToast } = useToast();
  const dateKey = date && parseDateKey(date) ? date : "";
  const backTo = backFromState(location.state);
  const editingBack = backLabel(backTo);

  const [note, setNote] = useState<DayNote | null>(null);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [tags, setTags] = useState<TagOption[]>([]);
  const [tagIds, setTagIds] = useState<number[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [confirmOpen, setConfirmOpen] = useState(false);

  useEffect(() => {
    if (!dateKey) {
      setError("Некорректная дата");
      setLoading(false);
      return;
    }

    async function load() {
      try {
        setLoading(true);
        setError("");
        const [noteRes, tagsRes] = await Promise.all([
          apiFetch(`/day-notes/${dateKey}/`),
          apiFetch("/tags/"),
        ]);
        if (tagsRes.ok) {
          setTags((await tagsRes.json()) as TagOption[]);
        }
        if (noteRes.status === 404) {
          setNote(null);
          setTitle("");
          setBody("");
          setTagIds([]);
          return;
        }
        if (!noteRes.ok) throw new Error("Failed to load note");
        const data = (await noteRes.json()) as DayNote;
        const parts = splitNoteText(data.text);
        setNote(data);
        setTitle(parts.title);
        setBody(parts.body);
        setTagIds(data.tags?.map((tag) => tag.id) ?? []);
      } catch (e) {
        console.error(e);
        setError("Не удалось загрузить заметку");
      } finally {
        setLoading(false);
      }
    }

    void load();
  }, [dateKey]);

  const savedParts = splitNoteText(note?.text ?? "");
  const dirty =
    title.trim() !== savedParts.title.trim() ||
    body.trim() !== savedParts.body.trim() ||
    !sameIdSet(tagIds, note?.tags?.map((tag) => tag.id) ?? []);
  const parsed = dateKey ? parseDateKey(dateKey) : null;
  const exists = Boolean(note);
  const saveDisabled = busy || !title.trim() || (exists && !dirty);
  const saveLabel = exists ? "Сохранить" : "Создать заметку";

  async function save() {
    if (!dateKey || !title.trim()) return;
    try {
      setBusy(true);
      setError("");
      const res = await apiFetch("/day-notes/", {
        method: "PUT",
        body: JSON.stringify({
          date: dateKey,
          text: joinNoteText(title, body),
          tag_ids: tagIds,
        }),
      });
      if (!res.ok) throw new Error("save failed");
      const saved = (await res.json()) as DayNote;
      const parts = splitNoteText(saved.text);
      setNote(saved);
      setTitle(parts.title);
      setBody(parts.body);
      setTagIds(saved.tags?.map((tag) => tag.id) ?? []);
      pushToast("Заметка сохранена", "success");
    } catch (e) {
      console.error(e);
      setError("Не удалось сохранить заметку");
      pushToast("Не удалось сохранить заметку", "error");
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!dateKey || !note) return;
    try {
      setBusy(true);
      const res = await apiFetch(`/day-notes/${dateKey}/`, { method: "DELETE" });
      if (!res.ok && res.status !== 404) throw new Error("delete failed");
      pushToast("Заметка удалена", "success");
      navigate(backTo);
    } catch (e) {
      console.error(e);
      setError("Не удалось удалить заметку");
      pushToast("Не удалось удалить заметку", "error");
      setBusy(false);
      setConfirmOpen(false);
    }
  }

  return (
    <div className="mx-auto max-w-5xl px-3 pb-8 pt-2 sm:px-4 sm:pt-6">
      {loading ? (
        !error && (
          <>
            <nav className="mb-4">
              <span className="text-sm text-app-muted">
                ← {editingBack}
              </span>
            </nav>
            <DetailSkeleton />
          </>
        )
      ) : !dateKey ? (
        error ? (
          <div className="chip-danger mb-4 rounded-lg border px-3 py-2 text-sm">
            {error}
          </div>
        ) : null
      ) : (
        <>
          <EntitySheet
            onSubmit={(e) => {
              e.preventDefault();
              void save();
            }}
            borderClass="entity-frame"
            frameStyle={noteFrame}
            toolbar={
              <EntityPageNav
                backTo={backTo}
                backLabel={editingBack}
                saveDisabled={saveDisabled}
                saveBusy={busy}
                saveLabel={saveLabel}
                onDelete={exists ? () => setConfirmOpen(true) : undefined}
                deleteDisabled={busy}
              />
            }
            main={
              <>
                <EntitySheetHeader
                  className="max-lg:order-3"
                  mark={
                    <NoteGlyph className="mt-1 hidden h-6 w-6 lg:block" />
                  }
                >
                  <label htmlFor="day-note-title-input" className="sr-only">
                    Название заметки
                  </label>
                  <input
                    id="day-note-title-input"
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className={entityTitleClass + " text-app"}
                    placeholder="Название заметки"
                    required
                    disabled={busy}
                  />
                </EntitySheetHeader>
                <EntitySheetMain error={error} className="max-lg:order-5">
                  <EntityDescriptionField
                    id="day-note-text"
                    value={body}
                    onChange={setBody}
                    collapsibleEmpty
                    emptyLabel="Добавить текст"
                    placeholder="Текст заметки"
                  />
                </EntitySheetMain>
              </>
            }
            aside={
              <>
                <div className="max-lg:contents lg:flex lg:flex-1 lg:flex-col lg:gap-5 lg:px-5 lg:py-5">
                  <div className="max-lg:order-1 px-4 pt-4 lg:order-1 lg:p-0">
                    <PropertyField label="День">
                      <p className="px-1.5 text-sm capitalize text-app">
                        {parsed ? formatDayTitle(parsed) : dateKey}
                      </p>
                      <p className="px-1.5 text-xs text-app-subtle">
                        {formatDayNoteLabel(dateKey)}
                      </p>
                    </PropertyField>
                  </div>
                  <div className="max-lg:order-4 lg:order-3">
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
                  {note?.updated_at ? (
                    <div className="max-lg:order-6 px-4 pb-2 lg:order-2 lg:px-0 lg:pb-0">
                      <PropertyField label="Обновлено">
                        <p
                          title={new Date(note.updated_at).toLocaleString()}
                          className="px-1.5 text-sm text-app-muted"
                        >
                          {formatDateStamp(note.updated_at)}
                        </p>
                      </PropertyField>
                    </div>
                  ) : null}
                </div>
                <EntitySheetActions mobile={false}>
                  {!exists || dirty ? (
                    <button
                      type="submit"
                      disabled={saveDisabled}
                      className={btnPrimary + " w-full"}
                    >
                      {busy
                        ? exists
                          ? "Сохранение..."
                          : "Создаю..."
                        : saveLabel}
                    </button>
                  ) : null}
                  {exists ? (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setConfirmOpen(true)}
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
            open={confirmOpen}
            title="Удалить заметку?"
            message="Заметка за этот день будет удалена."
            loading={busy}
            onConfirm={() => void remove()}
            onCancel={() => setConfirmOpen(false)}
          />
        </>
      )}
    </div>
  );
}
