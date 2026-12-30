import { Link } from 'react-router'
import { SECTIONS, goalsIn, stepsOf, type Entry } from '../lib/entries'
import { weekRange } from '../lib/weeks'
import MarkButtons from './MarkButtons'

type Props = {
  entry: Entry | undefined // the last week you posted
  onMark: (goalId: string, completed: boolean | null) => void
}

// Last week's goals, until this week is planned
export default function TopCard({ entry, onMark }: Props) {
  if (!entry) {
    return (
      <section className="card top-card top-card-head">
        <h2>Plan your week</h2>
        <Link className="add-button" to="/week/new">Start planning</Link>
      </section>
    )
  }

  return (
    <section className="card top-card">
      <div className="top-card-head">
        <div>
          <p className="section-label">
            Up for review · {weekRange(entry.week_start)}
          </p>
          <h2>{entry.title}</h2>
        </div>
        <Link className="add-button" to="/week/new">Review and plan</Link>
      </div>

      <div className="top-sections">
        {SECTIONS.map((section) => {
          const inSection = goalsIn(entry, section.id)
          return (
            <div key={section.id}>
              <h3 className="section-label">{section.name}</h3>
              {inSection.length === 0 && <p className="muted top-empty">Nothing this week</p>}
              <ul>
                {inSection.map((goal) => {
                  const completed = goal.result?.completed ?? null
                  const steps = stepsOf(entry, goal.id)
                  return (
                    <li key={goal.id}>
                      <div className={completed === null ? 'top-goal' : 'top-goal marked'}>
                        <span>
                          {goal.text}
                          {steps.length > 0 && <small>{steps.map((s) => s.text).join(' · ')}</small>}
                        </span>
                        <MarkButtons
                          about={goal.text}
                          completed={completed}
                          onChange={(value) => onMark(goal.id, value)}
                        />
                      </div>
                    </li>
                  )
                })}
              </ul>
            </div>
          )
        })}
      </div>
    </section>
  )
}
