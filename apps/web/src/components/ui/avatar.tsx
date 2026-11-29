/** Iniciais de quem a linha representa; o nome está ao lado. */
export function Avatar({ name }: { name: string }) {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]!.toUpperCase())
    .join('');
  return (
    <span
      aria-hidden
      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-surface-subtle text-[11px] font-bold text-text ring-1 ring-border"
    >
      {initials}
    </span>
  );
}
