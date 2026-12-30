import { Link } from 'react-router'
import { SECTIONS, goalsIn, stepsOf, type Entry } from '../lib/entries'
import { dayOfWeek } from '../lib/onboarding'
import { weekRange } from '../lib/weeks'
import CopyWeek from './CopyWeek'
import MarkButtons from './MarkButtons'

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
            <Link className="outline" to={`/entry/${entry.id}?edit`}>Edit</Link>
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
