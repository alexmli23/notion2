import { Link } from 'react-router'
import { SECTIONS, goalsIn, stepsOf, type Entry } from '../lib/entries'
import { dayOfWeek } from '../lib/onboarding'
import { weekRange } from '../lib/weeks'
import CopyWeek from './CopyWeek'

type Props = {
  entry: Entry | undefined // this week if it's posted, otherwise the last one
  posted: boolean
  today: string
  onMark: (goalId: string, completed: boolean | null) => void
}

export default function TopCard({ entry, posted, today, onMark }: Props) {
  if (!entry) {
    return (
      <section className="card top-card top-card-head">
        <h2>Plan your week</h2>
        <Link className="add-button" to="/week/new">Start planning</Link>
      </section>
    )
  }

  const goals = entry.goals.filter((g) => !g.parent_id)
  const done = goals.filter((g) => g.result?.completed).length
  const daysLeft = 6 - dayOfWeek(today)

  return (
    <section className="card top-card">
      <div className="top-card-head">
        <div>
          <p className="section-label">
            {posted ? 'This week' : 'Up for review'} · {weekRange(entry.week_start)}
          </p>
          <h2>{entry.title}</h2>
        </div>
        {posted ? (
          <div className="top-card-done">
            <span className="muted">
              {done} of {goals.length} done ·{' '}
              {daysLeft === 0 ? 'last day' : `${daysLeft} ${daysLeft === 1 ? 'day' : 'days'} left`}
            </span>
            <CopyWeek entry={entry} textLabel="Copy" results={false} image={false} />
          </div>
        ) : (
          <Link className="add-button" to="/week/new">Review and plan</Link>
        )}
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
                  const checked = goal.result?.completed === true
                  const steps = stepsOf(entry, goal.id)
                  return (
                    <li key={goal.id}>
                      <label className={checked ? 'top-goal checked' : 'top-goal'}>
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => onMark(goal.id, checked ? null : true)}
                        />
                        <span>
                          {goal.text}
                          {steps.length > 0 && <small>{steps.map((s) => s.text).join(' · ')}</small>}
                        </span>
                      </label>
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
