import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";

import { ThemeIcon } from "@/components/ThemeToggleButton";
import { useTheme } from "@/contexts/ThemeContext";
import { apiFetch } from "@/lib/api";
import { logoutKeepLock } from "@/lib/appLock";
import type { ThemeMode } from "@/lib/theme";

const THEME_OPTIONS: { value: ThemeMode; label: string }[] = [
  { value: "system", label: "Как в системе" },
  { value: "light", label: "Светлая" },
  { value: "dark", label: "Тёмная" },
];

function ProfileIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-5 w-5"
      aria-hidden
    >
      <circle cx="12" cy="8" r="3.25" />
      <path d="M5.5 19.2c.7-3.1 3.3-5.2 6.5-5.2s5.8 2.1 6.5 5.2" />
    </svg>
  );
}

function SettingsIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-4 w-4 shrink-0"
      aria-hidden
    >
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
    </svg>
  );
}

function LogoutIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-4 w-4 shrink-0"
      aria-hidden
    >
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <path d="M16 17l5-5-5-5" />
      <path d="M21 12H9" />
    </svg>
  );
}

function MenuRow({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <span className={"flex min-w-0 items-center gap-2 " + className}>
      {children}
    </span>
  );
}

export function UserMenu() {
  const navigate = useNavigate();
  const { mode, setMode } = useTheme();
  const menuId = useId();
  const menuRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [username, setUsername] = useState("");

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const res = await apiFetch("/auth/me/");
        if (!res.ok) return;
        const data = (await res.json()) as { username?: string };
        if (!cancelled && data.username) setUsername(data.username);
      } catch {
        /* меню работает и без имени */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!open) return;

    function onPointerDown(e: PointerEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }

    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  function handleLogout() {
    setOpen(false);
    logoutKeepLock();
    navigate("/login");
  }

  return (
    <div ref={menuRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-app bg-app-surface-muted text-app hover:opacity-90 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-accent)]"
        aria-label="Меню профиля"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
      >
        <ProfileIcon />
      </button>

      {open && (
        <div
          id={menuId}
          role="menu"
          aria-label="Меню профиля"
          className="absolute right-0 top-full z-40 mt-1 w-56 overflow-hidden rounded-lg border border-app bg-app-modal py-1 shadow-app"
        >
          {username && (
            <p className="truncate px-3 pb-1 pt-1.5 text-xs font-medium text-app">
              {username}
            </p>
          )}
          <Link
            to="/settings"
            role="menuitem"
            onClick={() => setOpen(false)}
            className="block px-3 py-1.5 text-sm text-app hover:bg-app-surface-muted"
          >
            <MenuRow>
              <SettingsIcon />
              Настройки
            </MenuRow>
          </Link>
          <div className="my-1 border-t border-app" />
          <p className="px-3 pb-1 pt-1.5 text-[10px] font-medium uppercase tracking-wide text-app-subtle">
            Тема
          </p>
          {THEME_OPTIONS.map((option) => {
            const selected = mode === option.value;
            return (
              <button
                key={option.value}
                type="button"
                role="menuitemradio"
                aria-checked={selected}
                onClick={() => setMode(option.value)}
                className={
                  "flex w-full items-center gap-2 px-3 py-1.5 text-left text-sm hover:bg-app-surface-muted " +
                  (selected ? "text-app" : "text-app-muted")
                }
              >
                <ThemeIcon mode={option.value} className="h-4 w-4 shrink-0" />
                <span className="flex-1">{option.label}</span>
                {selected ? (
                  <span className="text-app-accent" aria-hidden>
                    ✓
                  </span>
                ) : null}
              </button>
            );
          })}
          <div className="my-1 border-t border-app" />
          <button
            type="button"
            role="menuitem"
            onClick={handleLogout}
            className="w-full px-3 py-1.5 text-left text-sm text-[var(--app-danger)] hover:bg-[var(--app-danger-bg)]"
          >
            <MenuRow>
              <LogoutIcon />
              Выйти
            </MenuRow>
          </button>
        </div>
      )}
    </div>
  );
}
