"use client";

import {
  CITATION_SOURCE_STYLES,
  CitedNarrative,
} from "@/src/components/CitedNarrative";
import type { ChatMessage } from "@/src/hooks/useChronoSession";
import type { RawSource } from "@/src/types/chronograph";

export interface MessageBubbleProps {
  message: ChatMessage;
  isStreaming?: boolean;
  selectedCitationId?: string | null;
  onSelectCitation?: (recordId: string | null) => void;
}

function formatUtcTimestamp(isoTimestamp: string): string {
  const date = new Date(isoTimestamp);
  if (Number.isNaN(date.getTime())) {
    return isoTimestamp;
  }
  return `${date.toISOString().slice(0, 16).replace("T", " ")} UTC`;
}

export function MessageBubble({
  message,
  isStreaming = false,
  selectedCitationId,
  onSelectCitation,
}: MessageBubbleProps) {
  if (message.role === "user") {
    return (
      <div className="flex justify-end">
        <div className="max-w-[90%] rounded-2xl rounded-tr-sm border border-accent/30 bg-accent-subtle px-4 py-3 text-ink shadow-xs">
          <div className="flex items-center justify-between gap-4">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-accent">
              Forensic Query
            </span>
            <time
              dateTime={message.timestamp}
              className="font-mono text-[10px] text-ink-muted"
            >
              {formatUtcTimestamp(message.timestamp)}
            </time>
          </div>
          <p className="mt-1.5 whitespace-pre-wrap text-sm font-medium leading-6 text-ink">
            {message.content}
          </p>
        </div>
      </div>
    );
  }

  const citations = message.citations ?? [];
  const sourceCounts = citations.reduce<Partial<Record<RawSource, number>>>(
    (acc, citation) => {
      acc[citation.source] = (acc[citation.source] ?? 0) + 1;
      return acc;
    },
    {}
  );
  const confidencePct =
    typeof message.confidence === "number"
      ? Math.round(message.confidence * 100)
      : null;

  return (
    <article className="rounded-2xl rounded-tl-sm border border-line bg-canvas/70 p-4 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-2.5">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-accent">
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                isStreaming
                  ? "animate-pulse bg-accent"
                  : "bg-forensic-verified"
              }`}
            />
            {isStreaming ? "Streaming Forensics Report" : "ChronoGraph Report"}
          </span>
          {confidencePct !== null && (
            <span className="rounded-md border border-forensic-verified/30 bg-forensic-verified/10 px-1.5 py-0.5 font-mono text-[10px] font-medium text-forensic-verified">
              {confidencePct}% Confidence
            </span>
          )}
        </div>

        <time
          dateTime={message.timestamp}
          className="font-mono text-[10px] text-ink-muted"
        >
          {formatUtcTimestamp(message.timestamp)}
        </time>
      </div>

      <div className="mt-3">
        <CitedNarrative
          content={message.content}
          citations={citations}
          isStreaming={isStreaming}
          selectedCitationId={selectedCitationId}
          onSelectCitation={onSelectCitation}
        />
      </div>

      {citations.length > 0 && (
        <div className="mt-4 space-y-2.5 border-t border-line pt-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
              Verified Evidence Sources
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              {(Object.keys(sourceCounts) as RawSource[]).map((source) => {
                const meta = CITATION_SOURCE_STYLES[source];
                return (
                  <span
                    key={source}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 font-mono text-[10px] font-medium ${meta.badgeClass}`}
                  >
                    <span className={`h-1.5 w-1.5 rounded-full ${meta.dotClass}`} />
                    {meta.label} · {sourceCounts[source]}
                  </span>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
            {citations.map((citation, idx) => {
              const meta = CITATION_SOURCE_STYLES[citation.source];
              const isSelected = selectedCitationId === citation.record_id;
              return (
                <button
                  key={citation.record_id}
                  type="button"
                  onClick={() =>
                    onSelectCitation?.(isSelected ? null : citation.record_id)
                  }
                  className={`flex items-start gap-2 rounded-lg border px-2.5 py-2 text-left transition-colors ${
                    isSelected
                      ? "border-accent bg-accent-subtle"
                      : "border-line bg-surface hover:border-line-strong hover:bg-surface-elevated"
                  }`}
                >
                  <span className="mt-0.5 shrink-0 rounded bg-surface-elevated px-1.5 py-0.5 font-mono text-[10px] font-semibold text-accent">
                    [{idx + 1}]
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="truncate text-xs font-medium text-ink">
                        {citation.author}
                      </span>
                      <span
                        className={`shrink-0 rounded border px-1.5 py-0.2 font-mono text-[9px] uppercase ${meta.badgeClass}`}
                      >
                        {meta.label}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate font-mono text-[10px] text-ink-muted">
                      {citation.timestamp.slice(0, 10)} · {citation.excerpt}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </article>
  );
}
