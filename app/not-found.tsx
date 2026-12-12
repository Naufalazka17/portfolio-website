import Link from 'next/link'

export default function NotFound() {
  return (
    <div className="container-page flex min-h-[60vh] flex-col items-start justify-center py-16">
      <p className="eyebrow">Error 404</p>
      <h1 className="mt-4 font-display text-[clamp(3rem,10vw,7rem)] leading-[0.95] tracking-tight text-ink">
        Nothing <em className="font-normal text-accent">here.</em>
      </h1>
      <p className="mt-6 max-w-md text-lg text-muted">The page you’re looking for doesn’t exist or has moved.</p>
      <Link href="/" className="btn btn-primary mt-8">
        Back to home
      </Link>
    </div>
  )
}
