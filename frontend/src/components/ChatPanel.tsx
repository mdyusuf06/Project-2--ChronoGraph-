"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import { EmptyForensicsState } from "@/src/components/EmptyForensicsState";
import { MessageBubble } from "@/src/components/MessageBubble";
import type { DatasetMode } from "@/src/components/Navbar";
import type { ChatMessage } from "@/src/hooks/useChronoSession";
import type { AskRequest, Citation } from "@/src/types/chronograph";

export interface ChatPanelProps {
  sessionId: string;
  messages: ChatMessage[];
  citations: Citation[];
  confidence: number | null;
  datasetMode: DatasetMode;
  selectedCitationId: string | null;
  isLoading: boolean;
  isStreaming: boolean;
  error: string | null;
  onSubmitQuestion: (
    question: string,
    overrides?: Omit<AskRequest, "question">
  ) => void | Promise<void>;
  onSelectCitation: (recordId: string | null) => void;
  onCancelRequest?: () => void;
  onResetSession?: () => void;
}

function buildDynamicFollowUps(
  message: ChatMessage,
  selectedCitationId: string | null
): string[] {
  const msgCitations = message.citations ?? [];
  const selectedCitation = selectedCitationId
    ? msgCitations.find((c) => c.record_id === selectedCitationId)
    : undefined;
  const gitOrAnyCitation =
    selectedCitation ??
    msgCitations.find((c) => c.source === "git") ??
    msgCitations[0];

  const authorChip = gitOrAnyCitation
    ? `Show commits by ${gitOrAnyCitation.author}`
    : "Show commits by this author";

  const chips: string[] = [authorChip, "Compare Q1 vs Q4 stances"];

  const lower = message.content.toLowerCase();
  if (lower.includes("sec-389") || lower.includes("vpc-sc")) {
    chips.push("How were SEC-389 blockers resolved?");
  } else if (lower.includes("adr-042") || lower.includes("cutover")) {
    chips.push("What engineering concerns delayed Q3?");
  } else {
    chips.push("How did opinions on GCP shift over time?");
  }

  return chips;
}

