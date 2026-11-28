export function Fraction({
  value,
  total,
  label,
  bar = false,
}: {
  value: number;
  total: number;
  label: string;
  bar?: boolean;
}) {
  const ratio = total === 0 ? 0 : Math.min(1, value / total);
  return (
    <span className="inline-flex flex-col gap-1" aria-label={`${label}: ${value} de ${total}`}>
      <span aria-hidden>
        {value}/{total}
      </span>
      {bar ? (
        <span aria-hidden className="block h-0.5 w-full min-w-8 bg-border">
          <span className="block h-full bg-accent" style={{ width: `${ratio * 100}%` }} />
        </span>
      ) : null}
    </span>
  );
}
