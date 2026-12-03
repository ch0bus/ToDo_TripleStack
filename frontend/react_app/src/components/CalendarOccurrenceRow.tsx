import { EntityTile } from "@/components/EntityTile";
import type { TodoRow } from "@/components/TodoList";
import { previewDescription, todoTileWhen } from "@/lib/tileWhen";
import { getPriorityStripeClass } from "@/lib/utils";

function RepeatIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-4 w-4 shrink-0 text-app-subtle"
      aria-hidden
    >
      <path d="M17 1v4h-4" />
      <path d="M7 23v-4h4" />
      <path d="M20.5 9A8 8 0 0 0 7.2 5.2L7 5" />
      <path d="M3.5 15A8 8 0 0 0 16.8 18.8L17 19" />
    </svg>
  );
}

export function CalendarOccurrenceRow({
  todo,
  dateKey,
}: {
  todo: TodoRow;
  dateKey: string;
}) {
  const {
    datetime,
    facts,
    headerLeft,
    headerRight,
    headerRightShort,
    created,
    createdTitle,
    overdue,
  } = todoTileWhen(todo, "day", dateKey);
  const preview = previewDescription(todo.description);
  const tags = (todo.tags ?? []).map((tag) => tag.tag_name);
  const recurrenceLeft =
    !todo.recurrence || todo.recurrence === "never"
      ? ["повтор", headerLeft].filter(Boolean).join(" · ")
      : headerLeft;

  return (
    <EntityTile
      className="border-app border-dashed"
      stripeClassName={getPriorityStripeClass(todo.priority) + " opacity-60"}
      overdue={overdue}
      dimmed
      mark={<RepeatIcon />}
      title={todo.title}
      titleTo={`/todos/${todo.id}`}
      titleMuted
      headerLeft={recurrenceLeft}
      headerRight={headerRight}
      headerRightShort={headerRightShort}
      datetime={datetime}
      datetimeFacts={facts}
      description={preview.text}
      created={created}
      createdTitle={createdTitle}
      tags={tags}
    />
  );
}
