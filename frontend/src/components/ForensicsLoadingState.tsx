"use client";

import { useEffect, useState } from "react";
import type { DatasetMode } from "@/src/components/Navbar";

export interface ForensicsLoadingStateProps {
  isLoading: boolean;
  isStreaming: boolean;
  datasetMode?: DatasetMode;
  activeStageOverride?: number;
}

export interface PipelineStage {
  id: string;
  stepNumber: number;
  label: string;
  detail: string;
}

export const FORENSICS_PIPELINE_STAGES: PipelineStage[] = [
  {
    id: "cypher",
    stepNumber: 1,
    label: "1. Translating to Temporal Cypher",
    detail: "Extracting entities, intent, and ISO-8601 time bounds",
  },
  {
    id: "neo4j",
    stepNumber: 2,
    label: "2. Traversing Neo4j Subgraph",
    detail: "Matching Person, Technology, Decision, Ticket, and Commit hops",
  },
  {
    id: "sort",
    stepNumber: 3,
    label: "3. Sorting Chronologically",
    detail: "Ordering Slack, Git, and Jira provenance by UTC timestamp",
  },
  {
    id: "synthesize",
    stepNumber: 4,
    label: "4. Synthesizing Cited Report",
    detail: "Grounding narrative claims with inline [1]–[N] citations",
  },
];

export function ForensicsLoadingState({
  isLoading,
  isStreaming,
  datasetMode = "mock",
  activeStageOverride,
}: ForensicsLoadingStateProps) {
  const [timerStage, setTimerStage] = useState(0);

  useEffect(() => {
    if (!isLoading || isStreaming || activeStageOverride !== undefined) {
      return;
    }

    const interval = setInterval(() => {
      setTimerStage((prev) => (prev < 2 ? prev + 1 : prev));
    }, 320);

    return () => {
      clearInterval(interval);
    };
  }, [isLoading, isStreaming, activeStageOverride]);

  if (!isLoading && !isStreaming) {
    return null;
  }

  const activeStage =
    activeStageOverride !== undefined
      ? activeStageOverride
      : isStreaming
        ? 3
        : timerStage;

  const progressPct = Math.round(
    ((activeStage + 1) / FORENSICS_PIPELINE_STAGES.length) * 100
  );

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="ChronoGraph query execution progress"
      className="rounded-2xl border border-line bg-surface-elevated/75 p-4 shadow-xs"
    >
      {/* Header + Progress Bar */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="h-2 w-2 animate-ping rounded-full bg-accent" />
          <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-accent">
            Executing Temporal GraphRAG
          </span>
        </div>

        <div className="flex items-center gap-2 font-mono text-[10px] text-ink-muted">
          <span>
            Stage {activeStage + 1}/{FORENSICS_PIPELINE_STAGES.length}
          </span>
          <span className="rounded border border-line bg-surface px-1.5 py-0.5 text-ink-secondary">
            {datasetMode === "mock" ? "MOCK" : "LIVE"}
          </span>
        </div>
      </div>

      <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-surface-muted">
        <div
          className="h-full rounded-full bg-accent transition-all duration-300 ease-out"
          style={{ width: `${progressPct}%` }}
        />
      </div>

      {/* 4-Stage Pipeline */}
      <ol className="mt-3.5 space-y-2">
        {FORENSICS_PIPELINE_STAGES.map((stage, index) => {
          const isCompleted = index < activeStage;
          const isActive = index === activeStage;

          return (
            <li
              key={stage.id}
              className={`flex items-start gap-2.5 rounded-xl border px-3 py-2 transition-colors ${
                isActive
                  ? "border-accent/45 bg-accent-subtle"
                  : isCompleted
                    ? "border-forensic-verified/30 bg-surface/70"
                    : "border-transparent bg-surface/40 opacity-60"
              }`}
            >
              <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center">
                {isCompleted ? (
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={2.5}
                    aria-hidden="true"
                    className="h-3.5 w-3.5 text-forensic-verified"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M5 13l4 4L19 7"
                    />
                  </svg>
                ) : isActive ? (
                  <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-accent ring-4 ring-accent/20" />
                ) : (
                  <span className="h-2 w-2 rounded-full bg-ink-muted/50" />
                )}
              </span>

              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`text-xs font-medium ${
                      isActive
                        ? "text-ink"
                        : isCompleted
                          ? "text-ink-secondary"
                          : "text-ink-muted"
                    }`}
                  >
                    {stage.label}
                  </span>
                  {index < FORENSICS_PIPELINE_STAGES.length - 1 && (
                    <span
                      aria-hidden="true"
                      className="hidden font-mono text-[10px] text-ink-muted sm:inline"
                    >
                      →
                    </span>
                  )}
                </div>
                <p className="mt-0.5 font-mono text-[10px] text-ink-muted">
                  {stage.detail}
                </p>
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
