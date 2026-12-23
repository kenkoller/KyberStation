'use client';

/** Shown when the editor can't render, in place of a blank page. */
export default function EditorError({ error, reset }: { error: Error; reset: () => void }) {
  return (
    <main className="min-h-screen flex items-center justify-center p-6 bg-bg-deep text-text-primary">
      <div role="alert" className="max-w-md space-y-3">
        <h1 className="text-ui-lg font-semibold">The editor ran into a problem</h1>
        <p className="text-ui-sm text-text-secondary">
          Your saved designs are still in this browser. Try again first; if that doesn&apos;t help,
          reload the page.
        </p>
        <p className="text-ui-xs text-text-muted font-mono break-words">{error.message}</p>
        <div className="flex gap-2">
          <button
            onClick={reset}
            className="px-3 py-1.5 rounded text-ui-sm border border-accent-border text-accent hover:bg-accent/10"
          >
            Try again
          </button>
          <button
            onClick={() => window.location.reload()}
            className="px-3 py-1.5 rounded text-ui-sm border border-border-subtle text-text-secondary hover:text-text-primary"
          >
            Reload the page
          </button>
        </div>
      </div>
    </main>
  );
}
