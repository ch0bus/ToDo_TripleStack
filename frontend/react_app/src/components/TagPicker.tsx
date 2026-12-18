import { useState } from "react";
import { Link } from "react-router-dom";

import { ChoiceChip, PropertyField } from "@/components/FormFields";
import {
  useHiddenSystemTags,
  visibleTagOptions,
  type TagOption,
} from "@/lib/tags";

export function TagPicker({
  tags,
  selectedIds,
  onToggle,
  label = "Теги",
  compact = false,
}: {
  tags: TagOption[];
  selectedIds: number[];
  onToggle: (id: number) => void;
  label?: string;
  compact?: boolean;
}) {
  const { hidden } = useHiddenSystemTags();
  const allTags = visibleTagOptions(tags, hidden, selectedIds);
  const [expanded, setExpanded] = useState(false);

  if (allTags.length === 0) {
    return (
      <p className="px-4 text-xs text-app-subtle lg:px-0">
        Нет тегов. Добавьте их в{" "}
        <Link to="/settings" className="text-app-accent hover:underline">
          Настройках
        </Link>
        .
      </p>
    );
  }

  const selected = allTags.filter((tag) => selectedIds.includes(tag.id));
  const rest = allTags.filter((tag) => !selectedIds.includes(tag.id));
  const showRest = !compact || expanded;

  const chips = (
    <div className="flex flex-wrap gap-1">
      {selected.map((tag) => (
        <ChoiceChip
          key={tag.id}
          selected
          onClick={() => onToggle(tag.id)}
        >
          #{tag.tag_name}
        </ChoiceChip>
      ))}
      {compact && !expanded ? (
        <button
          type="button"
          onClick={() => setExpanded(true)}
          className="inline-flex items-center rounded-md px-2 py-1.5 text-xs text-app-subtle hover:bg-app-surface-muted hover:text-app"
        >
          {selected.length ? "Ещё" : "Добавить теги"}
        </button>
      ) : null}
      {(showRest ? rest : []).map((tag) => (
        <ChoiceChip
          key={tag.id}
          selected={false}
          onClick={() => onToggle(tag.id)}
        >
          #{tag.tag_name}
        </ChoiceChip>
      ))}
    </div>
  );

  if (compact) {
    return (
      <div className="px-4 lg:px-0">
        <div className="lg:hidden">{chips}</div>
        <div className="hidden lg:block">
          <PropertyField label={label}>
            <div className="flex flex-wrap gap-1">
              {allTags.map((tag) => (
                <ChoiceChip
                  key={tag.id}
                  selected={selectedIds.includes(tag.id)}
                  onClick={() => onToggle(tag.id)}
                >
                  #{tag.tag_name}
                </ChoiceChip>
              ))}
            </div>
          </PropertyField>
        </div>
      </div>
    );
  }

  return (
    <PropertyField label={label}>
      {chips}
    </PropertyField>
  );
}
