import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type FormEvent,
  type ReactNode,
} from "react";
import { Link } from "react-router-dom";

export const entityTitleClass =
  "min-w-0 flex-1 border-0 bg-transparent px-0 py-0 text-xl font-semibold leading-snug placeholder:text-app-subtle focus:ring-0 focus:outline-none sm:text-2xl";

export const entityDescriptionClass =
  "w-full resize-y rounded-md border border-transparent bg-transparent px-0 py-1 text-sm leading-relaxed text-app placeholder:text-app-subtle focus:border-app focus:bg-app-input focus:px-3 focus:py-2 focus:ring-2 focus:ring-[var(--app-accent)] focus:outline-none";

export function EntitySheet({
  onSubmit,
  borderClass = "border-app",
  frameStyle,
  stripeClass = "",
  stripeStyle,
  stripeTitle,
  toolbar,
  main,
  aside,
}: {
  onSubmit: (e: FormEvent) => void;
  borderClass?: string;
  frameStyle?: CSSProperties;
  stripeClass?: string;
  stripeStyle?: CSSProperties;
  stripeTitle?: string;
  toolbar?: ReactNode;
  main: ReactNode;
  aside: ReactNode;
}) {
  return (
    <form onSubmit={onSubmit} className="flex min-w-0 flex-col">
      {toolbar}
      <div
        className={
          "flex min-w-0 overflow-hidden rounded-xl border bg-app-surface shadow-app max-lg:overflow-visible " +
          borderClass
        }
        style={frameStyle}
      >
        {stripeClass || stripeStyle ? (
          <div
            className={"w-1 shrink-0 self-stretch " + stripeClass}
            style={stripeStyle}
            title={stripeTitle}
            aria-hidden
          />
        ) : null}
        <div className="flex min-w-0 flex-1 flex-col lg:grid lg:grid-cols-[minmax(0,1fr)_18rem]">
          <div className="min-w-0 max-lg:contents">{main}</div>
          <aside className="flex flex-col border-t border-app bg-app-surface-muted/40 max-lg:contents lg:border-l lg:border-t-0">
            {aside}
          </aside>
        </div>
      </div>
    </form>
  );
}

const iconBtnClass =
  "inline-flex h-9 w-9 items-center justify-center rounded-md text-app-muted hover:bg-app-surface-muted hover:text-app focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-accent)] disabled:opacity-40";

function SaveGlyph() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-5 w-5"
      aria-hidden
    >
      <path d="M5 12.5 9.5 17 19 7.5" />
    </svg>
  );
}

function TrashGlyph() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-5 w-5"
      aria-hidden
    >
      <path d="M5 7h14M9.5 7V5.5A1.5 1.5 0 0 1 11 4h2a1.5 1.5 0 0 1 1.5 1.5V7M8 7l.7 12.5a1.5 1.5 0 0 0 1.5 1.4h4.6a1.5 1.5 0 0 0 1.5-1.4L16 7" />
    </svg>
  );
}

export function EntityPageNav({
  backTo,
  backLabel,
  saveDisabled,
  saveBusy,
  saveLabel = "Сохранить",
  onDelete,
  deleteDisabled,
}: {
  backTo: string;
  backLabel: string;
  saveDisabled?: boolean;
  saveBusy?: boolean;
  saveLabel?: string;
  onDelete?: () => void;
  deleteDisabled?: boolean;
}) {
  return (
    <nav className="mb-4 flex items-center justify-between gap-3">
      <Link
        to={backTo}
        className="inline-flex min-w-0 items-center gap-1 text-sm text-app-muted transition-colors hover:text-app-accent"
      >
        <span aria-hidden>←</span>
        <span className="truncate">{backLabel}</span>
      </Link>
      <div className="flex shrink-0 items-center lg:hidden">
        <button
          type="submit"
          disabled={saveDisabled}
          className={iconBtnClass}
          aria-label={saveBusy ? "Сохранение" : saveLabel}
        >
          <SaveGlyph />
        </button>
        {onDelete ? (
          <button
            type="button"
            disabled={deleteDisabled}
            onClick={onDelete}
            className={iconBtnClass + " text-[var(--app-danger)] hover:text-[var(--app-danger)]"}
            aria-label="Удалить"
          >
            <TrashGlyph />
          </button>
        ) : null}
      </div>
    </nav>
  );
}

export function EntitySheetHeader({
  mark,
  children,
  className = "",
}: {
  mark?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <header className={"px-4 py-3 sm:px-5 sm:py-5 " + className}>
      <div className="flex items-start gap-3">
        {mark}
        {children}
      </div>
    </header>
  );
}

export function EntitySheetMain({
  error,
  children,
  className = "",
}: {
  error?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={"px-4 pb-4 sm:px-5 sm:pb-5 " + className}>
      {error ? (
        <div className="chip-danger mb-4 rounded-md border px-3 py-2 text-xs">
          {error}
        </div>
      ) : null}
      {children}
    </div>
  );
}

export function EntityDescriptionField({
  id,
  value,
  onChange,
  collapsibleEmpty = false,
  placeholder = "Добавьте детали, ссылки, чеклист…",
  emptyLabel = "Добавить описание",
}: {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  collapsibleEmpty?: boolean;
  placeholder?: string;
  emptyLabel?: string;
}) {
  const [open, setOpen] = useState(() => Boolean(value.trim()));
  const ref = useRef<HTMLTextAreaElement>(null);
  const showCta = collapsibleEmpty && !open && !value.trim();

  useEffect(() => {
    if (value.trim()) setOpen(true);
  }, [value]);

  return (
    <section>
      {showCta ? (
        <button
          type="button"
          onClick={() => {
            setOpen(true);
            requestAnimationFrame(() => ref.current?.focus());
          }}
          className="flex w-full items-center rounded-lg border border-dashed border-app px-3 py-2.5 text-left text-sm text-app-subtle hover:bg-app-surface-muted hover:text-app lg:hidden"
        >
          {emptyLabel}
        </button>
      ) : null}
      <div className={showCta ? "max-lg:hidden" : ""}>
        <h3 className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-app-subtle max-lg:sr-only">
          Описание
        </h3>
        <textarea
          ref={ref}
          id={id}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          rows={4}
          placeholder={placeholder}
          className={entityDescriptionClass + " min-h-[6rem] lg:min-h-[12rem]"}
        />
      </div>
    </section>
  );
}

export function EntitySheetBody({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-1 flex-col gap-5 px-4 py-4 sm:px-5 sm:py-5">
      {children}
    </div>
  );
}

export function EntitySheetActions({
  children,
  mobile = true,
}: {
  children: ReactNode;
  mobile?: boolean;
}) {
  return (
    <>
      {mobile ? (
        <div className="h-20 max-lg:order-10 lg:hidden" aria-hidden />
      ) : null}
      <div
        className={
          "mt-auto space-y-2 border-t border-app bg-app-header px-4 py-3 backdrop-blur lg:static lg:bg-transparent " +
          (mobile
            ? "max-lg:fixed max-lg:inset-x-0 max-lg:bottom-0 max-lg:z-20 max-lg:order-11"
            : "max-lg:hidden")
        }
      >
        {children}
      </div>
    </>
  );
}

export const entityDeleteClass =
  "w-full rounded-md px-4 py-2 text-sm text-[var(--app-danger)] hover:bg-red-500/10 disabled:opacity-50";
