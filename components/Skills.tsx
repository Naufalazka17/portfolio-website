import type { PortfolioData, Skill } from '@/types'

const SEGMENTS = 5

/** Groups by category in the order categories first appear, so the admin's ordering is respected. */
function groupByCategory(skills: Skill[]): [string, Skill[]][] {
  const groups = new Map<string, Skill[]>()
  for (const skill of skills) {
    const list = groups.get(skill.category) ?? []
    list.push(skill)
    groups.set(skill.category, list)
  }
  return [...groups.entries()]
}

function LevelMeter({ level }: { level: number }) {
  const filled = Math.max(0, Math.min(SEGMENTS, Math.ceil(level / (100 / SEGMENTS))))
  return (
    <span className="flex shrink-0 items-center gap-1" role="img" aria-label={`Proficiency ${filled} out of ${SEGMENTS}`}>
      {Array.from({ length: SEGMENTS }, (_, index) => (
        <span key={index} aria-hidden className={`h-1.5 w-4 sm:w-5 ${index < filled ? 'bg-ink' : 'bg-line'}`} />
      ))}
    </span>
  )
}

export default function Skills({ data }: { data: PortfolioData }) {
  const groups = groupByCategory(data.skills)

  return (
    <div className="grid gap-x-12 gap-y-12 sm:grid-cols-2">
      {groups.map(([category, skills]) => (
        <div key={category} className="min-w-0">
          <h3 className="eyebrow border-b border-ink pb-3">{category}</h3>
          <ul>
            {skills.map((skill) => (
              <li key={skill.id} className="flex items-center justify-between gap-4 border-b border-line py-3">
                <span className="min-w-0 break-words text-ink">{skill.name}</span>
                <LevelMeter level={skill.level} />
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  )
}
