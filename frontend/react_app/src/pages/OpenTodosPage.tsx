import { useEffect, useMemo, useState } from "react";
import { useLocation, useSearchParams } from "react-router-dom";

import { ArchiveTagFilter, OpenTodoStatusFilter } from "@/components/ArchiveFilters";
import { ArchiveShell } from "@/components/ArchiveShell";
import { FilterBar } from "@/components/FilterBar";
import { ListPager } from "@/components/ListPager";
import { SortBar } from "@/components/SortBar";
import { TodoList, type TodoRow } from "@/components/TodoList";
import { apiFetch } from "@/lib/api";
import { resolveArchiveRange } from "@/lib/archive";
import {
  matchesArchiveQuery,
  pageSlice,
  parsePage,
  parsePageSize,
} from "@/lib/listPage";
import { backFromState } from "@/lib/nav";
import {
  useHiddenSystemTags,
  visibleTagOptions,
  type TagOption,
} from "@/lib/tags";
import { isOverdue, todoInDateRange } from "@/lib/todoFilters";
import { parseTodoSort, sortTodos } from "@/lib/todoSort";

export function OpenTodosPage() {
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const backTo = backFromState(location.state);
  const tag = searchParams.get("tag") ?? "";
  const q = (searchParams.get("q") ?? "").trim();
  const status = searchParams.get("status") ?? "";
  const overdue = searchParams.get("overdue") ?? "";
  const priority = searchParams.get("priority") ?? "";
  const range = resolveArchiveRange(searchParams);
  const sort = parseTodoSort(searchParams.get("sort"), "new");
  const { hidden } = useHiddenSystemTags();

  const [todos, setTodos] = useState<TodoRow[]>([]);
  const [tags, setTags] = useState<TagOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        setError("");
        setLoading(true);
        const [todosRes, tagsRes] = await Promise.all([
          apiFetch("/todos/"),
          apiFetch("/tags/"),
        ]);
        if (!todosRes.ok) throw new Error("load failed");
        const data = (await todosRes.json()) as TodoRow[];
        if (cancelled) return;
        setTodos(data);
        if (tagsRes.ok) {
          setTags((await tagsRes.json()) as TagOption[]);
        }
      } catch (e) {
        console.error(e);
        if (!cancelled) setError("Не удалось загрузить задачи");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  const rows = useMemo(() => {
    const filtered = todos.filter((todo) => {
      if (range.from && range.to && !todoInDateRange(todo, range.from, range.to)) {
        return false;
      }
      if (overdue === "1") {
        if (!isOverdue(todo)) return false;
      } else if (status && status !== "all") {
        if (todo.status !== status) return false;
      } else if (status !== "all" && todo.status === "done") {
        return false;
      }
      if (priority && todo.priority !== priority) return false;
      if (tag && !(todo.tags ?? []).some((item) => String(item.id) === tag)) {
        return false;
      }
      if (
        !matchesArchiveQuery(
          [
            todo.title,
            todo.description,
            ...(todo.tags ?? []).map((item) => item.tag_name),
          ],
          q,
        )
      ) {
        return false;
      }
      return true;
    });
    return sortTodos(filtered, sort);
  }, [todos, range.from, range.to, status, overdue, priority, tag, q, sort]);

  const pageSize = parsePageSize(searchParams.get("limit"));
  const pageCount = Math.max(1, Math.ceil(rows.length / pageSize));
  const page = parsePage(searchParams.get("page"), pageCount);
  const visible = pageSlice(rows, page, pageSize);
  const facts = rows.length ? `${rows.length}` : "";
  const tagOptions = visibleTagOptions(tags, hidden, tag ? [Number(tag)] : []);

  return (
    <ArchiveShell
      collection="open"
      kind="todos"
      title="Задачи"
      backTo={backTo}
      loading={loading}
      error={error}
      facts={loading ? "" : facts}
      extra={
        <div className="mt-3 space-y-2">
          <OpenTodoStatusFilter />
          {tagOptions.length ? <ArchiveTagFilter tags={tags} /> : null}
        </div>
      }
      tools={
        <div className="flex items-center gap-2">
          <FilterBar className="hidden sm:block" />
          <SortBar defaultSort="new" />
        </div>
      }
    >
      {rows.length > 0 ? (
        <>
          <TodoList
            todos={visible}
            whenMode="list"
            onUpdated={(todo) =>
              setTodos((prev) =>
                prev.map((row) => (row.id === todo.id ? todo : row)),
              )
            }
            onDeleted={(id) =>
              setTodos((prev) => prev.filter((row) => row.id !== id))
            }
          />
          <ListPager total={rows.length} />
        </>
      ) : loading ? null : (
        <p className="text-sm text-app-subtle">
          {q
            ? "Ничего не найдено"
            : tag || (status && status !== "all") || priority || overdue
              ? "Нет задач с этими фильтрами"
              : range.period === "all"
                ? "Нет задач"
                : "Нет задач за этот период"}
        </p>
      )}
    </ArchiveShell>
  );
}
