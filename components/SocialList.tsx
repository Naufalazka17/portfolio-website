import { getSocialIcon } from '@/lib/icons'
import { safeUrl } from '@/lib/text'
import type { SocialLink } from '@/types'

/** Outbound profile links. `outlined` renders bordered pills, `plain` renders quiet inline links. */
export default function SocialList({
  links,
  variant = 'outlined',
}: {
  links: SocialLink[]
  variant?: 'outlined' | 'plain'
}) {
  const usable = links.map((link) => ({ link, href: safeUrl(link.url) })).filter((item) => item.href)
  if (usable.length === 0) return null

  return (
    <ul className="flex flex-wrap gap-2" aria-label="Social profiles">
      {usable.map(({ link, href }) => {
        const Icon = getSocialIcon(link.platform, link.icon)
        return (
          <li key={link.id}>
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer me"
              className={
                variant === 'outlined'
                  ? 'inline-flex min-h-11 items-center gap-2.5 border border-line px-4 text-sm text-ink transition-colors hover:border-accent hover:text-accent'
                  : 'inline-flex min-h-11 items-center gap-2 pr-3 text-sm text-muted transition-colors hover:text-ink'
              }
            >
              <Icon aria-hidden className="size-4" />
              {link.platform}
              <span className="sr-only">(opens in a new tab)</span>
            </a>
          </li>
        )
      })}
    </ul>
  )
}
