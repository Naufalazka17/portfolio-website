import Reveal from '@/components/Reveal'

/**
 * Shared frame for the home page sections: a numbered, sticky title in the left column on
 * large screens, content on the right. On small screens the title simply stacks above.
 */
export default function Section({
  id,
  index,
  title,
  children,
}: {
  id: string
  index: string
  title: string
  children: React.ReactNode
}) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-14 border-t border-line py-16 sm:py-24">
      <div className="container-page grid gap-8 lg:grid-cols-12 lg:gap-12">
        <header className="lg:col-span-3">
          <div className="lg:sticky lg:top-24">
            <p className="eyebrow">{index}</p>
            <h2 id={`${id}-title`} className="mt-2 font-display text-4xl leading-none text-ink sm:text-5xl lg:text-4xl xl:text-5xl">
              {title}
            </h2>
          </div>
        </header>
        <Reveal className="min-w-0 lg:col-span-9">{children}</Reveal>
      </div>
    </section>
  )
}
