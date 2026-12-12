import Link from 'next/link'
import type { SectionId } from '@/lib/sections'
import type { Profile } from '@/types'

const LABELS: Record<SectionId, string> = {
  about: 'About',
  skills: 'Skills',
  experience: 'Experience',
  projects: 'Projects',
}

export default function Footer({ profile, sections }: { profile: Profile; sections: SectionId[] }) {
  return (
    <footer className="border-t border-line">
      <div className="container-page flex flex-col gap-6 py-8 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted">
          © {new Date().getFullYear()} {profile.name}
        </p>

        <nav aria-label="Footer">
          <ul className="flex flex-wrap gap-x-5 text-sm">
            {sections.map((id) => (
              <li key={id}>
                <Link href={`/#${id}`} className="inline-flex min-h-11 items-center text-muted hover:text-ink">
                  {LABELS[id]}
                </Link>
              </li>
            ))}
            <li>
              <Link href="/contact" className="inline-flex min-h-11 items-center text-muted hover:text-ink">
                Contact
              </Link>
            </li>
            <li>
              <Link href="/login" className="inline-flex min-h-11 items-center text-muted/70 hover:text-ink">
                Admin
              </Link>
            </li>
          </ul>
        </nav>
      </div>
    </footer>
  )
}
