import { useEffect } from "react";

import { SubtaskList, type SubtasksSummary } from "@/components/SubtaskList";
import { btnSecondary } from "@/lib/uiClasses";
import { useFocusTrap } from "@/lib/useFocusTrap";

export function SubtaskDialog({
  open,
  todoId,
  todoTitle,
  onClose,
  onSummaryChange,
}: {
  open: boolean;
  todoId: number;
  todoTitle: string;
  onClose: () => void;
  onSummaryChange?: (summary: SubtasksSummary) => void;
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
      className="overlay-app fixed inset-0 z-50 flex items-center justify-center p-4"
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={panelRef}
        className="flex max-h-[min(36rem,calc(100vh-2rem))] w-full max-w-md flex-col rounded-xl border border-app bg-app-modal p-5 shadow-app"
        role="dialog"
        aria-modal="true"
        aria-labelledby="subtask-dialog-title"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2
              id="subtask-dialog-title"
              className="text-lg font-semibold text-app"
            >
              Подзадачи
            </h2>
            <p className="mt-0.5 truncate text-sm text-app-subtle" title={todoTitle}>
              {todoTitle}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className={btnSecondary + " shrink-0 px-3 py-1.5 text-xs"}
          >
            Закрыть
          </button>
        </div>
        <div className="mt-4 min-h-0 flex-1 overflow-y-auto">
          <SubtaskList
            todoId={todoId}
            bare
            onSummaryChange={onSummaryChange}
          />
        </div>
      </div>
    </div>
  );
}
