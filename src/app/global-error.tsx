"use client";

import "./globals.css";

export default function GlobalError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="en">
      <body className="flex min-h-dvh items-center justify-center p-6 font-sans">
        <div className="glass w-full max-w-md p-8 text-center">
          <h1 className="text-lg font-semibold">Preorder Manager hit an unexpected error</h1>
          <p className="mt-2 text-sm text-slate-500">Please reload the page. If it keeps happening, try again in a minute.</p>
          <button type="button" onClick={() => retry()} className="btn btn-primary mt-6">
            Reload
          </button>
        </div>
      </body>
    </html>
  );
}
