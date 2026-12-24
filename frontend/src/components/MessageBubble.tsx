"use client";

import { Fragment, type ReactNode } from "react";
import type { ChatMessage } from "@/src/hooks/useChronoSession";
import type { Citation, RawSource } from "@/src/types/chronograph";

export interface MessageBubbleProps {
  message: ChatMessage;
  isStreaming?: boolean;
  selectedCitationId?: string | null;
  onSelectCitation?: (recordId: string | null) => void;
}

const SOURCE_META: Record<
  RawSource,
  { label: string; badgeClass: string; dotClass: string }
> = {
  slack: {
    label: "Slack",
    badgeClass:
      "border-sky-500/35 bg-sky-500/10 text-sky-700 dark:text-sky-300",
    dotClass: "bg-sky-500",
  },
  git: {
    label: "Git",
    badgeClass:
      "border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
    dotClass: "bg-emerald-500",
  },
  jira: {
    label: "Jira",
    badgeClass:
      "border-amber-500/35 bg-amber-500/10 text-amber-700 dark:text-amber-300",
    dotClass: "bg-amber-500",
  },
};

function formatUtcTimestamp(isoTimestamp: string): string {
  const date = new Date(isoTimestamp);
  if (Number.isNaN(date.getTime())) {
    return isoTimestamp;
  }
  return `${date.toISOString().slice(0, 16).replace("T", " ")} UTC`;
}

function TypingCursor() {
  return (
    <span
      aria-label="Streaming response"
      className="animate-typing-cursor ml-1 inline-block h-4 w-1.5 translate-y-0.5 rounded-[1px] bg-accent align-baseline"
    />
  );
}

function renderInlineFormatting(
  text: string,
  citations: Citation[],
  selectedCitationId: string | null | undefined,
  onSelectCitation?: (recordId: string | null) => void
): ReactNode[] {
  const tokenRegex = /(\*\*[^*]+\*\*|`[^`]+`|\[\d+\])/g;
  const parts = text.split(tokenRegex);

  return parts.map((part, index) => {
    if (!part) return null;

    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={index} className="font-semibold text-ink">
          {part.slice(2, -2)}
        </strong>
      );
    }

    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      return (
        <code
          key={index}
          className="rounded border border-line bg-surface-elevated px-1.5 py-0.5 font-mono text-[12px] text-accent"
        >
          {part.slice(1, -1)}
        </code>
      );
    }

    const citationMatch = /^\[(\d+)\]$/.exec(part);
    if (citationMatch) {
      const citationIdx = Number(citationMatch[1]) - 1;
      const citation = citations[citationIdx];
      if (!citation) {
        return (
          <span
            key={index}
            className="mx-0.5 inline-flex items-center rounded bg-surface-elevated px-1 font-mono text-[11px] text-ink-muted"
          >
            {part}
          </span>
        );
      }

      const isSelected = selectedCitationId === citation.record_id;
      return (
        <button
          key={index}
          type="button"
          onClick={() =>
            onSelectCitation?.(isSelected ? null : citation.record_id)
          }
          title={`${SOURCE_META[citation.source].label} · ${citation.author} (${formatUtcTimestamp(citation.timestamp)})`}
          className={`mx-0.5 inline-flex items-center rounded border px-1.5 py-0.5 font-mono text-[11px] font-semibold transition-colors ${
            isSelected
              ? "border-accent bg-accent text-accent-fg"
              : "border-accent/35 bg-accent-subtle text-accent hover:bg-accent hover:text-accent-fg"
          }`}
        >
          {part}
        </button>
      );
    }

    return <Fragment key={index}>{part}</Fragment>;
  });
}

type NarrativeBlock =
  | { type: "paragraph"; text: string }
  | { type: "list"; items: string[] };

function parseNarrativeBlocks(content: string): NarrativeBlock[] {
  const lines = content.split("\n");
  const blocks: NarrativeBlock[] = [];
  let currentBullets: string[] = [];

  const flushBullets = () => {
    if (currentBullets.length === 0) return;
    blocks.push({ type: "list", items: currentBullets });
    currentBullets = [];
  };

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) {
      flushBullets();
      continue;
    }

    if (trimmed.startsWith("- ")) {
      currentBullets.push(trimmed.slice(2));
      continue;
    }

    flushBullets();
    blocks.push({ type: "paragraph", text: trimmed });
  }

  flushBullets();
  return blocks;
}

function renderNarrativeBody(
  content: string,
  citations: Citation[],
  selectedCitationId: string | null | undefined,
  isStreaming: boolean,
  onSelectCitation?: (recordId: string | null) => void
): ReactNode {
  if (!content.trim() && isStreaming) {
    return (
      <p className="font-mono text-xs text-ink-muted">
        Reconstructing temporal narrative
        <TypingCursor />
      </p>
    );
  }

  const blocks = parseNarrativeBlocks(content);

  return (
    <div className="space-y-3">
      {blocks.map((block, blockIndex) => {
        const isLastBlock = blockIndex === blocks.length - 1;

        if (block.type === "list") {
          return (
            <ul key={`list-${blockIndex}`} className="space-y-2.5 pl-1">
              {block.items.map((item, itemIdx) => {
                const isLastItem =
                  isLastBlock && itemIdx === block.items.length - 1;
                return (
                  <li
                    key={itemIdx}
                    className="flex items-start gap-2.5 text-sm leading-6 text-ink-secondary"
                  >
                    <span
                      aria-hidden="true"
                      className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-accent"
                    />
                    <span className="min-w-0 flex-1">
                      {renderInlineFormatting(
                        item,
                        citations,
                        selectedCitationId,
                        onSelectCitation
                      )}
                      {isStreaming && isLastItem && <TypingCursor />}
                    </span>
                  </li>
                );
              })}
            </ul>
          );
        }

        return (
          <p
            key={`p-${blockIndex}`}
            className="text-sm leading-6 text-ink"
          >
            {renderInlineFormatting(
              block.text,
              citations,
              selectedCitationId,
              onSelectCitation
            )}
            {isStreaming && isLastBlock && <TypingCursor />}
          </p>
        );
      })}
    </div>
  );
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
        {renderNarrativeBody(
          message.content,
          citations,
          selectedCitationId,
          isStreaming,
          onSelectCitation
        )}
      </div>

      {citations.length > 0 && (
        <div className="mt-4 space-y-2.5 border-t border-line pt-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
              Verified Evidence Sources
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              {(Object.keys(sourceCounts) as RawSource[]).map((source) => {
                const meta = SOURCE_META[source];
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
              const meta = SOURCE_META[citation.source];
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
