'use client'

import Link from 'next/link'

// In this version of Next.js the recovery callback is `retry` (it was `reset` in older releases).
export default function ErrorPage({ retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return (
    <div className="container-page flex min-h-[60vh] flex-col items-start justify-center py-16">
      <p className="eyebrow">Something went wrong</p>
      <h1 className="mt-4 font-display text-[clamp(2.5rem,8vw,5.5rem)] leading-[0.95] tracking-tight text-ink">
        This page <em className="font-normal text-accent">didn’t load.</em>
      </h1>
      <p className="mt-6 max-w-md text-lg text-muted">
        The server may be waking up or briefly unavailable. Give it a moment and try again.
      </p>
      <div className="mt-8 flex flex-col gap-3 sm:flex-row">
        <button type="button" onClick={() => retry()} className="btn btn-primary">
          Try again
        </button>
        <Link href="/" className="btn btn-secondary">
          Back to home
        </Link>
      </div>
    </div>
  )
}
