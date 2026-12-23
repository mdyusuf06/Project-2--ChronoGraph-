"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import { MessageBubble } from "@/src/components/MessageBubble";
import type { DatasetMode } from "@/src/components/Navbar";
import { PLANTED_FORENSICS_QUESTION } from "@/src/data/mockForensicsData";
import type { ChatMessage } from "@/src/hooks/useChronoSession";
import type { Citation } from "@/src/types/chronograph";

export interface ChatPanelProps {
  messages: ChatMessage[];
  citations: Citation[];
  confidence: number | null;
  datasetMode: DatasetMode;
  selectedCitationId: string | null;
  isLoading: boolean;
  isStreaming: boolean;
  error: string | null;
  onSubmitQuestion: (question: string) => void | Promise<void>;
  onSelectCitation: (recordId: string | null) => void;
  onCancelRequest?: () => void;
  onResetSession?: () => void;
}

const SUGGESTED_PROMPTS = [
  PLANTED_FORENSICS_QUESTION,
  "What security and IAM concerns did Marcus Vance raise in 2023?",
  "Which commits unblocked the AWS-to-GCP production cutover?",
];

export function ChatPanel({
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

  const submitDraft = useCallback(async () => {
    const trimmed = draft.trim();
    if (!trimmed || isLoading || isStreaming) return;
    setDraft("");
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
    }
    await onSubmitQuestion(trimmed);
  }, [draft, isLoading, isStreaming, onSubmitQuestion]);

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
      <div className="flex shrink-0 items-center justify-between border-b border-line bg-surface-elevated/60 px-5 py-3">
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
          {onResetSession && messages.length > 0 && (
            <button
              type="button"
              onClick={onResetSession}
              className="rounded-md border border-line bg-surface px-2 py-0.5 text-ink-muted transition-colors hover:border-line-strong hover:text-ink"
              title="Start a fresh investigation session"
            >
              Reset
            </button>
          )}
        </div>
      </div>

      {/* Scrollable Message Thread */}
      <div className="flex-1 space-y-4 overflow-y-auto p-5">
        {messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center space-y-5 py-8 text-center">
            <div className="space-y-1.5">
              <p className="font-mono text-xs uppercase tracking-wider text-accent">
                Temporal Forensic Investigation
              </p>
              <p className="max-w-md text-sm text-ink-muted">
                Ask a chronological question across Slack, Git, and Jira
                artifacts to reconstruct decisions, objections, and commits.
              </p>
            </div>
            <div className="flex w-full max-w-lg flex-col gap-2">
              {SUGGESTED_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => void onSubmitQuestion(prompt)}
                  className="rounded-xl border border-line bg-surface-elevated/70 px-4 py-2.5 text-left text-xs font-medium text-ink-secondary transition-colors hover:border-accent/40 hover:bg-accent-subtle hover:text-ink"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((message, index) => (
            <MessageBubble
              key={message.id}
              message={message}
              isStreaming={
                isStreaming &&
                index === messages.length - 1 &&
                message.role === "assistant"
              }
              selectedCitationId={selectedCitationId}
              onSelectCitation={onSelectCitation}
            />
          ))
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
