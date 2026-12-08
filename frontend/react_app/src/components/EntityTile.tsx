import type { CSSProperties, ReactNode } from "react";
import { Link } from "react-router-dom";

export function MoreIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="currentColor"
      className="h-4 w-4"
      aria-hidden
    >
      <circle cx="5" cy="12" r="1.6" />
      <circle cx="12" cy="12" r="1.6" />
      <circle cx="19" cy="12" r="1.6" />
    </svg>
  );
}

export function EntityTile({
  className = "",
  stripeClassName,
  stripeStyle,
  overdue,
  dimmed,
  mark,
  title,
  titleTo,
  titleState,
  done,
  titleMuted,
  headerLeft,
  headerRight,
  headerRightShort,
  headerRightSubtle,
  datetime,
  datetimeFacts,
  subtaskChip,
  description,
  created,
  createdTitle,
  tags,
  menu,
}: {
  className?: string;
  stripeClassName?: string;
  stripeStyle?: CSSProperties;
  overdue?: boolean;
  dimmed?: boolean;
  mark: ReactNode;
  title: string;
  titleTo: string;
  titleState?: object;
  done?: boolean;
  titleMuted?: boolean;
  headerLeft?: string;
  headerRight?: string;
  headerRightShort?: string;
  headerRightSubtle?: boolean;
  datetime: string;
  datetimeFacts?: string[];
  subtaskChip?: {
    label: string;
    expanded?: boolean;
    onClick: () => void;
  };
  description: string;
  created?: string;
  createdTitle?: string;
  tags?: string[];
  menu?: ReactNode;
}) {
  const visibleTags = tags ?? [];
  const facts = datetimeFacts ?? [];
  const whenTitle = [datetime, ...facts, subtaskChip?.label]
    .filter(Boolean)
    .join(" ");

  return (
    <li
      className={
        "entity-tile group relative flex flex-col rounded-lg border bg-app-surface " +
        (overdue ? "todo-tile-overdue " : "") +
        (dimmed ? "opacity-70 " : "") +
        className
      }
    >
      <div className="entity-tile-inner">
        <div className="entity-tile-header">
          <div className="flex min-w-0 items-center gap-1.5">
            <div className="entity-tile-mark flex h-6 w-6 shrink-0 items-center justify-center">
              {mark}
            </div>
            <span className="min-w-0 truncate" title={headerLeft}>
              {headerLeft || "\u00a0"}
            </span>
          </div>
          <span
            className={
              "entity-tile-status shrink-0 " +
              (overdue
                ? "text-[var(--app-danger)]"
                : headerRightSubtle
                  ? "text-app-subtle"
                  : "text-app-muted")
            }
            title={headerRight}
          >
            {headerRight ? (
              <>
                <span className="entity-tile-status-full">{headerRight}</span>
                <span className="entity-tile-status-short">
                  {headerRightShort || headerRight}
                </span>
              </>
            ) : (
              "\u00a0"
            )}
          </span>
        </div>

        <div className="entity-tile-body">
          <div
            className={"entity-tile-stripe " + (stripeClassName ?? "")}
            style={stripeStyle}
            aria-hidden
          />
          <div className="entity-tile-body-main">
            <div className="flex items-start gap-2">
              <Link
                to={titleTo}
                state={titleState}
                title={title}
                className={
                  "min-w-0 flex-1 truncate text-base font-medium leading-6 " +
                  (done
                    ? "text-app-subtle line-through"
                    : titleMuted
                      ? "text-app-subtle"
                      : "text-app hover:text-app-accent")
                }
              >
                {title}
              </Link>
              {menu ? (
                <div className="flex shrink-0 items-center justify-end">{menu}</div>
              ) : null}
            </div>
            <div
              className="mt-2 flex min-w-0 items-center gap-1.5"
              title={whenTitle}
            >
              <p className="min-w-0 truncate text-[13px] leading-5 text-app-muted">
                {datetime}
              </p>
              {facts.map((fact) => (
                <span key={fact} className="entity-tile-fact">
                  {fact}
                </span>
              ))}
              {subtaskChip ? (
                <button
                  type="button"
                  className="entity-tile-fact entity-tile-fact-btn"
                  aria-label={`Подзадачи ${subtaskChip.label}`}
                  aria-haspopup="dialog"
                  aria-expanded={subtaskChip.expanded ?? false}
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    subtaskChip.onClick();
                  }}
                >
                  {subtaskChip.label}
                </button>
              ) : null}
            </div>
            <p
              className="mt-1.5 min-w-0 truncate text-[13px] leading-5 text-app-subtle"
              title={description}
            >
              {description}
            </p>
            {visibleTags.length > 0 ? (
              <div className="mt-2 flex min-w-0 items-center gap-1 overflow-hidden">
                {visibleTags.map((tag) => (
                  <span
                    key={tag}
                    className="chip-default shrink-0 rounded-full border px-2 py-0.5 text-[11px] leading-4"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            ) : null}
          </div>
        </div>

        <div className="entity-tile-footer">
          <span />
          <span className="min-w-0 truncate" title={createdTitle || created}>
            {created || "\u00a0"}
          </span>
        </div>
      </div>
    </li>
  );
}
