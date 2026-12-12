'use client'

import { useState } from 'react'

/** Project screenshot with a typographic placeholder when there is no image or it fails to load. */
export default function ProjectImage({ src, title }: { src: string; title: string }) {
  const [failedSrc, setFailedSrc] = useState('')
  const cleanSrc = (src || '').trim()
  const isUsable = Boolean(
    cleanSrc &&
    failedSrc !== cleanSrc &&
    (cleanSrc.startsWith('/') || /^https?:\/\//i.test(cleanSrc) || cleanSrc.startsWith('data:image/'))
  )

  if (!isUsable) {
    return (
      <div
        aria-hidden
        className="grid size-full place-items-center bg-[repeating-linear-gradient(135deg,transparent_0_11px,var(--line)_11px_12px)]"
      >
        <span className="bg-surface px-5 font-display text-5xl sm:text-6xl leading-tight text-ink/70">
          {title.trim().charAt(0).toUpperCase() || '•'}
        </span>
      </div>
    )
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={cleanSrc}
      alt={`Screenshot of ${title}`}
      loading="lazy"
      decoding="async"
      onError={() => setFailedSrc(cleanSrc)}
      className="size-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
    />
  )
}
