import { Link } from 'react-router'
import { SECTIONS, goalsIn, stepsOf, type Entry } from '../lib/entries'
import { toSaturday } from '../lib/onboarding'
import { formatDate } from '../lib/weeks'
import { markClass } from '../lib/results'
import MarkButtons from './MarkButtons'

type Props = {
  entry: Entry | undefined // the last week you posted
  onMark: (goalId: string, completed: boolean | null) => void
}

// Last week's goals, until this week is planned
export default function TopCard({ entry, onMark }: Props) {
  if (!entry) {
    return (
      <section className="week-head">
        <h2 className="week-title">Plan your week</h2>
        <Link className="add-button" to="/week/new">Start planning</Link>
      </section>
    )
  }

  return (
    <section>
      <div className="week-head">
        <div>
          <h2 className="week-title">{entry.title}</h2>
          <p className="muted">
            {formatDate(entry.week_start)} – {formatDate(toSaturday(entry.week_start))} · Up for review
          </p>
        </div>
        <Link className="add-button" to="/week/new">Review and plan</Link>
      </div>

      <div className="week-columns">
        {SECTIONS.map((section) => {
          const inSection = goalsIn(entry, section.id)
          return (
            <div key={section.id}>
              <h3 className="section-label">{section.name}</h3>
              {inSection.length === 0 && <p className="muted">Nothing this week</p>}
              <ul className="goal-scroll fade-scroll">
                {inSection.map((goal) => {
                  const completed = goal.result?.completed ?? null
                  const steps = stepsOf(entry, goal.id)
                  return (
                    <li key={goal.id}>
                      <div className={`top-goal ${markClass(completed)}`}>
                        <MarkButtons
                          about={goal.text}
                          completed={completed}
                          onChange={(value) => onMark(goal.id, value)}
                        />
                        <span>
                          {goal.text}
                          {steps.length > 0 && <small>{steps.map((s) => s.text).join(' · ')}</small>}
                        </span>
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
