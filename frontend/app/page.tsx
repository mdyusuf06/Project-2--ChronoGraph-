import Link from "next/link";

export default function Home() {
  return (
    <main className="relative flex flex-1 flex-col items-center justify-center overflow-hidden bg-canvas px-6 py-24 text-ink">
      <div
        aria-hidden="true"
        className="bg-forensic-grid pointer-events-none absolute inset-0"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,_var(--accent-subtle),_transparent_55%)]"
      />

      <section className="relative z-10 mx-auto flex w-full max-w-2xl flex-col items-center text-center">
        <span className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3.5 py-1 font-mono text-xs font-medium tracking-wide text-accent shadow-xs">
          <span className="h-1.5 w-1.5 rounded-full bg-forensic-verified" />
          Temporal GraphRAG · Enterprise Forensics
        </span>

        <h1 className="mt-6 text-5xl font-semibold tracking-tight text-ink sm:text-6xl">
          ChronoGraph
        </h1>

        <p className="mt-4 max-w-xl text-base leading-relaxed text-ink-muted sm:text-lg">
          Reconstruct causal timelines, entity relationships, and verifiable
          evidence across enterprise forensic investigations.
        </p>

        <div className="mt-8 flex items-center justify-center gap-4">
          <Link
            href="/chat"
            className="inline-flex items-center justify-center rounded-lg bg-accent px-6 py-3 text-sm font-semibold text-accent-fg shadow-sm transition-colors hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            Start Chat
          </Link>
        </div>
      </section>
    </main>
  );
}
