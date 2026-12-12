'use client'

import { useEffect, useRef, useState } from 'react'

/**
 * Fades its children in the first time they scroll into view.
 * Visibility is driven by CSS (.reveal / .is-visible in globals.css), which also handles
 * prefers-reduced-motion and the <noscript> fallback in layout.tsx.
 */
export default function Reveal({
  children,
  className = '',
  delay = 0,
  as: Tag = 'div',
}: {
  children: React.ReactNode
  className?: string
  /** Position in a staggered group (each step adds 70ms). */
  delay?: number
  as?: 'div' | 'li' | 'article'
}) {
  const ref = useRef<HTMLElement | null>(null)
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const node = ref.current
    if (!node) return

    if (typeof IntersectionObserver === 'undefined') {
      // Very old browsers: skip the animation rather than hide content.
      const frame = requestAnimationFrame(() => setVisible(true))
      return () => cancelAnimationFrame(frame)
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisible(true)
          observer.disconnect()
        }
      },
      { rootMargin: '0px 0px -8% 0px', threshold: 0.05 }
    )
    observer.observe(node)
    return () => observer.disconnect()
  }, [])

  return (
    <Tag
      ref={ref as React.Ref<never>}
      className={`reveal ${visible ? 'is-visible' : ''} ${className}`}
      style={{ '--i': delay } as React.CSSProperties}
    >
      {children}
    </Tag>
  )
}
