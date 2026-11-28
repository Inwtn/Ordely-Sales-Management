'use client';

import { type KeyboardEvent, useId, useState } from 'react';
import { normalizeForSearch } from '@/lib/format';
import { controlClass } from './field';

export interface ComboboxOption {
  id: string;
  label: string;
  detail?: string;
}

const MAX_RESULTS = 6;

/** Busca enquanto digita; a última opção cria um registro com o texto digitado. */
export function Combobox({
  label,
  placeholder,
  options,
  onSelect,
  onCreate,
}: {
  label: string;
  placeholder: string;
  options: ComboboxOption[];
  onSelect: (id: string) => void;
  onCreate: (name: string) => void;
}) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [highlighted, setHighlighted] = useState(0);
  const listId = useId();

  const needle = normalizeForSearch(query);
  const matches = options
    .filter((option) =>
      normalizeForSearch(`${option.label} ${option.detail ?? ''}`).includes(needle),
    )
    .slice(0, MAX_RESULTS);
  const exists = options.some((option) => normalizeForSearch(option.label) === needle);
  const canCreate = needle.length > 0 && !exists;
  const count = matches.length + (canCreate ? 1 : 0);

  function choose(index: number) {
    const match = matches[index];
    if (match) onSelect(match.id);
    else if (canCreate) onCreate(query.trim());
    else return;
    setQuery('');
    setOpen(false);
    setHighlighted(0);
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const step = event.key === 'ArrowDown' ? 1 : -1;
      setOpen(true);
      setHighlighted((current) => (count === 0 ? 0 : (current + step + count) % count));
    } else if (event.key === 'Enter' && open) {
      event.preventDefault();
      choose(highlighted);
    } else if (event.key === 'Escape') {
      setOpen(false);
    }
  }

  const optionClass = (index: number) =>
    `flex min-h-11 w-full cursor-pointer items-center justify-between gap-3 px-3 text-left md:min-h-8 ${
      index === highlighted ? 'bg-accent-subtle' : ''
    }`;

  return (
    <div className="relative">
      <input
        role="combobox"
        aria-label={label}
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={open && count > 0 ? `${listId}-${highlighted}` : undefined}
        autoComplete="off"
        name={label}
        spellCheck={false}
        className={controlClass}
        placeholder={placeholder}
        value={query}
        onChange={(event) => {
          setQuery(event.target.value);
          setHighlighted(0);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={onKeyDown}
      />
      {open && count > 0 ? (
        <ul
          id={listId}
          role="listbox"
          aria-label={label}
          className="absolute inset-x-0 top-full z-20 mt-1 overflow-hidden rounded-md border border-border bg-surface py-1 shadow-[0_4px_16px_rgb(0_0_0/0.08)]"
        >
          {matches.map((option, index) => (
            <li
              key={option.id}
              id={`${listId}-${index}`}
              role="option"
              aria-selected={index === highlighted}
              className={optionClass(index)}
              onPointerDown={(event) => event.preventDefault()}
              onClick={() => choose(index)}
            >
              <span className="truncate">{option.label}</span>
              {option.detail ? (
                <span className="shrink-0 text-xs text-text-muted">{option.detail}</span>
              ) : null}
            </li>
          ))}
          {canCreate ? (
            <li
              id={`${listId}-${matches.length}`}
              role="option"
              aria-selected={highlighted === matches.length}
              className={`${optionClass(matches.length)} font-medium text-accent-text`}
              onPointerDown={(event) => event.preventDefault()}
              onClick={() => choose(matches.length)}
            >
              Criar “{query.trim()}”
            </li>
          ) : null}
        </ul>
      ) : null}
    </div>
  );
}
