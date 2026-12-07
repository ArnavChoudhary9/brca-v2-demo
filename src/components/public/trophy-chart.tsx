"use client";

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { pts } from "@/lib/format";

interface Datum {
  name: string;
  total: number; // points100
  rank: number;
}

/** Horizontal bars, one series (single hue), sorted by rank. The standings table next to it is the table view. */
export function TrophyChart({ data, height }: { data: Datum[]; height?: number }) {
  const rows = data.map((d) => ({ ...d, value: d.total / 100 }));
  return (
    <div style={{ height: height ?? Math.max(220, rows.length * 30 + 40) }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} layout="vertical" margin={{ top: 4, right: 16, bottom: 4, left: 4 }} barCategoryGap={4}>
          <CartesianGrid horizontal={false} stroke="var(--border)" strokeDasharray="2 4" />
          <XAxis type="number" tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} axisLine={false} tickLine={false} />
          <YAxis
            type="category"
            dataKey="name"
            width={84}
            tick={{ fontSize: 12, fill: "var(--foreground)" }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip
            cursor={{ fill: "var(--muted)", opacity: 0.6 }}
            content={({ active, payload }) => {
              if (!active || !payload?.length) return null;
              const d = payload[0].payload as Datum;
              return (
                <div className="rounded-md border bg-popover px-2.5 py-1.5 text-xs shadow-md">
                  <div className="font-semibold">{d.name}</div>
                  <div className="text-muted-foreground">
                    Rank {d.rank} · <span className="font-medium text-foreground tabular-nums">{pts(d.total)} pts</span>
                  </div>
                </div>
              );
            }}
          />
          <Bar dataKey="value" fill="var(--primary)" radius={[0, 4, 4, 0]} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
