export function EventAttendanceColorRow({
  color,
  attended = false,
  canToggleAttendance = false,
  disabled,
  onAttendance,
  onColor,
}: {
  color: string;
  attended?: boolean;
  canToggleAttendance?: boolean;
  disabled?: boolean;
  onAttendance?: () => void;
  onColor: () => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3 px-4 py-2 lg:hidden">
      {canToggleAttendance ? (
        <button
          type="button"
          disabled={disabled}
          onClick={onAttendance}
          className="flex min-w-0 items-center gap-2 rounded-md py-1 text-left text-sm text-app hover:bg-app-surface-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-accent)] disabled:opacity-40"
          aria-label={attended ? "Снять отметку посещения" : "Отметить посещение"}
          aria-pressed={attended}
        >
          <EventIcon className="h-5 w-5 shrink-0" color={color} attended={attended} />
          <span className="truncate">{attended ? "Были" : "Не отмечено"}</span>
        </button>
      ) : (
        <div className="flex min-w-0 items-center gap-2 py-1 text-sm text-app">
          <EventIcon className="h-5 w-5 shrink-0" color={color} />
          <span className="truncate">Событие</span>
        </div>
      )}
      <button
        type="button"
        disabled={disabled}
        onClick={onColor}
        className="shrink-0 rounded-md p-1 hover:bg-app-surface-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-accent)] disabled:opacity-40"
        aria-label={`Цвет ${color}. Сменить`}
      >
        <span
          className="block h-5 w-5 rounded-full border border-app"
          style={{ backgroundColor: color }}
        />
      </button>
    </div>
  );
}

export function EventIcon({
  color,
  attended = false,
  className = "h-4 w-4 shrink-0",
}: {
  color?: string;
  attended?: boolean;
  className?: string;
}) {
  const stroke = color || "currentColor";
  const check = color ? "#fff" : "var(--app-surface)";
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke={stroke}
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden
    >
      <rect
        x="4"
        y="6"
        width="16"
        height="14"
        rx="2"
        fill={attended ? stroke : "none"}
      />
      <path d="M8 3.5v4M16 3.5v4" />
      <path d="M4 11h16" stroke={attended ? check : stroke} />
      {attended ? (
        <path
          d="M8.2 16.1 10.8 18.4 16.4 12.8"
          stroke={check}
          strokeWidth="2.4"
        />
      ) : null}
    </svg>
  );
}
