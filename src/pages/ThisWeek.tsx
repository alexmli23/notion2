import { Link } from 'react-router'
import type { Entry } from '../lib/entries'
import { dayOfWeek } from '../lib/onboarding'
import { useEntryDraft } from '../lib/useEntryDraft'
import { weekRange } from '../lib/weeks'
import CopyWeek from './CopyWeek'
import EntryEditor from './EntryEditor'

type Props = {
  entry: Entry
  reflection: string
  today: string
  onSaved: (entry: Entry) => void
}

// This week's goals on the home page, edited right where they are
export default function ThisWeek({ entry, reflection, today, onSaved }: Props) {
  const week = useEntryDraft(entry, reflection, onSaved)
  const goals = week.shown.goals.filter((g) => !g.parent_id)
  const done = goals.filter((g) => g.result?.completed).length
  const daysLeft = 6 - dayOfWeek(today)

  return (
    <section className="card top-card">
      <div className="top-card-head">
        <div className="top-title">
          <p className="section-label">This week · {weekRange(entry.week_start)}</p>
          <h2>
            <input
              className="quiet-input"
              aria-label="Week name"
              maxLength={80}
              value={week.draft.title}
              onChange={(e) => week.edit({ title: e.target.value })}
            />
          </h2>
        </div>
        <div className="top-card-done">
          <span className="muted">
            {done} of {goals.length} done ·{' '}
            {daysLeft === 0 ? 'last day' : `${daysLeft} ${daysLeft === 1 ? 'day' : 'days'} left`}
          </span>
          <CopyWeek entry={week.shown} textLabel="Copy" results={false} image={false} />
          <Link className="outline" to={`/entry/${entry.id}`}>Open</Link>
        </div>
      </div>
      {week.error && <p className="entry-error" role="alert">{week.error}</p>}
      <EntryEditor week={week} className="top-sections quiet" />
    </section>
  )
}
