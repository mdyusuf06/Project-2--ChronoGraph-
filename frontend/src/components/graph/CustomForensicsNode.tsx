"use client";

import { Handle, Position, type Node, type NodeProps } from "@xyflow/react";
import type { ReactNode } from "react";
import type { GraphNodeLabel, GraphPropertyValue } from "@/src/types/chronograph";

export interface ForensicNodeData extends Record<string, unknown> {
  label: GraphNodeLabel;
  title: string;
  timestamp?: string | null;
  url?: string | null;
  properties?: Record<string, GraphPropertyValue>;
  isHighlighted: boolean;
  isDimmed: boolean;
}

export type CustomForensicsFlowNode = Node<ForensicNodeData, "forensic">;

export interface ForensicNodeStyle {
  badgeClass: string;
  iconWrapClass: string;
  borderClass: string;
  activeRingClass: string;
  glowClass: string;
  accentColor: string;
  dotClass: string;
  layer: number;
}

export const FORENSIC_NODE_STYLES: Record<GraphNodeLabel, ForensicNodeStyle> = {
  Person: {
    badgeClass:
      "border-sky-500/40 bg-sky-500/12 text-sky-700 dark:text-sky-300",
    iconWrapClass:
      "border-sky-500/35 bg-sky-500/15 text-sky-600 dark:text-sky-300",
    borderClass: "border-sky-500/45",
    activeRingClass: "border-sky-400 ring-sky-400/55",
    glowClass: "shadow-[0_0_24px_rgba(14,165,233,0.34)]",
    accentColor: "#0ea5e9",
    dotClass: "bg-sky-500",
    layer: 0,
  },
  Technology: {
    badgeClass:
      "border-purple-500/40 bg-purple-500/12 text-purple-700 dark:text-purple-300",
    iconWrapClass:
      "border-purple-500/35 bg-purple-500/15 text-purple-600 dark:text-purple-300",
    borderClass: "border-purple-500/45",
    activeRingClass: "border-purple-400 ring-purple-400/55",
    glowClass: "shadow-[0_0_24px_rgba(168,85,247,0.34)]",
    accentColor: "#a855f7",
    dotClass: "bg-purple-500",
    layer: 1,
  },
  Decision: {
    badgeClass:
      "border-amber-500/45 bg-amber-500/12 text-amber-700 dark:text-amber-300",
    iconWrapClass:
      "border-amber-500/40 bg-amber-500/15 text-amber-600 dark:text-amber-300",
    borderClass: "border-amber-500/55 border-2",
    activeRingClass: "border-amber-400 ring-amber-400/60",
    glowClass: "shadow-[0_0_24px_rgba(245,158,11,0.36)]",
    accentColor: "#f59e0b",
    dotClass: "bg-amber-500",
    layer: 2,
  },
  Ticket: {
    badgeClass:
      "border-blue-500/40 bg-blue-500/12 text-blue-700 dark:text-blue-300",
    iconWrapClass:
      "border-blue-500/35 bg-blue-500/15 text-blue-600 dark:text-blue-300",
    borderClass: "border-blue-500/55 border-dashed",
    activeRingClass: "border-blue-400 border-solid ring-blue-400/55",
    glowClass: "shadow-[0_0_24px_rgba(59,130,246,0.34)]",
    accentColor: "#3b82f6",
    dotClass: "bg-blue-500",
    layer: 1,
  },
  Commit: {
    badgeClass:
      "border-emerald-500/40 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300",
    iconWrapClass:
      "border-emerald-500/35 bg-emerald-500/15 text-emerald-600 dark:text-emerald-300",
    borderClass: "border-emerald-500/45",
    activeRingClass: "border-emerald-400 ring-emerald-400/55",
    glowClass: "shadow-[0_0_24px_rgba(16,185,129,0.34)]",
    accentColor: "#10b981",
    dotClass: "bg-emerald-500",
    layer: 2,
  },
};

