'use client';

import { type ReactNode, useEffect, useRef, useState } from 'react';

/**
 * Os gráficos do painel (DESIGN §9), em SVG desenhado na largura real do quadro: o texto fica
 * sempre no mesmo tamanho. Todos repetem números que estão escritos ao lado ou numa tabela, por
 * isso ficam fora do leitor de tela.
 */

const compactFormat = new Intl.NumberFormat('pt-BR', {
  notation: 'compact',
  maximumFractionDigits: 1,
});

/** "31,3 mil", para eixos e rótulos curtos. */
export const compact = (minor: string | number) => compactFormat.format(Number(minor) / 100);

/** As cores das partes, na ordem das maiores para as menores; a última é "Outras". */
export const SERIES = [
  'var(--chart-1)',
  'var(--chart-2)',
  'var(--chart-3)',
  'var(--chart-4)',
  'var(--chart-5)',
] as const;
export const REST = 'var(--chart-rest)';

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setWidth(Math.round(entry.contentRect.width));
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return [ref, width] as const;
}

const path = (points: [number, number][]) =>
  points.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join('');

/** A linha dos seis meses sob cada número, sem eixos; o último ponto marcado. */
export function Sparkline({ values, color }: { values: number[]; color: string }) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const height = 32;
  const max = Math.max(...values);
  const min = Math.min(0, ...values);
  const span = max - min || 1;
  const points = values.map(
    (value, i) =>
      [
        3 + (i * (width - 6)) / Math.max(1, values.length - 1),
        height - 3 - ((value - min) / span) * (height - 8),
      ] as [number, number],
  );
  const last = points.at(-1);
  return (
    <div ref={ref} aria-hidden className="h-8 w-full">
      {width > 0 && last ? (
        <svg width={width} height={height} className="block overflow-visible">
          <path
            d={`${path(points)}L${last[0]},${height}L${points[0]![0]},${height}Z`}
            fill={color}
            opacity={0.12}
          />
          <path
            d={path(points)}
            fill="none"
            stroke={color}
            strokeWidth={1.75}
            strokeLinejoin="round"
          />
          <circle cx={last[0]} cy={last[1]} r={2.75} fill={color} />
        </svg>
      ) : null}
    </div>
  );
}

export interface TrendPoint {
  label: string;
  sold: number;
  received: number;
  profit: number | null;
  tip: ReactNode;
}

/**
 * Vendido em barras, recebido e lucro realizado em linhas, nos seis meses; o mês escolhido em
 * violeta cheio. Ao passar o mouse, os números do mês.
 */
