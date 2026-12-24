'use client';

/**
 * Shown when not even the frame around a page loads, mostly because the
 * connection dropped halfway. The app's styles may be missing too, so this
 * page brings its own.
 */
export default function SiteError({ error }: { error: Error }) {
  return (
    <html lang="en">
      <body style={{ margin: 0, minHeight: '100vh', display: 'grid', placeItems: 'center', background: '#0a0a0f', color: '#e6e8ee', font: '16px/1.5 system-ui, sans-serif' }}>
        <main role="alert" style={{ maxWidth: 420, padding: 24 }}>
          <h1 style={{ margin: 0, fontSize: 20 }}>KyberStation didn&apos;t load completely</h1>
          <p style={{ margin: '12px 0' }}>Your connection may have dropped. Reload the page to try again. Your saved designs are still in this browser.</p>
          <p style={{ color: '#a3a9b8', fontSize: 13, margin: '0 0 16px', overflowWrap: 'anywhere' }}>{error.message}</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            style={{ minHeight: 44, padding: '0 18px', border: '1px solid #4a9eff', borderRadius: 8, background: 'transparent', color: '#8cc2ff', font: 'inherit', cursor: 'pointer' }}
          >
            Reload the page
          </button>
        </main>
      </body>
    </html>
  );
}
