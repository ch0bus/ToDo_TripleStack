import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import type { TagOption } from "@/lib/tags";

export type AddTarget = {
  day: string;
  hasNote: boolean;
  attachDayToTodo: boolean;
};

type AppShellContextValue = {
  filtersToggle: (() => void) | null;
  registerFiltersToggle: (fn: (() => void) | null) => void;
  addTarget: AddTarget | null;
  registerAddTarget: (target: AddTarget | null) => void;
  eventColors: string[];
  registerEventColors: (colors: string[]) => void;
  noteTags: TagOption[];
  registerNoteTags: (tags: TagOption[]) => void;
};

const AppShellContext = createContext<AppShellContextValue | null>(null);

export function AppShellProvider({ children }: { children: ReactNode }) {
  const [filtersToggle, setFiltersToggle] = useState<(() => void) | null>(null);
  const [addTarget, setAddTarget] = useState<AddTarget | null>(null);
  const [eventColors, setEventColors] = useState<string[]>([]);
  const [noteTags, setNoteTags] = useState<TagOption[]>([]);

  // React treats a bare function as setState updater — wrap so we store the callback.
  const registerFiltersToggle = useCallback((fn: (() => void) | null) => {
    setFiltersToggle(() => fn);
  }, []);

  const registerAddTarget = useCallback((target: AddTarget | null) => {
    setAddTarget(target);
  }, []);

  const registerEventColors = useCallback((colors: string[]) => {
    setEventColors(colors);
  }, []);

  const registerNoteTags = useCallback((tags: TagOption[]) => {
    setNoteTags(tags);
  }, []);

  const value = useMemo(
    () => ({
      filtersToggle,
      registerFiltersToggle,
      addTarget,
      registerAddTarget,
      eventColors,
      registerEventColors,
      noteTags,
      registerNoteTags,
    }),
    [
      filtersToggle,
      registerFiltersToggle,
      addTarget,
      registerAddTarget,
      eventColors,
      registerEventColors,
      noteTags,
      registerNoteTags,
    ],
  );

  return (
    <AppShellContext.Provider value={value}>{children}</AppShellContext.Provider>
  );
}

export function useAppShell(): AppShellContextValue {
  const ctx = useContext(AppShellContext);
  if (!ctx) {
    throw new Error("useAppShell must be used within AppShellProvider");
  }
  return ctx;
}
