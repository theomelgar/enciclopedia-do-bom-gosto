"use client";

import { useId, useState } from "react";
import { Tag } from "lucide-react";

interface Category {
  id: string;
  name: string;
  icon: string | null;
}

// Combobox acessível (passada de acessibilidade 2026-12-29): setas navegam,
// Enter seleciona, Esc fecha; opções também clicáveis sem roubar o foco.
export function CategoryAutocomplete({
  value,
  onChange,
  useSearch,
}: {
  value: string;
  onChange: (name: string) => void;
  useSearch: (q: string) => { data?: Category[] };
}) {
  const [open, setOpen] = useState(false);
  const [highlighted, setHighlighted] = useState(-1);
  const listboxId = useId();
  const { data: options } = useSearch(value);

  const exactMatch = options?.some((c) => c.name.toLowerCase() === value.trim().toLowerCase());
  const showList = open && value.trim().length > 0;
  const optionCount = (options?.length ?? 0) + (!exactMatch && value.trim() ? 1 : 0);

  function select(index: number) {
    const category = options?.[index];
    if (category) onChange(category.name);
    setOpen(false);
    setHighlighted(-1);
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      setOpen(true);
      setHighlighted((current) => {
        if (optionCount === 0) return -1;
        const next = e.key === "ArrowDown" ? current + 1 : current - 1;
        return (next + optionCount) % optionCount;
      });
    } else if (e.key === "Enter" && showList && highlighted >= 0) {
      e.preventDefault();
      select(highlighted);
    } else if (e.key === "Escape" && showList) {
      e.stopPropagation();
      setOpen(false);
      setHighlighted(-1);
    }
  }

  return (
    <div className="relative">
      <input
        value={value}
        role="combobox"
        aria-label="Categoria"
        aria-expanded={showList}
        aria-controls={listboxId}
        aria-activedescendant={highlighted >= 0 ? `${listboxId}-${highlighted}` : undefined}
        aria-autocomplete="list"
        autoComplete="off"
        onChange={(e) => {
          onChange(e.target.value);
          setOpen(true);
          setHighlighted(-1);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onKeyDown={onKeyDown}
        placeholder="Categoria"
        className="min-h-11 w-full rounded-lg border border-neutral/75 bg-surface px-3 py-2 text-text"
      />
      {showList && (
        <ul
          id={listboxId}
          role="listbox"
          aria-label="Categorias existentes"
          className="absolute z-10 mt-1 w-full rounded-lg bg-background shadow-md max-h-48 overflow-y-auto"
        >
          {options?.map((c, index) => (
            <li
              key={c.id}
              id={`${listboxId}-${index}`}
              role="option"
              aria-selected={index === highlighted}
              onMouseDown={(e) => {
                e.preventDefault();
                select(index);
              }}
              className={`flex min-h-11 cursor-pointer items-center px-3 py-2 text-text ${index === highlighted ? "bg-surface" : "hover:bg-surface"}`}
            >
              <Tag aria-hidden="true" size={14} className="mr-1 inline" />
              {c.name}
            </li>
          ))}
          {!exactMatch && value.trim().length > 0 && (
            <li
              id={`${listboxId}-${options?.length ?? 0}`}
              role="option"
              aria-selected={highlighted === (options?.length ?? 0)}
              onMouseDown={(e) => {
                e.preventDefault();
                select(options?.length ?? 0);
              }}
              className={`flex min-h-11 cursor-pointer items-center px-3 py-2 text-neutral text-sm ${highlighted === (options?.length ?? 0) ? "bg-surface" : ""}`}
            >
              Criar &quot;{value.trim()}&quot;
            </li>
          )}
        </ul>
      )}
    </div>
  );
}