export function ChatPanel({
  sessionId,
  messages,
  citations,
  confidence,
  datasetMode,
  selectedCitationId,
  isLoading,
  isStreaming,
  error,
  onSubmitQuestion,
  onSelectCitation,
  onCancelRequest,
  onResetSession,
}: ChatPanelProps) {
  const [draft, setDraft] = useState("");
  const scrollBottomRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const lastMessageContent =
    messages.length > 0 ? messages[messages.length - 1].content : "";

  useEffect(() => {
    scrollBottomRef.current?.scrollIntoView({
      behavior: isStreaming ? "auto" : "smooth",
      block: "end",
    });
  }, [messages.length, lastMessageContent, isLoading, isStreaming]);

  const resizeTextarea = useCallback(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 128)}px`;
  }, []);

  const submitWithSession = useCallback(
    async (question: string) => {
      await onSubmitQuestion(question, { session_id: sessionId });
    },
    [onSubmitQuestion, sessionId]
  );

  const submitDraft = useCallback(async () => {
    const trimmed = draft.trim();
    if (!trimmed || isLoading || isStreaming) return;
    setDraft("");
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
    }
    await submitWithSession(trimmed);
  }, [draft, isLoading, isStreaming, submitWithSession]);

  const handleFormSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void submitDraft();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (
      event.key === "Enter" &&
      !event.shiftKey &&
      !event.nativeEvent.isComposing
    ) {
      event.preventDefault();
      void submitDraft();
    }
  };

  const confidencePct =
    typeof confidence === "number" ? Math.round(confidence * 100) : null;
  const isBusy = isLoading || isStreaming;

  return (
    <section
      aria-label="Narrative Chat"
      className="flex min-h-[420px] flex-col overflow-hidden bg-surface lg:min-h-0"
    >
      {/* Pane Header */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-line bg-surface-elevated/60 px-5 py-3">
        <div className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-accent" />
          <h2 className="text-xs font-semibold uppercase tracking-wider text-ink-secondary">
            Narrative Chat
          </h2>
        </div>

        <div className="flex items-center gap-2 font-mono text-[11px]">
          {confidencePct !== null && (
            <span className="rounded-md border border-line bg-surface px-2 py-0.5 text-forensic-verified">
              {confidencePct}% Confidence
            </span>
          )}
          <span className="rounded-md border border-line bg-surface px-2 py-0.5 text-ink-muted">
            {citations.length} Citations
          </span>
          {onResetSession && (
            <button
              type="button"
              onClick={onResetSession}
              disabled={messages.length === 0 && !isBusy}
              className="inline-flex items-center gap-1 rounded-md border border-line bg-surface px-2.5 py-0.5 font-sans text-[11px] font-medium text-ink-secondary transition-colors hover:border-accent/40 hover:bg-accent-subtle hover:text-ink disabled:cursor-not-allowed disabled:opacity-45"
              title="Reset session and start a new investigation"
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth={2}
                aria-hidden="true"
                className="h-3 w-3"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M12 5v14M5 12h14"
                />
              </svg>
              <span>New Investigation</span>
            </button>
          )}
        </div>
      </div>

      {/* Scrollable Message Thread */}
      <div className="flex-1 space-y-4 overflow-y-auto p-5">
        {messages.length === 0 ? (
          <EmptyForensicsState
            datasetMode={datasetMode}
            disabled={isBusy}
            onSelectQuestion={(question) => void submitWithSession(question)}
          />
        ) : (
          messages.map((message, index) => {
            const isMessageStreaming =
              isStreaming &&
              index === messages.length - 1 &&
              message.role === "assistant";
            const showFollowUps =
              message.role === "assistant" &&
              !isMessageStreaming &&
              message.content.trim().length > 0;
            const followUpChips = showFollowUps
              ? buildDynamicFollowUps(message, selectedCitationId)
              : [];

            return (
              <div key={message.id} className="space-y-2">
                <MessageBubble
                  message={message}
                  isStreaming={isMessageStreaming}
                  selectedCitationId={selectedCitationId}
                  onSelectCitation={onSelectCitation}
                />

                {followUpChips.length > 0 && (
                  <div
                    aria-label="Follow-up forensic questions"
                    className="flex flex-wrap items-center gap-1.5 pl-1"
                  >
                    <span className="mr-1 font-mono text-[10px] uppercase tracking-wider text-ink-muted">
                      Follow-ups:
                    </span>
                    {followUpChips.map((chip) => (
                      <button
                        key={chip}
                        type="button"
                        disabled={isBusy}
                        onClick={() => void submitWithSession(chip)}
                        className="inline-flex items-center gap-1 rounded-full border border-line bg-surface-elevated/80 px-2.5 py-1 text-[11px] font-medium text-ink-secondary transition-colors hover:border-accent/45 hover:bg-accent-subtle hover:text-accent disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <span>{chip}</span>
                        <span aria-hidden="true" className="text-[10px]">
                          →
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            );
          })
        )}

        {isLoading && (
          <div className="flex items-center gap-2.5 rounded-xl border border-line bg-surface-elevated/60 px-4 py-3 text-xs text-ink-muted">
            <span className="h-2 w-2 animate-ping rounded-full bg-accent" />
            <span className="font-mono">
              Executing temporal Cypher traversal and grounding evidence...
            </span>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="rounded-xl border border-forensic-alert/40 bg-forensic-alert/10 px-4 py-3 text-xs text-forensic-alert"
          >
            <strong className="font-semibold">Query error:</strong> {error}
          </div>
        )}

        <div ref={scrollBottomRef} aria-hidden="true" />
      </div>

      {/* Input Bar */}
      <form
        onSubmit={handleFormSubmit}
        className="shrink-0 border-t border-line bg-surface-elevated/40 px-5 py-3"
      >
        <div className="flex items-end gap-2.5 rounded-xl border border-line bg-surface p-2 focus-within:border-accent/60">
          <textarea
            ref={textareaRef}
            rows={1}
            value={draft}
            onChange={(event) => {
              setDraft(event.target.value);
              resizeTextarea();
            }}
            onKeyDown={handleKeyDown}
            placeholder="Ask a temporal forensic question..."
            aria-label="Forensic question input"
            disabled={isLoading}
            className="max-h-32 min-h-[36px] flex-1 resize-none bg-transparent px-2 py-1.5 text-sm text-ink placeholder:text-ink-muted focus:outline-none disabled:opacity-60"
          />

          <div className="flex items-center gap-2">
            <span className="hidden rounded bg-surface-elevated px-1.5 py-0.5 font-mono text-[10px] text-ink-muted sm:inline">
              {datasetMode === "mock" ? "MOCK" : "LIVE"}
            </span>

            {isBusy && onCancelRequest ? (
              <button
                type="button"
                onClick={onCancelRequest}
                className="inline-flex h-8 items-center justify-center rounded-lg border border-forensic-alert/40 bg-forensic-alert/10 px-3 text-xs font-semibold text-forensic-alert transition-colors hover:bg-forensic-alert/20"
              >
                Stop
              </button>
            ) : (
              <button
                type="submit"
                disabled={!draft.trim() || isBusy}
                className="inline-flex h-8 items-center justify-center rounded-lg bg-accent px-3.5 text-xs font-semibold text-accent-fg transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-45"
              >
                Send
              </button>
            )}
          </div>
        </div>

        <div className="mt-1.5 flex items-center justify-between px-1 font-mono text-[10px] text-ink-muted">
          <span>Enter to send · Shift+Enter for newline</span>
          {selectedCitationId && (
            <button
              type="button"
              onClick={() => onSelectCitation(null)}
              className="text-accent hover:underline"
            >
              Clear citation highlight
            </button>
          )}
        </div>
      </form>
    </section>
  );
}
