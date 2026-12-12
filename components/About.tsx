import { getServiceIcon } from '@/lib/icons'
import { splitParagraphs, telHref } from '@/lib/text'
import type { PortfolioData } from '@/types'

export default function About({ data }: { data: PortfolioData }) {
  const { profile, services } = data
  const [lead, ...rest] = splitParagraphs(profile.bio)

  const details = [
    { label: 'Location', value: profile.location, href: '' },
    { label: 'Email', value: profile.email, href: profile.email ? `mailto:${profile.email}` : '' },
    { label: 'Phone', value: profile.phone, href: telHref(profile.phone) },
  ].filter((detail) => detail.value)

  return (
    <div className="space-y-14 sm:space-y-16">
      {lead && (
        <div className="max-w-3xl">
          <p className="font-display text-2xl leading-snug text-ink sm:text-3xl">{lead}</p>
          {rest.map((paragraph, index) => (
            <p key={index} className="mt-5 text-base leading-relaxed text-muted sm:text-lg">
              {paragraph}
            </p>
          ))}
        </div>
      )}

      {details.length > 0 && (
        <dl className="grid gap-6 border-y border-line py-6 sm:grid-cols-3">
          {details.map((detail) => (
            <div key={detail.label} className="min-w-0">
              <dt className="eyebrow">{detail.label}</dt>
              <dd className="mt-1.5 text-ink [overflow-wrap:anywhere]">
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

      {services.length > 0 && (
        <div>
          <h3 className="eyebrow mb-6">What I do</h3>
          <ul className="grid gap-x-10 gap-y-8 md:grid-cols-2">
            {services.map((service) => {
              const Icon = getServiceIcon(service.icon)
              return (
                <li key={service.id} className="flex gap-4">
                  <span className="grid size-11 shrink-0 place-items-center border border-line text-accent">
                    <Icon aria-hidden className="size-[1.1rem]" />
                  </span>
                  <div className="min-w-0">
                    <h4 className="font-display text-xl leading-tight text-ink">{service.title}</h4>
                    {service.description && <p className="mt-1.5 leading-relaxed text-muted">{service.description}</p>}
                  </div>
                </li>
              )
            })}
          </ul>
        </div>
      )}
    </div>
  )
}
