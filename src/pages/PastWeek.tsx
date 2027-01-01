import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { supabase } from '../lib/supabase'
import { SECTIONS, goalsIn, listedRate, rateLevel, stepsOf, type Entry, type Goal } from '../lib/entries'
import { savesSettled } from '../lib/saves'
import { weekRange } from '../lib/weeks'
import { CheckIcon, CrossIcon } from './icons'
import './Entry.css'

type Props = {
  entry: Entry
  latestId: string | undefined
  today: string
  onClose: () => void
}

function Mark({ result }: { result: Goal['result'] }) {
  if (!result) return <span className="past-mark" role="img" aria-label="Not marked">–</span>
  return (
    <span
      className={`past-mark ${result.completed ? 'yes' : 'no'}`}
      role="img"
      aria-label={result.completed ? 'Completed' : 'Did not complete'}
    >
      {result.completed ? <CheckIcon /> : <CrossIcon />}
    </span>
  )
}

// One of your earlier weeks in a pop-up, to read. Editing happens on the week's own page.
export default function PastWeek({ entry, latestId, today, onClose }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  const [reflection, setReflection] = useState('')
  const [error, setError] = useState('')
  const rate = listedRate(entry, latestId, today)

  useEffect(() => {
    const dialog = ref.current
    if (dialog && !dialog.open) dialog.showModal()
  }, [])

  useEffect(() => {
    let stale = false
    async function load() {
      await savesSettled()
      const { data, error: failed } = await supabase
        .from('entry_reflections')
        .select('text')
        .eq('entry_id', entry.id)
        .maybeSingle()
      if (stale) return
      if (failed) {
        console.error(failed)
        setError("We couldn't load your reflection.")
      } else {
        setReflection(data?.text ?? '')
      }
    }
    load()
    return () => {
      stale = true
    }
  }, [entry.id])

  return (
    <dialog
      ref={ref}
      className="entry-dialog past-week"
      aria-labelledby="past-week-title"
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && ref.current?.close()}
    >
      <div className="past-bar">
        <Link className="see-all" to={`/entry/${entry.id}`}>Open full page</Link>
        <button
          type="button"
          className="friend-close"
          aria-label="Close"
          onClick={() => ref.current?.close()}
        >
          <CrossIcon />
        </button>
      </div>

      <div className="past-body">
        <h2 id="past-week-title">{entry.title}</h2>
        <p className="muted">
          {weekRange(entry.week_start)}
          {entry.chapter && ` · ${entry.chapter.name}`}
          {rate !== null && (
            <> · <span className={`log-rate ${rateLevel(rate)}`}>{rate}%</span></>
          )}
        </p>

        {SECTIONS.map((section) => {
          const goals = goalsIn(entry, section.id)
          if (goals.length === 0) return null
          return (
            <section key={section.id}>
              <h3>{section.name}</h3>
              <ul>
                {goals.map((goal) => {
                  const steps = stepsOf(entry, goal.id)
                  return (
                    <li key={goal.id}>
                      <div className="past-goal">
                        <Mark result={goal.result} />
                        <span>{goal.text}</span>
                      </div>
                      {steps.length > 0 && (
                        <ul className="past-steps">
                          {steps.map((step) => (
                            <li key={step.id} className="past-goal">
                              <Mark result={step.result} />
                              <span>{step.text}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                      {goal.note && <p className="past-note muted">{goal.note.text}</p>}
                    </li>
                  )
                })}
              </ul>
            </section>
          )
        })}

        {error && <p className="entry-error" role="alert">{error}</p>}
        {reflection && (
          <section>
            <h3>Reflection</h3>
            <p className="past-text">{reflection}</p>
          </section>
        )}
        {entry.prompt && entry.prompt_answer && (
          <section>
            <h3>{entry.prompt.question}</h3>
            <p className="past-text">{entry.prompt_answer}</p>
          </section>
        )}
      </div>
    </dialog>
  )
}
