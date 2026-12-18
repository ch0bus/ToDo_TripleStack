import { lazy, Suspense } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";

import { AppLayout } from "@/layouts/AppLayout";
import { HomePage } from "@/pages/HomePage";
import { LoginPage } from "@/pages/LoginPage";
import { RegisterPage } from "@/pages/RegisterPage";
import { ProtectedRoute } from "@/routes/ProtectedRoute";

const CalendarPage = lazy(() =>
  import("@/pages/CalendarPage").then((m) => ({ default: m.CalendarPage })),
);
const DayNotePage = lazy(() =>
  import("@/pages/DayNotePage").then((m) => ({ default: m.DayNotePage })),
);
const NotesPage = lazy(() =>
  import("@/pages/NotesPage").then((m) => ({ default: m.NotesPage })),
);
const EventFormPage = lazy(() =>
  import("@/pages/EventFormPage").then((m) => ({ default: m.EventFormPage })),
);
const ArchiveEventsPage = lazy(() =>
  import("@/pages/ArchiveEventsPage").then((m) => ({
    default: m.ArchiveEventsPage,
  })),
);
const ArchiveTodosPage = lazy(() =>
  import("@/pages/ArchiveTodosPage").then((m) => ({
    default: m.ArchiveTodosPage,
  })),
);
const OpenTodosPage = lazy(() =>
  import("@/pages/OpenTodosPage").then((m) => ({ default: m.OpenTodosPage })),
);
const OpenEventsPage = lazy(() =>
  import("@/pages/OpenEventsPage").then((m) => ({ default: m.OpenEventsPage })),
);
const SearchPage = lazy(() =>
  import("@/pages/SearchPage").then((m) => ({ default: m.SearchPage })),
);
const SettingsPage = lazy(() =>
  import("@/pages/SettingsPage").then((m) => ({ default: m.SettingsPage })),
);
const ShiftSettingsPage = lazy(() =>
  import("@/pages/ShiftSettingsPage").then((m) => ({
    default: m.ShiftSettingsPage,
  })),
);
const TodoCreatePage = lazy(() =>
  import("@/pages/TodoCreatePage").then((m) => ({ default: m.TodoCreatePage })),
);
const TodoDetailPage = lazy(() =>
  import("@/pages/TodoDetailPage").then((m) => ({ default: m.TodoDetailPage })),
);

function PageFallback() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-8 text-sm text-app-muted">
      Загрузка…
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />

        <Route element={<AppLayout />}>
          <Route path="/" element={<HomePage />} />
          <Route
            element={
              <Suspense fallback={<PageFallback />}>
                <ProtectedRoute />
              </Suspense>
            }
          >
            <Route path="/todos/new" element={<TodoCreatePage />} />
            <Route path="/todos/:todoId" element={<TodoDetailPage />} />
            <Route path="/notes" element={<NotesPage />} />
            <Route path="/notes/:date" element={<DayNotePage />} />
            <Route path="/events/new" element={<EventFormPage />} />
            <Route path="/events/:eventId" element={<EventFormPage />} />
            <Route path="/search" element={<SearchPage />} />
            <Route path="/archive/todos" element={<ArchiveTodosPage />} />
            <Route path="/archive/events" element={<ArchiveEventsPage />} />
            <Route path="/open/todos" element={<OpenTodosPage />} />
            <Route path="/open/events" element={<OpenEventsPage />} />
            <Route path="/calendar" element={<CalendarPage />} />
            <Route path="/settings/shifts" element={<ShiftSettingsPage />} />
            <Route path="/settings" element={<SettingsPage />} />
          </Route>
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
