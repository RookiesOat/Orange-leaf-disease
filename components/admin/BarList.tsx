"use client";

import { useState } from "react";

export type Bar = { key: string; label: string; value: number };

/**
 * Ranked horizontal bars, one series in one hue (identity comes from the row label,
 * so no legend). Thin bars with a 4px rounded data end, value label at the end,
 * and a per-bar hover/focus tooltip with count + share.
 */
export default function BarList({ bars, total, unit }: { bars: Bar[]; total: number; unit: string }) {
  const [hover, setHover] = useState<string | null>(null);
  const max = Math.max(1, ...bars.map((b) => b.value));

  return (
    <ul className="flex flex-col gap-[2px]">
      {bars.map((b) => {
        const share = total ? Math.round((b.value / total) * 1000) / 10 : 0;
        const active = hover === b.key;
        return (
          <li
            key={b.key}
            tabIndex={0}
            onMouseEnter={() => setHover(b.key)}
            onMouseLeave={() => setHover((h) => (h === b.key ? null : h))}
            onFocus={() => setHover(b.key)}
            onBlur={() => setHover((h) => (h === b.key ? null : h))}
            className="relative grid grid-cols-[minmax(0,9rem)_1fr] items-center gap-3 rounded-lg px-1 py-1.5 outline-none focus-visible:ring-2 focus-visible:ring-leaf-300"
          >
            <span className="truncate text-sm text-zinc-700" title={b.label}>
              {b.label}
            </span>
            <span className="flex items-center gap-2">
              <span
                className={`h-3 rounded-r-[4px] transition-colors ${active ? "bg-leaf-700" : "bg-leaf-500"}`}
                style={{ width: `${(b.value / max) * 100}%`, minWidth: b.value ? 4 : 0 }}
              />
              <span className="shrink-0 text-sm font-semibold tabular-nums text-zinc-800">{b.value}</span>
            </span>
            {active && (
              <span
                role="tooltip"
                className="pointer-events-none absolute -top-8 right-1 z-10 whitespace-nowrap rounded-lg bg-zinc-900 px-2.5 py-1 text-xs text-white shadow-lg"
              >
                {b.label}: {b.value} {unit} · {share}%
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
}
