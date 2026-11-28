'use client';

import { searchKey } from '@ordely/domain';
import { Command } from 'cmdk';
import { ChevronsUpDown } from 'lucide-react';
import { Popover } from 'radix-ui';
import { useState } from 'react';
import { controlClass } from './field';

export interface ComboboxOption {
  id: string;
  label: string;
  detail?: string;
}

const MAX_RESULTS = 6;

const itemClass =
  'flex min-h-11 cursor-pointer items-center justify-between gap-3 px-3 data-[selected=true]:bg-accent-subtle md:min-h-8';

/** Escolha com busca; a última opção cria um registro com o texto digitado. */
export function Combobox({
  label,
  placeholder,
  options,
  selected,
  onSelect,
  onCreate,
}: {
  label: string;
  placeholder: string;
  options: ComboboxOption[];
  /** Nome do que está escolhido; sem ele, o botão mostra o convite a escolher. */
  selected?: string | undefined;
  onSelect: (id: string) => void;
  onCreate: (name: string) => void;
}) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);

  const needle = searchKey(query);
  const matches = options
    .filter((option) => searchKey(`${option.label} ${option.detail ?? ''}`).includes(needle))
    .slice(0, MAX_RESULTS);
  const canCreate = needle !== '' && !options.some((option) => searchKey(option.label) === needle);

  function change(next: boolean) {
    setOpen(next);
    if (!next) setQuery('');
  }

  return (
    <Popover.Root open={open} onOpenChange={change}>
      <Popover.Trigger
        type="button"
        // O nome falado inclui o texto visível, para quem opera por voz (WCAG 2.5.3).
        aria-label={`${label}: ${selected ?? placeholder}`}
        className={`${controlClass} flex items-center justify-between gap-2 text-left`}
      >
        <span className={`truncate ${selected ? '' : 'text-text-muted'}`}>
          {selected ?? placeholder}
        </span>
        <ChevronsUpDown size={16} aria-hidden className="shrink-0 text-text-muted" />
      </Popover.Trigger>
      {/* Sem portal: dentro de uma folha, a lista continua no escopo de foco dela. */}
      <Popover.Content
        align="start"
        sideOffset={4}
        className="z-50 w-[var(--radix-popover-trigger-width)] overflow-hidden rounded-md border border-border bg-surface shadow-[0_4px_16px_rgb(0_0_0/0.08)]"
      >
        <Command shouldFilter={false} label={label} loop>
          <Command.Input
            value={query}
            onValueChange={setQuery}
            placeholder={placeholder}
            className={`${controlClass} rounded-none border-0 border-b`}
          />
          <Command.List className="max-h-60 overflow-y-auto py-1">
            {matches.length === 0 && !canCreate ? (
              <p className="px-3 py-2 text-text-muted">Digite para criar.</p>
            ) : null}
            {matches.map((option) => (
              <Command.Item
                key={option.id}
                value={option.id}
                className={itemClass}
                onSelect={() => {
                  onSelect(option.id);
                  change(false);
                }}
              >
                <span className="truncate">{option.label}</span>
                {option.detail ? (
                  <span className="shrink-0 text-xs text-text-muted">{option.detail}</span>
                ) : null}
              </Command.Item>
            ))}
            {canCreate ? (
              <Command.Item
                value="__create"
                className={`${itemClass} font-medium text-accent-text`}
                onSelect={() => {
                  onCreate(query.trim());
                  change(false);
                }}
              >
                Criar “{query.trim()}”
              </Command.Item>
            ) : null}
          </Command.List>
        </Command>
      </Popover.Content>
    </Popover.Root>
  );
}
