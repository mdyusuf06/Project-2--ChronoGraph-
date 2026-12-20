"use client";

import { useState } from "react";
import { Navbar, type DatasetMode } from "@/src/components/Navbar";
import {
  MOCK_ASK_RESPONSE,
  PLANTED_FORENSICS_QUESTION,
} from "@/src/data/mockForensicsData";

type VisualizerTab = "graph" | "timeline";

export default function Home() {
  const [datasetMode, setDatasetMode] = useState<DatasetMode>("mock");
  const [activeTab, setActiveTab] = useState<VisualizerTab>("graph");

  const handleToggleDatasetMode = () => {
    setDatasetMode((prev) => (prev === "mock" ? "live" : "mock"));
  };

  const handleExportPdf = () => {
    window.print();
  };

  const confidencePct = Math.round((MOCK_ASK_RESPONSE.confidence ?? 0.95) * 100);

  return (
    <div className="flex min-h-screen flex-col bg-canvas text-ink lg:h-screen lg:overflow-hidden">
      <Navbar
        sessionStatus={datasetMode === "mock" ? "ready" : "connected"}
        sessionId="forensics-aws-gcp-2023"
        datasetMode={datasetMode}
        onToggleDatasetMode={handleToggleDatasetMode}
        onExportPdf={handleExportPdf}
      />

      {/* Responsive 50/50 Split-Screen Container */}
      <main className="grid flex-1 grid-cols-1 divide-y divide-line overflow-hidden lg:grid-cols-2 lg:divide-x lg:divide-y-0">
        {/* Left Pane: Narrative Chat */}
        <section
          aria-label="Narrative Chat"
          className="flex min-h-[420px] flex-col overflow-hidden bg-surface lg:min-h-0"
        >
          <div className="flex items-center justify-between border-b border-line bg-surface-elevated/60 px-5 py-3">
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-accent" />
              <h2 className="text-xs font-semibold uppercase tracking-wider text-ink-secondary">
                Narrative Chat
              </h2>
            </div>
            <div className="flex items-center gap-2 font-mono text-[11px]">
              <span className="rounded-md border border-line bg-surface px-2 py-0.5 text-forensic-verified">
                {confidencePct}% Confidence
              </span>
              <span className="rounded-md border border-line bg-surface px-2 py-0.5 text-ink-muted">
                {MOCK_ASK_RESPONSE.citations.length} Citations
              </span>
            </div>
          </div>

          <div className="flex-1 space-y-4 overflow-y-auto p-5">
            <div className="rounded-xl border border-line bg-surface-elevated p-4">
              <p className="font-mono text-[11px] uppercase tracking-wider text-ink-muted">
                Forensic Query
              </p>
              <p className="mt-1.5 text-sm font-medium text-ink">
                {PLANTED_FORENSICS_QUESTION}
              </p>
            </div>

            <article className="space-y-2.5 rounded-xl border border-line bg-canvas/60 p-4 text-sm leading-relaxed text-ink-secondary">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[11px] uppercase tracking-wider text-accent">
                  ChronoGraph Synthesis
                </span>
                <span className="font-mono text-[11px] text-ink-muted">
                  2023-01 → 2023-10
                </span>
              </div>
              <div className="whitespace-pre-line text-sm leading-6 text-ink">
                {MOCK_ASK_RESPONSE.answer}
              </div>
            </article>
          </div>

          <div className="border-t border-line bg-surface-elevated/40 px-5 py-3">
            <div className="flex items-center justify-between rounded-lg border border-line bg-surface px-3.5 py-2 text-xs text-ink-muted">
              <span>Ask a temporal forensic question...</span>
              <span className="rounded bg-surface-elevated px-1.5 py-0.5 font-mono text-[10px] text-ink-muted">
                {datasetMode === "mock" ? "MOCK" : "LIVE"}
              </span>
            </div>
          </div>
        </section>

        {/* Right Pane: Interactive Graph / Timeline */}
        <section
          aria-label="Interactive Graph and Timeline"
          className="bg-forensic-grid flex min-h-[420px] flex-col overflow-hidden bg-canvas lg:min-h-0"
        >
          <div className="flex items-center justify-between border-b border-line bg-surface/90 px-5 py-3 backdrop-blur-xs">
            <div className="flex items-center gap-2">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-ink-secondary">
                Interactive Graph / Timeline
              </h2>
              <span className="font-mono text-[11px] text-ink-muted">
                ({MOCK_ASK_RESPONSE.nodes.length} Nodes ·{" "}
                {MOCK_ASK_RESPONSE.edges.length} Edges)
              </span>
            </div>

            <div className="inline-flex rounded-lg border border-line bg-surface-elevated p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setActiveTab("graph")}
                className={`rounded-md px-2.5 py-1 font-medium transition-colors ${
                  activeTab === "graph"
                    ? "bg-accent text-accent-fg"
                    : "text-ink-muted hover:text-ink"
                }`}
              >
                Graph
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("timeline")}
                className={`rounded-md px-2.5 py-1 font-medium transition-colors ${
                  activeTab === "timeline"
                    ? "bg-accent text-accent-fg"
                    : "text-ink-muted hover:text-ink"
                }`}
              >
                Timeline
              </button>
            </div>
          </div>

          <div className="flex flex-1 flex-col justify-between gap-4 overflow-y-auto p-5">
            <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-line-strong bg-surface/75 p-6 text-center backdrop-blur-xs">
              <span className="rounded-full border border-line bg-surface-elevated px-3 py-1 font-mono text-[11px] text-accent">
                {activeTab === "graph"
                  ? "Temporal Subgraph Canvas"
                  : "Chronological Event Scrubber"}
              </span>
              <p className="mt-3 max-w-md text-sm text-ink-muted">
                {activeTab === "graph"
                  ? `Ready to render ${MOCK_ASK_RESPONSE.nodes.length} forensic entities and ${MOCK_ASK_RESPONSE.edges.length} temporal relationships across Slack, Git, and Jira.`
                  : `Ready to scrub ${MOCK_ASK_RESPONSE.citations.length} verified artifacts chronologically from Jan 2023 to Oct 2023.`}
              </p>
            </div>

            {MOCK_ASK_RESPONSE.cypher_query && (
              <div className="rounded-xl border border-line bg-surface p-3.5">
                <p className="font-mono text-[10px] uppercase tracking-wider text-ink-muted">
                  Executed Neo4j Cypher
                </p>
                <pre className="mt-1.5 overflow-x-auto font-mono text-xs leading-5 text-accent">
                  {MOCK_ASK_RESPONSE.cypher_query}
                </pre>
              </div>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}
