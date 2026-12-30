"use client";

import { useState } from "react";
import { ChatPanel } from "@/src/components/ChatPanel";
import { GraphCanvas } from "@/src/components/GraphCanvas";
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
    selectedCitationId,
    highlightedNodeId,
    cypherQuery,
    confidence,
    isLoading,
    isStreaming,
    error,
    submitQuestion,
    selectCitation,
    highlightNode,
    cancelActiveRequest,
    resetSession,
  } = useChronoSession({ seedMockConversation: false });

  const [activeTab, setActiveTab] = useState<VisualizerTab>("graph");

  const handleExportPdf = () => {
    window.print();
  };

  const highlightedNode = highlightedNodeId
    ? subgraph.nodes.find((node) => node.id === highlightedNodeId) ?? null
    : null;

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
        <ChatPanel
          sessionId={session_id}
          messages={messages}
          citations={citations}
          confidence={confidence}
          datasetMode={datasetMode}
          selectedCitationId={selectedCitationId}
          isLoading={isLoading}
          isStreaming={isStreaming}
          error={error}
          onSubmitQuestion={submitQuestion}
          onSelectCitation={selectCitation}
          onCancelRequest={cancelActiveRequest}
          onResetSession={() => resetSession()}
        />

        {/* Right Pane: Interactive Graph / Timeline */}
        <section
          aria-label="Interactive Graph and Timeline"
          className="bg-forensic-grid flex min-h-[460px] flex-col overflow-hidden bg-canvas lg:min-h-0"
        >
          <div className="flex shrink-0 items-center justify-between border-b border-line bg-surface/90 px-5 py-3 backdrop-blur-xs">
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

          <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
            {activeTab === "graph" ? (
              <GraphCanvas
                nodes={subgraph.nodes}
                edges={subgraph.edges}
                highlightedNodeId={highlightedNodeId}
                selectedCitationId={selectedCitationId}
                onSelectNode={highlightNode}
                onSelectCitation={selectCitation}
              />
            ) : (
              <div className="flex flex-1 flex-col items-center justify-center p-6 text-center">
                <div className="max-w-md rounded-xl border border-dashed border-line-strong bg-surface/80 p-6 backdrop-blur-xs">
                  <span className="rounded-full border border-line bg-surface-elevated px-3 py-1 font-mono text-[11px] text-accent">
                    Chronological Event Scrubber
                  </span>
                  <p className="mt-3 text-sm text-ink-muted">
                    Ready to scrub {citations.length} verified artifacts
                    chronologically from Jan 2023 to Oct 2023.
                  </p>
                </div>
              </div>
            )}

            {(highlightedNode || cypherQuery) && (
              <div className="shrink-0 space-y-2 border-t border-line bg-surface/95 px-4 py-3 backdrop-blur-xs">
                {highlightedNode && (
                  <div className="flex items-center justify-between gap-3 rounded-lg border border-accent/40 bg-accent-subtle px-3 py-1.5 text-xs">
                    <div className="min-w-0">
                      <span className="font-mono text-[10px] uppercase tracking-wider text-accent">
                        Synced Focus ({highlightedNode.label})
                      </span>
                      <p className="truncate font-medium text-ink">
                        {highlightedNode.name}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => highlightNode(null)}
                      className="shrink-0 font-mono text-[10px] text-accent hover:underline"
                    >
                      Clear
                    </button>
                  </div>
                )}

                {cypherQuery && (
                  <details className="rounded-lg border border-line bg-surface-elevated/60 px-3 py-2">
                    <summary className="cursor-pointer font-mono text-[10px] uppercase tracking-wider text-ink-muted">
                      Executed Neo4j Cypher
                    </summary>
                    <pre className="mt-1.5 overflow-x-auto font-mono text-[11px] leading-5 text-accent">
                      {cypherQuery}
                    </pre>
                  </details>
                )}
              </div>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}
