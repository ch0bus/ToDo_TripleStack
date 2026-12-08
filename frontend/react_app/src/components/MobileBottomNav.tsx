import { Link, useLocation } from "react-router-dom";

import { CreateAddMenu } from "@/components/CreateAddMenu";
import { FilterBar } from "@/components/FilterBar";
import { useAppShell } from "@/contexts/AppShellContext";
import { getAccessToken } from "@/lib/auth";
import { toDateKey } from "@/lib/calendar";

function MonthGlyph() {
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
      <rect x="3.5" y="5" width="17" height="15.5" rx="2" />
      <path d="M8 3.5v3M16 3.5v3M3.5 10h17" />
      <path d="M8 14h.01M12 14h.01M16 14h.01M8 17.5h.01M12 17.5h.01" />
    </svg>
  );
}

function WeekGlyph() {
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
      <rect x="3.5" y="6" width="17" height="12" rx="2" />
      <path d="M3.5 10h17" />
      <path d="M8 6v4M12 6v4M16 6v4" />
    </svg>
  );
}

function NotesGlyph() {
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
      <rect x="5" y="3.5" width="14" height="17" rx="2" />
      <path d="M9 8h6M9 12h6M9 16h4" />
    </svg>
  );
}

export function showMobileBottomNav(pathname: string): boolean {
  if (pathname.startsWith("/todos")) return false;
  if (pathname.startsWith("/events")) return false;
  if (pathname.startsWith("/settings")) return false;
  if (/^\/notes\/.+/.test(pathname)) return false;
  return true;
}

const tabClass = (active: boolean) =>
  "mobile-bottom-nav-tab " + (active ? "text-app" : "text-app-muted");

export function MobileBottomNav() {
  const location = useLocation();
  const { addTarget } = useAppShell();
  const hasToken = Boolean(getAccessToken());
  const visible = hasToken && showMobileBottomNav(location.pathname);
  const target = addTarget ?? {
    day: toDateKey(new Date()),
    hasNote: false,
    attachDayToTodo: false,
  };

  if (!visible) return null;

  const onCalendar = location.pathname === "/calendar";
  const onNotes =
    location.pathname === "/notes" || location.pathname.startsWith("/notes/");
  const day = new URLSearchParams(location.search).get("day");
  const monthTo = day
    ? `/calendar?day=${encodeURIComponent(day)}&view=month`
    : "/calendar?view=month";
  const weekTo = day ? `/?day=${encodeURIComponent(day)}` : "/";

  return (
    <>
      <div
        className="h-[calc(3.5rem+env(safe-area-inset-bottom,0px))] sm:hidden"
        aria-hidden
      />
      <nav className="mobile-bottom-nav" aria-label="Основное меню">
        <FilterBar variant="nav" menuPlacement="up" />
        {onCalendar ? (
          <Link to={weekTo} className={tabClass(false)}>
            <WeekGlyph />
            <span>Неделя</span>
          </Link>
        ) : (
          <Link to={monthTo} className={tabClass(false)}>
            <MonthGlyph />
            <span>Месяц</span>
          </Link>
        )}
        <Link
          to="/notes"
          className={tabClass(onNotes)}
          aria-current={onNotes ? "page" : undefined}
        >
          <NotesGlyph />
          <span>Заметки</span>
        </Link>
        <CreateAddMenu
          variant="nav"
          day={target.day}
          hasNote={target.hasNote}
          attachDayToTodo={target.attachDayToTodo}
        />
      </nav>
    </>
  );
}
