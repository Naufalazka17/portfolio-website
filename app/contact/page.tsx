import type { Metadata } from 'next'
import ContactForm from '@/components/ContactForm'
import SocialList from '@/components/SocialList'
import { getPortfolio } from '@/lib/portfolio'
import { telHref } from '@/lib/text'

export const revalidate = 60

export const metadata: Metadata = {
  title: 'Contact',
  description: 'Get in touch about a project, a role, or just to say hello.',
  alternates: { canonical: '/contact' },
}

export default async function ContactPage() {
  const { profile, socialLinks } = await getPortfolio()

  const details = [
    { label: 'Email', value: profile.email, href: profile.email ? `mailto:${profile.email}` : '' },
    { label: 'Phone', value: profile.phone, href: telHref(profile.phone) },
    { label: 'Location', value: profile.location, href: '' },
  ].filter((detail) => detail.value)

  return (
    <div className="container-page py-12 sm:py-20">
      <header className="max-w-3xl">
        <p className="eyebrow rise">Contact</p>
        <h1
          className="rise mt-4 font-display text-[clamp(2.75rem,9vw,6rem)] leading-[0.95] tracking-tight text-ink"
          style={{ '--i': 1 } as React.CSSProperties}
        >
          Let’s <em className="font-normal text-accent">talk.</em>
        </h1>
        <p className="rise mt-6 max-w-xl text-lg leading-relaxed text-muted" style={{ '--i': 2 } as React.CSSProperties}>
          Have a project in mind, a role to discuss, or a question? Send a message and I’ll reply as soon as I can.
        </p>
      </header>

      <div className="mt-12 grid gap-12 border-t border-line pt-12 lg:grid-cols-12 lg:gap-16 sm:mt-16 sm:pt-16">
        <div className="min-w-0 lg:col-span-7">
          <ContactForm />
        </div>

        <aside className="min-w-0 space-y-10 lg:col-span-5">
          {details.length > 0 && (
            <dl className="space-y-6">
              {details.map((detail) => (
                <div key={detail.label}>
                  <dt className="eyebrow">{detail.label}</dt>
                  <dd className="mt-1.5 text-lg text-ink [overflow-wrap:anywhere]">
                    {detail.href ? (
                      <a href={detail.href} className="link">
                        {detail.value}
                      </a>
                    ) : (
                      detail.value
                    )}
                  </dd>
                </div>
              ))}
            </dl>
          )}

          {socialLinks.length > 0 && (
            <div>
              <h2 className="eyebrow mb-4">Elsewhere</h2>
              <SocialList links={socialLinks} />
            </div>
          )}
        </aside>
      </div>
    </div>
  )
}
