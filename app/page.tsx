import About from '@/components/About'
import ContactCta from '@/components/ContactCta'
import Experience from '@/components/Experience'
import Hero from '@/components/Hero'
import Projects from '@/components/Projects'
import Section from '@/components/Section'
import Skills from '@/components/Skills'
import { SITE_URL } from '@/lib/config'
import { getPortfolio } from '@/lib/portfolio'
import { getAvailableSections, type SectionId } from '@/lib/sections'
import { safeUrl } from '@/lib/text'
import type { PortfolioData } from '@/types'

// Must be a literal for Next to read it. Keep in sync with REVALIDATE_SECONDS in lib/portfolio.ts.
export const revalidate = 60

const SECTIONS: Record<SectionId, { title: string; render: (data: PortfolioData) => React.ReactNode }> = {
  about: { title: 'About', render: (data) => <About data={data} /> },
  skills: { title: 'Skills', render: (data) => <Skills data={data} /> },
  experience: { title: 'Experience', render: (data) => <Experience data={data} /> },
  projects: { title: 'Selected work', render: (data) => <Projects data={data} /> },
}

export default async function Home() {
  const data = await getPortfolio()
  const sections = getAvailableSections(data)
  const { profile, socialLinks } = data

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Person',
    name: profile.name,
    jobTitle: profile.title || undefined,
    description: profile.bio || undefined,
    url: SITE_URL,
    email: profile.email ? `mailto:${profile.email}` : undefined,
    address: profile.location ? { '@type': 'PostalAddress', addressLocality: profile.location } : undefined,
    sameAs: socialLinks.map((link) => safeUrl(link.url)).filter(Boolean),
  }

  return (
    <>
      <script
        type="application/ld+json"
        // `<` is escaped so stored text can never close the script tag.
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
      />

      <Hero data={data} />

      {sections.map((id, index) => (
        <Section key={id} id={id} index={String(index + 1).padStart(2, '0')} title={SECTIONS[id].title}>
          {SECTIONS[id].render(data)}
        </Section>
      ))}

      <ContactCta data={data} />
    </>
  )
}
