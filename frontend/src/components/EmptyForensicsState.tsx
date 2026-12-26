"use client";

import type { DatasetMode } from "@/src/components/Navbar";

export interface StarterQuestion {
  id: string;
  category: string;
  windowLabel: string;
  question: string;
}

export const STARTER_QUESTIONS: StarterQuestion[] = [
  {
    id: "starter-aws-gcp",
    category: "Migration Driver",
    windowLabel: "Jan – Oct 2023",
    question: "Why did we switch from AWS to GCP in 2023?",
  },
  {
    id: "starter-k8s-drivers",
    category: "Ownership & Commits",
    windowLabel: "Feb – Jul 2023",
    question: "Who drove the Kubernetes migration?",
  },
  {
    id: "starter-q3-concerns",
    category: "Risk & Blockers",
    windowLabel: "Mar – Sep 2023",
    question: "What engineering concerns delayed Q3?",
  },
  {
    id: "starter-opinion-shift",
    category: "Temporal Sentiment",
    windowLabel: "Mar – Oct 2023",
    question: "How did opinions on GCP shift over time?",
  },
];

export interface EmptyForensicsStateProps {
  datasetMode: DatasetMode;
  disabled?: boolean;
  onSelectQuestion: (question: string) => void;
}

export function EmptyForensicsState({
  datasetMode,
  disabled = false,
  onSelectQuestion,
}: EmptyForensicsStateProps) {
  return (
    <div className="flex h-full flex-col items-center justify-center px-2 py-6">
      <div className="w-full max-w-xl space-y-6">
        {/* Intro Header */}
        <div className="space-y-2.5 text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-line bg-surface-elevated px-3 py-1 font-mono text-[11px] font-medium text-accent">
            <span className="h-1.5 w-1.5 rounded-full bg-forensic-verified" />
            <span>
              {datasetMode === "mock"
                ? "Forensics Sandbox · 2023 Corpus Loaded"
                : "Live Neo4j Graph · Ready for Query"}
            </span>
          </div>

          <h3 className="text-xl font-semibold tracking-tight text-ink sm:text-2xl">
            Trace Decisions Across Time
          </h3>
          <p className="mx-auto max-w-md text-xs leading-relaxed text-ink-muted sm:text-sm">
            Ask a temporal forensics question to reconstruct engineering
            debates, security gates, and commits across Slack, Git, and Jira.
          </p>
        </div>

        {/* 4 Clickable Starter Questions */}
        <div className="space-y-2">
          <p className="px-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
            Suggested Forensic Prompts
          </p>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {STARTER_QUESTIONS.map((item) => (
              <button
                key={item.id}
                type="button"
                disabled={disabled}
                onClick={() => onSelectQuestion(item.question)}
                className="group flex flex-col justify-between rounded-xl border border-line bg-canvas/70 p-3.5 text-left transition-colors hover:border-accent/50 hover:bg-accent-subtle disabled:cursor-not-allowed disabled:opacity-50"
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-accent">
                    {item.category}
                  </span>
                  <span className="font-mono text-[10px] text-ink-muted">
                    {item.windowLabel}
                  </span>
                </div>

                <div className="mt-2 flex items-end justify-between gap-2">
                  <span className="text-xs font-medium leading-5 text-ink sm:text-[13px]">
                    {item.question}
                  </span>
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={2}
                    aria-hidden="true"
                    className="h-3.5 w-3.5 shrink-0 text-ink-muted transition-transform group-hover:translate-x-0.5 group-hover:text-accent"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M5 12h14m-6-6 6 6-6 6"
                    />
                  </svg>
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Source Provenance Strip */}
        <div className="flex flex-wrap items-center justify-center gap-2 pt-1 font-mono text-[10px] text-ink-muted">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-purple-500/30 bg-purple-500/10 px-2.5 py-0.5 text-purple-700 dark:text-purple-300">
            <span className="h-1.5 w-1.5 rounded-full bg-purple-500" />
            Slack Threads
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-emerald-700 dark:text-emerald-300">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            Git Commits &amp; ADRs
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-500/30 bg-blue-500/10 px-2.5 py-0.5 text-blue-700 dark:text-blue-300">
            <span className="h-1.5 w-1.5 rounded-full bg-blue-500" />
            Jira Tickets
          </span>
        </div>
      </div>
    </div>
  );
}
