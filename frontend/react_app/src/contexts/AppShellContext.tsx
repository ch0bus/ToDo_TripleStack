import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";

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
};

const AppShellContext = createContext<AppShellContextValue | null>(null);

export function AppShellProvider({ children }: { children: ReactNode }) {
  const [filtersToggle, setFiltersToggle] = useState<(() => void) | null>(null);
  const [addTarget, setAddTarget] = useState<AddTarget | null>(null);

  // React treats a bare function as setState updater — wrap so we store the callback.
  const registerFiltersToggle = useCallback((fn: (() => void) | null) => {
    setFiltersToggle(() => fn);
  }, []);

  const registerAddTarget = useCallback((target: AddTarget | null) => {
    setAddTarget(target);
  }, []);

  const value = useMemo(
    () => ({
      filtersToggle,
      registerFiltersToggle,
      addTarget,
      registerAddTarget,
    }),
    [filtersToggle, registerFiltersToggle, addTarget, registerAddTarget],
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
