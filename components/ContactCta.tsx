import Link from 'next/link'
import Reveal from '@/components/Reveal'
import SocialList from '@/components/SocialList'
import type { PortfolioData } from '@/types'

/** Closing call to action at the bottom of the home page. */
export default function ContactCta({ data }: { data: PortfolioData }) {
  const { profile, socialLinks } = data

  return (
    <section id="contact" aria-labelledby="contact-title" className="scroll-mt-14 border-t border-line py-20 sm:py-28">
      <Reveal className="container-page">
        <p className="eyebrow">Contact</p>
        <h2
          id="contact-title"
          className="mt-4 max-w-4xl font-display text-[clamp(2.25rem,7vw,5rem)] leading-[1] tracking-tight text-balance text-ink"
        >
          Have something in mind? <em className="font-normal text-accent">Let’s talk.</em>
        </h2>

        {profile.email && (
          <p className="mt-8 text-[clamp(1.125rem,3.2vw,1.875rem)] [overflow-wrap:anywhere]">
            <a href={`mailto:${profile.email}`} className="link">
              {profile.email}
            </a>
          </p>
        )}

        <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
          <Link href="/contact" className="btn btn-primary w-full sm:w-auto">
            Send a message
          </Link>
        </div>

        {socialLinks.length > 0 && (
          <div className="mt-12">
            <SocialList links={socialLinks} />
          </div>
        )}
      </Reveal>
    </section>
  )
}
