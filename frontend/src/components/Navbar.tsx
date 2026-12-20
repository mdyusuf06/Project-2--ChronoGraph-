"use client";

import { useCallback, useSyncExternalStore } from "react";

export type SessionStatus = "ready" | "analyzing" | "connected" | "error";
export type DatasetMode = "mock" | "live";

export interface NavbarProps {
  sessionStatus?: SessionStatus;
  sessionId?: string;
  datasetMode?: DatasetMode;
  onToggleDatasetMode?: () => void;
  onExportPdf?: () => void;
}

const SESSION_STATUS_CONFIG: Record<
  SessionStatus,
  { label: string; dotClass: string; badgeClass: string }
> = {
  ready: {
    label: "Session Active",
    dotClass: "bg-forensic-verified",
    badgeClass: "border-line bg-surface-elevated text-ink-secondary",
  },
  connected: {
    label: "Graph Connected",
    dotClass: "bg-forensic-verified",
    badgeClass: "border-line bg-surface-elevated text-ink-secondary",
  },
  analyzing: {
    label: "Tracing Timeline",
    dotClass: "bg-accent animate-pulse",
    badgeClass: "border-accent/40 bg-accent-subtle text-accent",
  },
  error: {
    label: "API Offline",
    dotClass: "bg-forensic-alert",
    badgeClass: "border-forensic-alert/40 bg-forensic-alert/10 text-forensic-alert",
  },
};

const THEME_EVENT = "chronograph-theme-change";

function subscribeToTheme(callback: () => void): () => void {
  const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
  window.addEventListener(THEME_EVENT, callback);
  mediaQuery.addEventListener("change", callback);
  return () => {
    window.removeEventListener(THEME_EVENT, callback);
    mediaQuery.removeEventListener("change", callback);
  };
}

function getIsDarkSnapshot(): boolean {
  const root = document.documentElement;
  if (root.classList.contains("dark")) return true;
  if (root.classList.contains("light")) return false;
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

function getServerThemeSnapshot(): boolean {
  return false;
}

export function Navbar({
  sessionStatus = "ready",
  sessionId = "forensics-aws-gcp-2023",
  datasetMode = "mock",
  onToggleDatasetMode,
  onExportPdf,
}: NavbarProps) {
  const isDark = useSyncExternalStore(
    subscribeToTheme,
    getIsDarkSnapshot,
    getServerThemeSnapshot
  );

  const handleToggleTheme = useCallback(() => {
    const root = document.documentElement;
    const nextIsDark = !getIsDarkSnapshot();
    root.classList.toggle("dark", nextIsDark);
    root.classList.toggle("light", !nextIsDark);
    try {
      window.localStorage.setItem("chronograph-theme", nextIsDark ? "dark" : "light");
    } catch {
      // Ignore storage errors in restricted contexts.
    }
    window.dispatchEvent(new Event(THEME_EVENT));
  }, []);

  const handleExportPdf = useCallback(() => {
    if (onExportPdf) {
      onExportPdf();
      return;
    }
    window.print();
  }, [onExportPdf]);

  const statusMeta = SESSION_STATUS_CONFIG[sessionStatus];
  const isMock = datasetMode === "mock";

  return (
    <header className="sticky top-0 z-30 flex h-14 w-full shrink-0 items-center justify-between border-b border-line bg-surface/90 px-4 backdrop-blur-md sm:px-6">
      <div className="flex items-center gap-3">
        {/* Logo badge */}
        <div className="flex items-center gap-2.5">
          <div
            aria-hidden="true"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-accent/30 bg-accent-subtle text-accent"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={1.8}
              className="h-4.5 w-4.5"
            >
              <circle cx="6" cy="12" r="2.25" />
              <circle cx="18" cy="7" r="2.25" />
              <circle cx="18" cy="17" r="2.25" />
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M8.1 11.1 15.8 7.9M8.1 12.9l7.7 3.2"
              />
            </svg>
          </div>
          <div className="flex flex-col leading-none">
            <span className="text-sm font-semibold tracking-tight text-ink">
              ChronoGraph
            </span>
            <span className="mt-0.5 font-mono text-[10px] uppercase tracking-wider text-ink-muted">
              Temporal GraphRAG
            </span>
          </div>
        </div>

        {/* Session status indicator */}
        <div
          className={`hidden items-center gap-2 rounded-full border px-2.5 py-1 text-xs font-medium sm:inline-flex ${statusMeta.badgeClass}`}
          title={`Active session: ${sessionId}`}
        >
          <span className={`h-1.5 w-1.5 rounded-full ${statusMeta.dotClass}`} />
          <span>{statusMeta.label}</span>
          <span className="hidden font-mono text-[10px] text-ink-muted md:inline">
            · {sessionId}
          </span>
        </div>
      </div>

      <div className="flex items-center gap-2 sm:gap-2.5">
        {/* Dataset mode badge */}
        <button
          type="button"
          onClick={onToggleDatasetMode}
          aria-label={`Dataset mode: ${isMock ? "Mock Mode" : "Live API"}. Click to toggle.`}
          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-xs font-medium transition-colors ${
            isMock
              ? "border-forensic-warning/40 bg-forensic-warning/10 text-forensic-warning hover:bg-forensic-warning/15"
              : "border-forensic-verified/40 bg-forensic-verified/10 text-forensic-verified hover:bg-forensic-verified/15"
          }`}
        >
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              isMock ? "bg-forensic-warning" : "bg-forensic-verified"
            }`}
          />
          <span>{isMock ? "Mock Mode" : "Live API"}</span>
        </button>

        {/* Dark mode toggle */}
        <button
          type="button"
          onClick={handleToggleTheme}
          aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
          title={isDark ? "Switch to light mode" : "Switch to dark mode"}
          suppressHydrationWarning
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-line bg-surface-elevated text-ink-secondary transition-colors hover:border-line-strong hover:text-ink"
        >
          {isDark ? (
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={1.8}
              className="h-4 w-4"
            >
              <circle cx="12" cy="12" r="4" />
              <path
                strokeLinecap="round"
                d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2M4.93 19.07l1.41-1.41m11.32-11.32 1.41-1.41"
              />
            </svg>
          ) : (
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={1.8}
              className="h-4 w-4"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M21 12.79A9 9 0 1 1 11.21 3a7 7 0 0 0 9.79 9.79Z"
              />
            </svg>
          )}
        </button>

        {/* Export PDF trigger */}
        <button
          type="button"
          onClick={handleExportPdf}
          className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-3 py-1.5 text-xs font-semibold text-accent-fg shadow-xs transition-colors hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            className="h-3.5 w-3.5"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M12 3v12m0 0-4-4m4 4 4-4M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"
            />
          </svg>
          <span>Export PDF</span>
        </button>
      </div>
    </header>
  );
}
