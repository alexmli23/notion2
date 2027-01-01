import { Link } from 'react-router'
import type { Entry } from '../lib/entries'
import { toSaturday } from '../lib/onboarding'
import { useEntryDraft } from '../lib/useEntryDraft'
import { formatDate } from '../lib/weeks'
import CopyWeek from './CopyWeek'
import EntryEditor from './EntryEditor'
import GrowText from './GrowText'
import { OpenIcon } from './icons'

type Props = {
  entry: Entry
  reflection: string
  next: Entry | undefined // next week, if it's been planned early
  canPlanNext: boolean
  onSaved: (entry: Entry) => void
}

// This week's goals on the home page, edited right where they are
export default function ThisWeek({ entry, reflection, next, canPlanNext, onSaved }: Props) {
  const week = useEntryDraft(entry, reflection, onSaved)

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
          <div className="week-dates">
            <p className="muted">
              {formatDate(entry.week_start)} – {formatDate(toSaturday(entry.week_start))}
            </p>
            <CopyWeek entry={week.shown} textLabel="Copy this week" results={false} image={false} icon />
            <Link
              className="icon-button"
              title="Open this week"
              aria-label="Open this week"
              to={`/entry/${entry.id}`}
            >
              <OpenIcon />
            </Link>
            {/* Quiet on purpose: it's there for people who look, not a nudge to plan early */}
            {next ? (
              <Link className="next-week" to={`/entry/${next.id}`}>Next week is planned</Link>
            ) : canPlanNext && (
              <Link className="next-week" to="/week/new?next=1">Plan next week</Link>
            )}
          </div>
        </div>
      </div>
      {week.error && <p className="entry-error" role="alert">{week.error}</p>}
      <EntryEditor week={week} className="week-columns quiet" compact />
    </section>
  )
}
