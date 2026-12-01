'use client';

import { ChevronDown } from 'lucide-react';
import Link from 'next/link';
import { DropdownMenu } from 'radix-ui';
import { type ReactNode, useRef } from 'react';
import { Button, buttonClass } from './button';

export interface Action {
  label: string;
  icon?: ReactNode;
  /** A ação principal fica à vista, na cor de ação. */
  primary?: boolean;
  /** Um endereço (link) ou algo a fazer. */
  href?: string;
  /** Abre em outra aba. */
  external?: boolean;
  onSelect?: () => void;
  disabled?: boolean;
  /** Destrutiva: vai ao fim do menu, em vermelho. */
  danger?: boolean;
  /** No desktop, a tela já mostra isto de outro jeito. Só vale dentro do menu. */
  phoneOnly?: boolean;
}

/** Até duas ações ficam à vista. Com mais, fica a principal e o resto entra em "Ações". */
export function splitActions<T extends { primary?: boolean }>(actions: T[]) {
  if (actions.length <= 2) return { visible: actions, grouped: [] as T[] };
  const main = actions.find((action) => action.primary);
  return {
    visible: main ? [main] : [],
    grouped: actions.filter((action) => action !== main),
  };
}

/** As ações de uma tela. As que o momento ou o perfil não permitem chegam como `false`. */
export function Actions({ actions }: { actions: (Action | false | null | undefined)[] }) {
  const { visible, grouped } = splitActions(actions.filter((action) => !!action));
  const main = visible.find((action) => action.primary);
  const trigger = useRef<HTMLButtonElement>(null);
  // A ação roda depois de o menu fechar: uma folha aberta por ela devolve o foco ao botão.
  const chosen = useRef<(() => void) | undefined>(undefined);
  const safe = grouped.filter((action) => !action.danger);
  const dangerous = grouped.filter((action) => action.danger);

  const item = (action: Action) => (
    <DropdownMenu.Item
      key={action.label}
      asChild={!!action.href}
      disabled={action.disabled ?? false}
      onSelect={() => {
        chosen.current = action.onSelect;
      }}
      className={`menu-item ${action.danger ? 'text-danger' : ''} ${action.phoneOnly ? 'md:hidden!' : ''}`}
    >
      {action.href ? <Target action={action} /> : <Label action={action} />}
    </DropdownMenu.Item>
  );

  return (
    // No celular, os botões dividem a largura.
    <div className="flex gap-2 *:flex-1 md:*:flex-none">
      {visible.map((action) => {
        const variant = action === main ? 'primary' : 'secondary';
        return action.href ? (
          <Target key={action.label} action={action} className={buttonClass(variant)} />
        ) : (
          <Button
            key={action.label}
            variant={variant}
            disabled={action.disabled}
            onClick={action.onSelect}
          >
            <Label action={action} />
          </Button>
        );
      })}
      {grouped.length > 0 ? (
        // Sem modo modal: ele esconderia do leitor de tela o resto da página, que continua
        // focável (o link "Ir para o conteúdo").
        <DropdownMenu.Root modal={false}>
          <DropdownMenu.Trigger ref={trigger} className={buttonClass()}>
            Ações <ChevronDown size={16} aria-hidden />
          </DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Content
              align="end"
              sideOffset={4}
              collisionPadding={12}
              className="menu z-50 min-w-56 p-1.5 print:hidden"
              onCloseAutoFocus={(event) => {
                const run = chosen.current;
                if (!run) return;
                chosen.current = undefined;
                event.preventDefault();
                trigger.current?.focus();
                run();
              }}
            >
              {safe.map(item)}
              {safe.length > 0 && dangerous.length > 0 ? (
                <DropdownMenu.Separator className="my-1 h-px bg-border" />
              ) : null}
              {dangerous.map(item)}
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>
      ) : null}
    </div>
  );
}

function Label({ action }: { action: Action }) {
  // Um elemento só, para o conteúdo servir de filho a um item de menu.
  return (
    <span className="contents">
      {action.icon}
      {action.label}
    </span>
  );
}

/** O link de uma ação; recebe do menu o que o torna um item dele. */
function Target({ action, ...props }: { action: Action; className?: string }) {
  const content = <Label action={action} />;
  return action.external ? (
    <a {...props} href={action.href} target="_blank" rel="noreferrer">
      {content}
    </a>
  ) : (
    <Link {...props} href={action.href!}>
      {content}
    </Link>
  );
}
