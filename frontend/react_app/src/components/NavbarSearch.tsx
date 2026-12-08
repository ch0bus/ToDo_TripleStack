import { useEffect, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";

import { SearchField, SearchIcon } from "@/components/SearchField";
import { btnSecondary } from "@/lib/uiClasses";
import { useFocusTrap } from "@/lib/useFocusTrap";

function SearchDialog({
  open,
  value,
  onChange,
  onSubmit,
  onClose,
}: {
  open: boolean;
  value: string;
  onChange: (value: string) => void;
  onSubmit: (query: string) => void;
  onClose: () => void;
}) {
  const panelRef = useFocusTrap(open, "input");

  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="overlay-app fixed inset-0 z-50 flex items-start justify-center p-4 pt-20"
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={panelRef}
        className="w-full max-w-md rounded-xl border border-app bg-app-modal p-4 shadow-app"
        role="dialog"
        aria-modal="true"
        aria-labelledby="navbar-search-title"
      >
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 id="navbar-search-title" className="text-lg font-semibold text-app">
            Поиск
          </h2>
          <button
            type="button"
            onClick={onClose}
            className={btnSecondary + " shrink-0 px-3 py-1.5 text-xs"}
          >
            Закрыть
          </button>
        </div>
        <SearchField
          value={value}
          onChange={onChange}
          onSubmit={onSubmit}
          autoFocus
        />
      </div>
    </div>
  );
}

export function NavbarSearch() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const isSearchPage = location.pathname === "/search";
  const urlQ = isSearchPage ? (searchParams.get("q") ?? "") : "";
  const [value, setValue] = useState(urlQ);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setValue(urlQ);
  }, [urlQ]);

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 640px)");
    function onChange() {
      if (mq.matches) setOpen(false);
    }
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    if (!isSearchPage) return;
    const timer = window.setTimeout(() => {
      const trimmed = value.trim();
      if (trimmed === urlQ.trim()) return;
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          if (trimmed) next.set("q", trimmed);
          else next.delete("q");
          return next;
        },
        { replace: true },
      );
    }, 350);
    return () => window.clearTimeout(timer);
  }, [value, isSearchPage, urlQ, setSearchParams]);

  function submit(query: string) {
    setOpen(false);
    navigate(query ? `/search?q=${encodeURIComponent(query)}` : "/search");
  }

  return (
    <div className="flex min-w-0 items-center justify-end gap-2 sm:flex-1">
      <div className="hidden min-w-0 w-full max-w-md sm:block">
        <SearchField
          value={value}
          onChange={setValue}
          onSubmit={submit}
          placeholder="Поиск"
          compact
        />
      </div>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={
          "flex h-9 w-9 items-center justify-center rounded-md border border-app bg-app-surface-muted sm:hidden " +
          (isSearchPage
            ? "text-app"
            : "text-app-muted hover:text-app")
        }
        aria-label="Поиск"
        title="Поиск"
        aria-haspopup="dialog"
        aria-expanded={open}
      >
        <SearchIcon />
      </button>
      <SearchDialog
        open={open}
        value={value}
        onChange={setValue}
        onSubmit={submit}
        onClose={() => setOpen(false)}
      />
    </div>
  );
}
