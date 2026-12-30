import { Link } from 'react-router'
import type { Entry } from '../lib/entries'
import { dayOfWeek, toSaturday } from '../lib/onboarding'
import { useEntryDraft } from '../lib/useEntryDraft'
import { formatDate } from '../lib/weeks'
import CopyWeek from './CopyWeek'
import EntryEditor from './EntryEditor'
import GrowText from './GrowText'

type Props = {
  entry: Entry
  reflection: string
  today: string
  onSaved: (entry: Entry) => void
}

// This week's goals on the home page, edited right where they are
export default function ThisWeek({ entry, reflection, today, onSaved }: Props) {
  const week = useEntryDraft(entry, reflection, onSaved)
  const daysLeft = 6 - dayOfWeek(today)

  return (
    <section>
      <div className="week-head">
        <div>
          <h2 className="week-title quiet">
            <GrowText
              oneLine
              aria-label="Week name"
              maxLength={80}
              value={week.draft.title}
              onChange={(title) => week.edit({ title })}
            />
          </h2>
          <p className="muted">
            {formatDate(entry.week_start)} – {formatDate(toSaturday(entry.week_start))} ·{' '}
            {daysLeft === 0 ? 'last day' : `${daysLeft} ${daysLeft === 1 ? 'day' : 'days'} left`}
          </p>
        </div>
        <div className="week-links">
          <CopyWeek entry={week.shown} textLabel="Copy" results={false} image={false} />
          <Link className="see-all" to={`/entry/${entry.id}`}>Open</Link>
        </div>
      </div>
      {week.error && <p className="entry-error" role="alert">{week.error}</p>}
      <EntryEditor week={week} className="week-columns quiet" />
    </section>
  )
}