export function TrendChart({ points, height = 300 }: { points: TrendPoint[]; height?: number }) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [active, setActive] = useState<number | null>(null);
  const pad = { left: 52, right: 8, top: 24, bottom: 28 };
  const values = points.flatMap((p) => [p.sold, p.received, p.profit ?? 0]);
  const top = niceCeiling(Math.max(1, ...values));
  const bottom = Math.min(0, ...values) < 0 ? -niceCeiling(-Math.min(...values)) : 0;
  const plot = { w: Math.max(0, width - pad.left - pad.right), h: height - pad.top - pad.bottom };
  const band = plot.w / Math.max(1, points.length);
  const x = (i: number) => pad.left + band * i + band / 2;
  const y = (v: number) => pad.top + plot.h * (1 - (v - bottom) / (top - bottom));
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => bottom + (top - bottom) * t);
  const bar = Math.min(56, band * 0.56);
  const last = points.length - 1;
  const hasProfit = points.some((p) => p.profit !== null);

  return (
    <div ref={ref} aria-hidden className="relative w-full" style={{ height }}>
      {width > 0 ? (
        <svg width={width} height={height} className="block" onMouseLeave={() => setActive(null)}>
          {ticks.map((tick) => (
            <g key={tick}>
              <line
                x1={pad.left}
                x2={width - pad.right}
                y1={y(tick)}
                y2={y(tick)}
                stroke={tick === 0 ? 'var(--border-strong)' : 'var(--border)'}
              />
              <text
                x={pad.left - 10}
                y={y(tick) + 4}
                textAnchor="end"
                fontSize={11}
                fill="var(--text-muted)"
              >
                {tick === 0 ? '0' : compact(tick)}
              </text>
            </g>
          ))}
          {points.map((p, i) => (
            <g key={p.label}>
              <rect
                x={x(i) - bar / 2}
                y={Math.min(y(p.sold), y(0))}
                width={bar}
                height={Math.max(1, Math.abs(y(0) - y(p.sold)))}
                rx={3}
                fill="var(--chart-sold)"
                opacity={i === last ? 1 : active === i ? 0.5 : 0.3}
              />
              <text
                x={x(i)}
                y={height - 8}
                textAnchor="middle"
                fontSize={12}
                fontWeight={i === last ? 600 : 400}
                fill={i === last ? 'var(--text)' : 'var(--text-muted)'}
              >
                {p.label}
              </text>
              {i === last ? (
                <text
                  x={x(i)}
                  y={y(p.sold) - 8}
                  textAnchor="middle"
                  fontSize={12}
                  fontWeight={600}
                  fill="var(--text)"
                >
                  {compact(p.sold)}
                </text>
              ) : null}
            </g>
          ))}
          <path
            d={path(points.map((p, i) => [x(i), y(p.received)]))}
            fill="none"
            stroke="var(--chart-received)"
            strokeWidth={2.25}
            strokeLinejoin="round"
          />
          {points.map((p, i) => (
            <circle
              key={p.label}
              cx={x(i)}
              cy={y(p.received)}
              r={3.25}
              fill="var(--surface)"
              stroke="var(--chart-received)"
              strokeWidth={2}
            />
          ))}
          {hasProfit ? (
            <>
              <path
                d={path(points.map((p, i) => [x(i), y(p.profit ?? 0)]))}
                fill="none"
                stroke="var(--chart-profit)"
                strokeWidth={2.25}
                strokeDasharray="5 4"
              />
              {points.map((p, i) => (
                <rect
                  key={p.label}
                  x={x(i) - 3.25}
                  y={y(p.profit ?? 0) - 3.25}
                  width={6.5}
                  height={6.5}
                  fill="var(--surface)"
                  stroke="var(--chart-profit)"
                  strokeWidth={2}
                />
              ))}
            </>
          ) : null}
          {points.map((p, i) => (
            <rect
              key={p.label}
              x={pad.left + band * i}
              y={pad.top}
              width={band}
              height={plot.h}
              fill="transparent"
              onMouseEnter={() => setActive(i)}
            />
          ))}
        </svg>
      ) : null}
      {active !== null && points[active] ? (
        <div
          className="menu pointer-events-none absolute top-2 z-10 w-48 p-2.5 text-[12px]"
          style={{
            left: Math.min(Math.max(0, x(active) - 96), Math.max(0, width - 192)),
          }}
        >
          {points[active].tip}
        </div>
      ) : null}
    </div>
  );
}

/** O próximo valor redondo acima, para o topo do eixo: 31 mil vira 40 mil. */
function niceCeiling(value: number) {
  const power = 10 ** Math.floor(Math.log10(value));
  const step = [1, 2, 2.5, 4, 5, 10].find((s) => s * power >= value) ?? 10;
  return step * power;
}

/** O todo em fatias, maiores primeiro, com o total no meio. */
export function Donut({
  parts,
  center,
  caption,
}: {
  parts: { value: number; color: string }[];
  center: string;
  caption: string;
}) {
  const size = 124;
  const stroke = 18;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const total = parts.reduce((sum, part) => sum + part.value, 0) || 1;
  const lengths = parts.map((part) => (part.value / total) * circumference);
  const offsets = lengths.map((_, i) => lengths.slice(0, i).reduce((sum, l) => sum + l, 0));
  return (
    <svg
      aria-hidden
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      className="shrink-0"
    >
      {parts.map((part, i) => {
        const length = lengths[i] ?? 0;
        const gap = parts.length > 1 ? 2 : 0;
        const slice = (
          <circle
            key={i}
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={part.color}
            strokeWidth={stroke}
            strokeDasharray={`${Math.max(0, length - gap)} ${circumference}`}
            strokeDashoffset={-(offsets[i] ?? 0)}
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
          />
        );
        return slice;
      })}
      <text
        x={size / 2}
        y={size / 2 - 1}
        textAnchor="middle"
        fontSize={17}
        fontWeight={600}
        fill="var(--text)"
      >
        {center}
      </text>
      <text
        x={size / 2}
        y={size / 2 + 17}
        textAnchor="middle"
        fontSize={11}
        fill="var(--text-muted)"
      >
        {caption}
      </text>
    </svg>
  );
}