function renderNodeIcon(label: GraphNodeLabel): ReactNode {
  switch (label) {
    case "Person":
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.9}
          className="h-3.5 w-3.5"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M16 19a4 4 0 0 0-8 0M12 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Z"
          />
        </svg>
      );
    case "Technology":
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.9}
          className="h-3.5 w-3.5"
        >
          <rect x="7" y="7" width="10" height="10" rx="1.5" />
          <path
            strokeLinecap="round"
            d="M9 3v4M15 3v4M9 17v4M15 17v4M3 9h4M3 15h4M17 9h4M17 15h4"
          />
        </svg>
      );
    case "Decision":
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.9}
          className="h-3.5 w-3.5"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M12 3 21 12l-9 9-9-9 9-9Zm-2.5 9.2 1.8 1.8 3.4-3.6"
          />
        </svg>
      );
    case "Ticket":
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.9}
          className="h-3.5 w-3.5"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M4 8a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v2.2a1.8 1.8 0 0 0 0 3.6V16a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-2.2a1.8 1.8 0 0 0 0-3.6V8Z"
          />
          <path strokeLinecap="round" d="M10 9.5h4M10 14.5h4" />
        </svg>
      );
    case "Commit":
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.9}
          className="h-3.5 w-3.5"
        >
          <circle cx="12" cy="12" r="3" />
          <path strokeLinecap="round" d="M3 12h6M15 12h6" />
        </svg>
      );
  }
}

function formatNodeTimestamp(
  timestamp: string | null | undefined
): { date: string; time: string } | null {
  if (!timestamp) return null;
  const parsed = new Date(timestamp);
  if (Number.isNaN(parsed.getTime())) {
    return { date: timestamp.slice(0, 10), time: "" };
  }
  const iso = parsed.toISOString();
  return {
    date: iso.slice(0, 10),
    time: `${iso.slice(11, 16)} UTC`,
  };
}

function extractSecondaryTag(
  properties?: Record<string, GraphPropertyValue>
): string | null {
  if (!properties) return null;
  const candidates = ["role", "status", "state", "severity", "sha", "category"];
  for (const key of candidates) {
    const val = properties[key];
    if (typeof val === "string" && val.trim().length > 0) {
      return val;
    }
  }
  return null;
}

export function CustomForensicsNode({
  data,
  selected,
}: NodeProps<CustomForensicsFlowNode>) {
  const meta = FORENSIC_NODE_STYLES[data.label];
  const formattedTs = formatNodeTimestamp(data.timestamp);
  const secondaryTag = extractSecondaryTag(data.properties);
  const isActive = Boolean(selected || data.isHighlighted);

  return (
    <div
      className={`min-w-[216px] max-w-[248px] rounded-xl border bg-surface px-3 py-2.5 transition-all duration-200 ${
        isActive
          ? `scale-[1.02] ring-2 ring-offset-2 ring-offset-canvas ${meta.activeRingClass} ${meta.glowClass}`
          : `${meta.borderClass} shadow-xs hover:border-accent/60`
      } ${data.isDimmed && !isActive ? "opacity-40" : "opacity-100"}`}
    >
      <Handle
        type="target"
        position={Position.Left}
        className="!h-2 !w-2 !border-surface !bg-accent"
      />

      {/* Top row: icon + Neo4j label badge */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md border ${meta.iconWrapClass}`}
          >
            {renderNodeIcon(data.label)}
          </span>
          <span
            className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-wider ${meta.badgeClass}`}
          >
            {data.label}
          </span>
        </div>

        {secondaryTag && (
          <span className="max-w-[96px] truncate rounded bg-surface-elevated px-1.5 py-0.5 font-mono text-[9px] text-ink-muted">
            {secondaryTag}
          </span>
        )}
      </div>

      {/* Node Title */}
      <p className="mt-2 text-xs font-semibold leading-snug text-ink">
        {data.title}
      </p>

      {/* Timestamp Metadata Footer */}
      {formattedTs && (
        <div className="mt-2 flex items-center justify-between gap-2 border-t border-line pt-1.5 font-mono text-[10px] text-ink-muted">
          <span className="inline-flex items-center gap-1">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={1.8}
              aria-hidden="true"
              className="h-3 w-3 shrink-0"
            >
              <circle cx="12" cy="12" r="9" />
              <path strokeLinecap="round" d="M12 7v5l3 2" />
            </svg>
            <span>{formattedTs.date}</span>
          </span>
          {formattedTs.time && <span>{formattedTs.time}</span>}
        </div>
      )}

      <Handle
        type="source"
        position={Position.Right}
        className="!h-2 !w-2 !border-surface !bg-accent"
      />
    </div>
  );
}
