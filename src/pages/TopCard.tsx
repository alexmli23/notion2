import { Link } from 'react-router'
import { SECTIONS, goalsIn, stepsOf, type Entry } from '../lib/entries'
import { useFoldedSteps } from '../lib/foldedSteps'
import { toSaturday } from '../lib/onboarding'
import { formatDate } from '../lib/weeks'
import { markClass } from '../lib/results'
import InfoTip from './InfoTip'
import MarkButtons from './MarkButtons'
import StepsToggle from './StepsToggle'

type Props = {
  entry: Entry | undefined // the last week you posted
  sunday: string // this week
  onMark: (goalId: string, completed: boolean | null) => void
}

// Last week's goals, until this week is planned
export default function TopCard({ entry, sunday, onMark }: Props) {
  const { isFolded, fold } = useFoldedSteps()
  if (!entry) {
    return (
      <section>
        <div className="week-head">
          <div>
            <h2 className="week-title">Plan your first week</h2>
            <div className="week-dates">
              <p className="muted">{formatDate(sunday)} – {formatDate(toSaturday(sunday))}</p>
            </div>
          </div>
          <Link className="add-button" to="/week/new">Start planning</Link>
        </div>
        <div className="week-columns">
          {SECTIONS.map((section) => (
            <div key={section.id} className="empty-goals">
              <div className="goal-group-title">
                <h3 className="section-label">
                  {section.name} <InfoTip about={section.name} text={section.tip} />
                </h3>
              </div>
              <p>{section.example}</p>
              <p />
            </div>
          ))}
        </div>
      </section>
    )
  }

  return (
    <section>
      <div className="week-head">
        <div>
          <h2 className="week-title">{entry.title}</h2>
          <div className="week-dates">
            <p className="muted">
              {formatDate(entry.week_start)} – {formatDate(toSaturday(entry.week_start))} · Up for review
            </p>
          </div>
        </div>
        <Link className="add-button" to="/week/new">Review and plan</Link>
      </div>

      <div className="week-columns">
        {SECTIONS.map((section) => {
          const inSection = goalsIn(entry, section.id)
          return (
            <div key={section.id}>
              <div className="goal-group-title">
                <h3 className="section-label">
                  {section.name} <InfoTip about={section.name} text={section.tip} />
                </h3>
              </div>
              <div className="goal-scroll">
                {inSection.length === 0 && <p className="muted">Nothing this week</p>}
                <ul>
                  {inSection.map((goal) => {
                    const completed = goal.result?.completed ?? null
                    const steps = stepsOf(entry, goal.id)
                    const showSteps = steps.length > 0 && !isFolded(goal.id)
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
                            {showSteps && <small>{steps.map((s) => s.text).join(' · ')}</small>}
                          </span>
                          {steps.length > 0 && (
                            <StepsToggle
                              about={goal.text}
                              done={steps.filter((s) => s.result?.completed).length}
                              total={steps.length}
                              open={showSteps}
                              onToggle={() => fold(goal.id, showSteps)}
                            />
                          )}
                        </div>
                      </li>
                    )
                  })}
                </ul>
              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
}
