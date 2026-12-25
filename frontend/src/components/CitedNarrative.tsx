"use client";

import { Fragment, type ReactNode } from "react";
import type { Citation, RawSource } from "@/src/types/chronograph";

export interface CitedNarrativeProps {
  content: string;
  citations: Citation[];
  isStreaming?: boolean;
  selectedCitationId?: string | null;
  onSelectCitation?: (recordId: string | null) => void;
}

export const CITATION_SOURCE_STYLES: Record<
  RawSource,
  {
    label: string;
    pillClass: string;
    activePillClass: string;
    badgeClass: string;
    dotClass: string;
  }
> = {
  slack: {
    label: "Slack",
    pillClass:
      "border-purple-500/40 bg-purple-500/12 text-purple-700 hover:bg-purple-500/22 dark:border-purple-400/40 dark:bg-purple-500/15 dark:text-purple-300 dark:hover:bg-purple-500/25",
    activePillClass:
      "border-purple-600 bg-purple-600 text-white shadow-xs dark:border-purple-400 dark:bg-purple-500 dark:text-slate-950",
    badgeClass:
      "border-purple-500/35 bg-purple-500/10 text-purple-700 dark:text-purple-300",
    dotClass: "bg-purple-500",
  },
  git: {
    label: "Git",
    pillClass:
      "border-emerald-500/40 bg-emerald-500/12 text-emerald-700 hover:bg-emerald-500/22 dark:border-emerald-400/40 dark:bg-emerald-500/15 dark:text-emerald-300 dark:hover:bg-emerald-500/25",
    activePillClass:
      "border-emerald-600 bg-emerald-600 text-white shadow-xs dark:border-emerald-400 dark:bg-emerald-500 dark:text-slate-950",
    badgeClass:
      "border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
    dotClass: "bg-emerald-500",
  },
  jira: {
    label: "Jira",
    pillClass:
      "border-blue-500/40 bg-blue-500/12 text-blue-700 hover:bg-blue-500/22 dark:border-blue-400/40 dark:bg-blue-500/15 dark:text-blue-300 dark:hover:bg-blue-500/25",
    activePillClass:
      "border-blue-600 bg-blue-600 text-white shadow-xs dark:border-blue-400 dark:bg-blue-500 dark:text-slate-950",
    badgeClass:
      "border-blue-500/35 bg-blue-500/10 text-blue-700 dark:text-blue-300",
    dotClass: "bg-blue-500",
  },
};

type NarrativeBlock =
  | { type: "paragraph"; text: string }
  | { type: "list"; items: string[] };

function formatCitationDate(isoTimestamp: string): string {
  const date = new Date(isoTimestamp);
  if (Number.isNaN(date.getTime())) {
    return isoTimestamp;
  }
  return `${date.toISOString().slice(0, 10)} · ${date.toISOString().slice(11, 16)} UTC`;
}

function TypingCursor() {
  return (
    <span
      aria-label="Streaming response"
      className="animate-typing-cursor ml-1 inline-block h-4 w-1.5 translate-y-0.5 rounded-[1px] bg-accent align-baseline"
    />
  );
}

interface CitationPillProps {
  marker: string;
  citation: Citation;
  isSelected: boolean;
  onSelect?: (recordId: string | null) => void;
}

function CitationPill({
  marker,
  citation,
  isSelected,
  onSelect,
}: CitationPillProps) {
  const meta = CITATION_SOURCE_STYLES[citation.source];
  const formattedDate = formatCitationDate(citation.timestamp);

  return (
    <span className="group/cite relative mx-0.5 inline-flex align-baseline">
      <button
        type="button"
        onClick={() => onSelect?.(isSelected ? null : citation.record_id)}
        aria-label={`Citation ${marker}: ${meta.label} by ${citation.author} on ${formattedDate}`}
        title={`${meta.label} · ${citation.author} · ${formattedDate}`}
        className={`inline-flex items-center gap-1 rounded-full border px-1.5 py-0.5 font-mono text-[11px] font-semibold leading-none transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent ${
          isSelected ? meta.activePillClass : meta.pillClass
        }`}
      >
        <span
          aria-hidden="true"
          className={`h-1.5 w-1.5 rounded-full ${
            isSelected ? "bg-current" : meta.dotClass
          }`}
        />
        <span>{marker}</span>
      </button>

      {/* Hover & keyboard-focus tooltip */}
      <span
        role="tooltip"
        className="pointer-events-none invisible absolute bottom-full left-1/2 z-40 mb-2 w-max max-w-[240px] -translate-x-1/2 rounded-lg border border-line-strong bg-surface-elevated px-2.5 py-1.5 text-left opacity-0 shadow-lg transition-opacity duration-150 group-hover/cite:visible group-hover/cite:opacity-100 group-focus-within/cite:visible group-focus-within/cite:opacity-100"
      >
        <span className="flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-ink">
          <span className={`h-1.5 w-1.5 rounded-full ${meta.dotClass}`} />
          <span>{meta.label}</span>
          <span className="text-ink-muted">·</span>
          <span className="truncate font-sans normal-case tracking-normal">
            {citation.author}
          </span>
        </span>
        <span className="mt-0.5 block font-mono text-[10px] text-ink-muted">
          {formattedDate}
        </span>
      </span>
    </span>
  );
}

function renderInlineTokens(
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
            className="mx-0.5 inline-flex items-center rounded-full border border-line bg-surface-elevated px-1.5 py-0.5 font-mono text-[11px] leading-none text-ink-muted"
          >
            {part}
          </span>
        );
      }

      return (
        <CitationPill
          key={`${citation.record_id}-${index}`}
          marker={part}
          citation={citation}
          isSelected={selectedCitationId === citation.record_id}
          onSelect={onSelectCitation}
        />
      );
    }

    return <Fragment key={index}>{part}</Fragment>;
  });
}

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

export function CitedNarrative({
  content,
  citations,
  isStreaming = false,
  selectedCitationId,
  onSelectCitation,
}: CitedNarrativeProps) {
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
                      {renderInlineTokens(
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
          <p key={`p-${blockIndex}`} className="text-sm leading-6 text-ink">
            {renderInlineTokens(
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
