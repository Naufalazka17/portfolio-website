import Link from 'next/link'
import { FaArrowDown } from 'react-icons/fa6'
import { initials, shortText, splitName } from '@/lib/text'
import type { PortfolioData } from '@/types'

const stagger = (index: number) => ({ '--i': index }) as React.CSSProperties

export default function Hero({ data }: { data: PortfolioData }) {
  const { profile, stats, avatar, cv } = data
  const { first, last } = splitName(profile.name)

  const resolveAvatar = () => {
    if (avatar?.url) return avatar.url
    if (!profile.avatar) return ''
    const trimmed = profile.avatar.trim()
    if (trimmed.startsWith('/') || /^https?:\/\//i.test(trimmed) || trimmed.startsWith('data:image/')) {
      return trimmed
    }
    return ''
  }

  const avatarSrc = resolveAvatar()
  const tagline = shortText(profile.bio, 220)

  return (
    <section className="container-page pt-8 pb-14 sm:pt-14 sm:pb-20 lg:pt-18 lg:pb-24">
      <div className="grid items-center gap-10 md:gap-12 lg:grid-cols-12 lg:items-end lg:gap-10">
        <div className="min-w-0 lg:col-span-7 xl:col-span-8">
          <p className="eyebrow rise text-xs sm:text-sm" style={stagger(0)}>
            {[profile.title, profile.location].filter(Boolean).join('  ·  ')}
          </p>

          <h1
            className="rise mt-4 sm:mt-5 font-display text-[clamp(2.5rem,9.5vw,7.5rem)] leading-[0.94] tracking-tight text-balance break-words text-ink"
            style={stagger(1)}
          >
            {first}
            {last && (
              <>
                <br />
                <em className="font-normal text-accent">{last}</em>
              </>
            )}
          </h1>

          {tagline && (
            <p className="rise mt-5 sm:mt-7 max-w-xl text-base leading-relaxed text-muted sm:text-lg lg:text-xl" style={stagger(2)}>
              {tagline}
            </p>
          )}

          <div className="rise mt-7 sm:mt-9 flex flex-col gap-3 sm:flex-row sm:items-center" style={stagger(3)}>
            <Link href="/contact" className="btn btn-primary w-full sm:w-auto">
              Get in touch
            </Link>
            {cv && (
              <a href={cv.url} download className="btn btn-secondary w-full sm:w-auto" rel="noopener">
                <FaArrowDown aria-hidden className="size-3.5" />
                Download CV
              </a>
            )}
          </div>
        </div>

        <div className="rise mx-auto w-full max-w-[14rem] sm:max-w-xs md:max-w-sm lg:col-span-5 lg:max-w-none xl:col-span-4" style={stagger(2)}>
          <div className="relative">
            <div aria-hidden className="absolute inset-0 translate-x-2.5 translate-y-2.5 sm:translate-x-3 sm:translate-y-3 border border-accent/80" />
            <div className="relative aspect-[4/5] overflow-hidden border border-line bg-surface shadow-sm">
              {avatarSrc ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={avatarSrc}
                  alt={`Portrait of ${profile.name}`}
                  width={800}
                  height={1000}
                  fetchPriority="high"
                  decoding="async"
                  className="size-full object-cover"
                />
              ) : (
                <div
                  aria-hidden
                  className="grid size-full place-items-center bg-[repeating-linear-gradient(135deg,transparent_0_11px,var(--line)_11px_12px)]"
                >
                  <span className="bg-surface px-4 font-display text-6xl sm:text-7xl text-ink/80">{initials(profile.name)}</span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {stats.length > 0 && (
        <dl className="rise mt-12 sm:mt-16 lg:mt-20 grid grid-cols-2 gap-x-6 gap-y-7 border-y border-line py-7 sm:py-8 sm:grid-cols-3 lg:grid-cols-4" style={stagger(4)}>
          {stats.map((stat) => (
            <div key={stat.id} className="min-w-0">
              <dd className="font-display text-3xl leading-none text-ink sm:text-4xl lg:text-5xl">{stat.value}</dd>
              <dt className="eyebrow mt-2.5 sm:mt-3 text-xs">{stat.label}</dt>
            </div>
          ))}
        </dl>
      )}
    </section>
  )
}
