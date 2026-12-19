import type { CSSProperties } from "react";
import { useLocation } from "react-router-dom";

import { EntityTile } from "@/components/EntityTile";
import { formatDayTitle, parseDateKey } from "@/lib/calendar";
import {
  dayNotePath,
  formatDayNoteLabel,
  splitNoteText,
  type DayNote,
} from "@/lib/dayNotes";
import { locationFrom } from "@/lib/nav";
import { tagNames } from "@/lib/tags";
import { formatDateStamp } from "@/lib/utils";

export function NoteGlyph({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={"shrink-0 text-[var(--calendar-note-frame)] " + className}
      aria-hidden
    >
      <path d="M8 4h8a2 2 0 0 1 2 2v14l-3-2-3 2-3-2-3 2V6a2 2 0 0 1 2-2Z" />
      <path d="M9 9h6M9 13h4" />
    </svg>
  );
}

const noteFrame = {
  "--entity-frame-color": "var(--calendar-note-frame)",
} as CSSProperties;

export function DayNoteList({ notes }: { notes: DayNote[] }) {
  const location = useLocation();
  const from = locationFrom(location);

  return (
    <ul className="space-y-3">
      {notes.map((note) => {
        const { title, body } = splitNoteText(note.text);
        const parsed = parseDateKey(note.date);
        return (
          <EntityTile
            key={note.date}
            className="entity-frame"
            frameStyle={noteFrame}
            mark={<NoteGlyph className="h-4 w-4" />}
            title={title || "Заметка"}
            titleTo={dayNotePath(note.date)}
            titleState={{ from }}
            headerLeft="Заметка"
            headerRight={formatDayNoteLabel(note.date)}
            headerRightSubtle
            datetime={parsed ? formatDayTitle(parsed) : note.date}
            description={body}
            tags={tagNames(note.tags)}
            created={note.updated_at ? formatDateStamp(note.updated_at) : undefined}
            createdTitle={
              note.updated_at
                ? new Date(note.updated_at).toLocaleString()
                : undefined
            }
          />
        );
      })}
    </ul>
  );
}
