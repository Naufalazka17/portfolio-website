import { formatMonthYear, isPresent } from '@/lib/normalize'
import type { Experience as ExperienceItem, PortfolioData } from '@/types'

function formatRange(experience: ExperienceItem): string {
  const start = formatMonthYear(experience.startDate)
  const end = isPresent(experience.endDate) ? 'Present' : formatMonthYear(experience.endDate)
  return [start, end].filter(Boolean).join(' – ')
}

export default function Experience({ data }: { data: PortfolioData }) {
  return (
    <ol>
      {data.experiences.map((experience) => (
        <li
          key={experience.id}
          className="grid gap-3 border-b border-line py-8 first:pt-0 last:border-b-0 last:pb-0 sm:grid-cols-[10rem_1fr] sm:gap-8"
        >
          <p className="eyebrow pt-1.5 sm:text-right">{formatRange(experience)}</p>

          <div className="min-w-0">
            <h3 className="font-display text-2xl leading-tight text-ink sm:text-3xl">{experience.position}</h3>
            <p className="mt-1 text-accent">{experience.company}</p>

            {experience.description && (
              <p className="mt-4 max-w-2xl leading-relaxed text-muted">{experience.description}</p>
            )}

            {experience.achievements.length > 0 && (
              <ul className="mt-4 max-w-2xl space-y-2.5">
                {experience.achievements.map((achievement, index) => (
                  <li
                    key={index}
                    className="relative pl-6 leading-relaxed text-ink before:absolute before:top-[0.8em] before:left-0 before:h-px before:w-3.5 before:bg-accent"
                  >
                    {achievement}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </li>
      ))}
    </ol>
  )
}
