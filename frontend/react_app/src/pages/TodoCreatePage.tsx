import { useEffect, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";

import { TodoForm } from "@/components/TodoForm";
import { apiFetch } from "@/lib/api";
import { defaultDueAtDay, parseDateKey } from "@/lib/calendar";
import { backFromState, backLabel } from "@/lib/nav";
import type { TagOption } from "@/lib/tags";
import { toDatetimeLocalValue } from "@/lib/utils";

export function TodoCreatePage() {
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const backTo = backFromState(location.state);
  const day = parseDateKey(searchParams.get("day") ?? "");
  const defaultEventDate = day
    ? toDatetimeLocalValue(defaultDueAtDay(day).toISOString())
    : "";

  const [tags, setTags] = useState<TagOption[]>([]);

  useEffect(() => {
    async function loadTags() {
      const res = await apiFetch("/tags/");
      if (res.ok) setTags((await res.json()) as TagOption[]);
    }
    void loadTags();
  }, []);

  return (
    <div className="mx-auto max-w-5xl px-3 pb-8 pt-2 sm:px-4 sm:pt-6">
      <TodoForm
        tags={tags}
        defaultEventDate={defaultEventDate}
        backTo={backTo}
        backLabel={backLabel(backTo)}
        onCreated={(todo) => {
          const id = (todo as { id?: number }).id;
          if (id) {
            navigate(`/todos/${id}`, { replace: true, state: { from: backTo } });
            return;
          }
          navigate(backTo, { replace: true });
        }}
      />
    </div>
  );
}
