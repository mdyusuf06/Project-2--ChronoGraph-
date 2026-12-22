"use client";

import { useState } from "react";
import { Navbar } from "@/src/components/Navbar";
import { useChronoSession } from "@/src/hooks/useChronoSession";

type VisualizerTab = "graph" | "timeline";

export default function Home() {
  const {
    session_id,
    sessionStatus,
    datasetMode,
    toggleDatasetMode,
    messages,
    subgraph,
    citations,
    cypherQuery,
    confidence,
    isLoading,
    isStreaming,
  } = useChronoSession();

  const [activeTab, setActiveTab] = useState<VisualizerTab>("graph");

  const handleExportPdf = () => {
    window.print();
  };

  const confidencePct = Math.round((confidence ?? 0.95) * 100);
  const latestUserMessage = [...messages]
    .reverse()
    .find((msg) => msg.role === "user");
  const latestAssistantMessage = [...messages]
    .reverse()
    .find((msg) => msg.role === "assistant");

  return (
    <div className="flex min-h-screen flex-col bg-canvas text-ink lg:h-screen lg:overflow-hidden">
      <Navbar
        sessionStatus={sessionStatus}
        sessionId={session_id}
        datasetMode={datasetMode}
        onToggleDatasetMode={toggleDatasetMode}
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
                {citations.length} Citations
              </span>
            </div>
          </div>

          <div className="flex-1 space-y-4 overflow-y-auto p-5">
            {latestUserMessage && (
              <div className="rounded-xl border border-line bg-surface-elevated p-4">
                <p className="font-mono text-[11px] uppercase tracking-wider text-ink-muted">
                  Forensic Query
                </p>
                <p className="mt-1.5 text-sm font-medium text-ink">
                  {latestUserMessage.content}
                </p>
              </div>
            )}

            {latestAssistantMessage && (
              <article className="space-y-2.5 rounded-xl border border-line bg-canvas/60 p-4 text-sm leading-relaxed text-ink-secondary">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[11px] uppercase tracking-wider text-accent">
                    {isStreaming
                      ? "Streaming Synthesis..."
                      : isLoading
                        ? "Querying Graph..."
                        : "ChronoGraph Synthesis"}
                  </span>
                  <span className="font-mono text-[11px] text-ink-muted">
                    2023-01 → 2023-10
                  </span>
                </div>
                <div className="whitespace-pre-line text-sm leading-6 text-ink">
                  {latestAssistantMessage.content}
                </div>
              </article>
            )}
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
                ({subgraph.nodes.length} Nodes · {subgraph.edges.length} Edges)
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
                  ? `Ready to render ${subgraph.nodes.length} forensic entities and ${subgraph.edges.length} temporal relationships across Slack, Git, and Jira.`
                  : `Ready to scrub ${citations.length} verified artifacts chronologically from Jan 2023 to Oct 2023.`}
              </p>
            </div>

            {cypherQuery && (
              <div className="rounded-xl border border-line bg-surface p-3.5">
                <p className="font-mono text-[10px] uppercase tracking-wider text-ink-muted">
                  Executed Neo4j Cypher
                </p>
                <pre className="mt-1.5 overflow-x-auto font-mono text-xs leading-5 text-accent">
                  {cypherQuery}
                </pre>
              </div>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}
