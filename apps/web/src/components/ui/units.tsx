const MAX_PIPS = 12;

/** Assinatura visual da Ordely: uma barra por unidade, preenchida quando atendida. */
export function Units({
  filled,
  total,
  label,
  unavailable = false,
}: {
  filled: number;
  total: number;
  label: string;
  unavailable?: boolean;
}) {
  const description = `${label}: ${filled} de ${total}`;
  if (total > MAX_PIPS) {
    return (
      <span aria-label={description} className="font-mono text-xs">
        {filled}/{total}
      </span>
    );
  }
  return (
    <span role="img" aria-label={description} className="inline-flex items-center gap-[3px]">
      {Array.from({ length: total }, (_, index) => (
        <span
          key={index}
          className={`h-4 w-[7px] rounded-[2px] ${
            index < filled ? 'bg-success' : unavailable ? 'bg-danger/35' : 'bg-border-strong'
          }`}
        />
      ))}
    </span>
  );
}