/** Uma barra só, repartida nas partes do todo. */
export function ShareBar({ parts }: { parts: { value: number; color: string }[] }) {
  const total = parts.reduce((sum, part) => sum + part.value, 0);
  if (total === 0) return <div aria-hidden className="h-3.5 rounded-[3px] bg-surface-subtle" />;
  return (
    <div aria-hidden className="flex h-3.5 gap-0.5 overflow-hidden rounded-[3px]">
      {parts
        .filter((part) => part.value > 0)
        .map((part, i) => (
          <span
            key={i}
            className="block h-full"
            style={{ width: `${(part.value / total) * 100}%`, background: part.color }}
          />
        ))}
    </div>
  );
}

/** A barra sob cada linha de uma lista ordenada, do tamanho da maior. */
export function Meter({ value, max, color }: { value: number; max: number; color: string }) {
  return (
    <span aria-hidden className="mt-1.5 block h-2 overflow-hidden rounded-[2px] bg-surface-subtle">
      <span
        className="block h-full rounded-[2px]"
        style={{ width: `${max > 0 ? (value / max) * 100 : 0}%`, background: color }}
      />
    </span>
  );
}

/** Vendido e recebido em cada quarto do mês, lado a lado. */
export function WeekBars({
  weeks,
}: {
  weeks: { label: string; sold: number; received: number }[];
}) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const height = 176;
  const pad = { top: 20, bottom: 24 };
  const top = Math.max(1, ...weeks.flatMap((w) => [w.sold, w.received]));
  const y = (v: number) => pad.top + (height - pad.top - pad.bottom) * (1 - Math.max(0, v) / top);
  const group = width / Math.max(1, weeks.length);
  const bar = Math.min(26, group * 0.3);
  return (
    <div ref={ref} aria-hidden className="w-full" style={{ height }}>
      {width > 0 ? (
        <svg width={width} height={height} className="block">
          <line x1={0} x2={width} y1={y(0)} y2={y(0)} stroke="var(--border-strong)" />
          {weeks.map((week, i) => {
            const center = group * i + group / 2;
            return (
              <g key={week.label}>
                <rect
                  x={center - bar - 1.5}
                  y={y(week.sold)}
                  width={bar}
                  height={y(0) - y(week.sold)}
                  rx={2}
                  fill="var(--chart-sold)"
                />
                <rect
                  x={center + 1.5}
                  y={y(week.received)}
                  width={bar}
                  height={y(0) - y(week.received)}
                  rx={2}
                  fill="var(--chart-received)"
                />
                <text
                  x={center}
                  y={y(Math.max(week.sold, week.received)) - 7}
                  textAnchor="middle"
                  fontSize={11}
                  fill="var(--text-muted)"
                >
                  {compact(week.sold)}
                </text>
                <text
                  x={center}
                  y={height - 7}
                  textAnchor="middle"
                  fontSize={11.5}
                  fill="var(--text-muted)"
                >
                  {week.label}
                </text>
              </g>
            );
          })}
        </svg>
      ) : null}
    </div>
  );
}

/** A chave de cores de um gráfico, em texto. */
export function Key({ items }: { items: { label: string; color: string; line?: boolean }[] }) {
  return (
    <span aria-hidden className="flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-text-muted">
      {items.map((item) => (
        <span key={item.label} className="inline-flex items-center gap-1.5">
          <span
            className={item.line ? 'h-0.5 w-3.5' : 'size-2.5 rounded-[2px]'}
            style={{ background: item.color }}
          />
          {item.label}
        </span>
      ))}
    </span>
  );
}
