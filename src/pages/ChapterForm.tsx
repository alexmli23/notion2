import { useState, type ReactNode } from 'react'
import { toSaturday, toSunday } from '../lib/onboarding'

export type ChapterFields = { name: string; start_date: string; end_date: string }

type Props = {
  className?: string
  initial: ChapterFields
  title: string
  intro?: string
  saveLabel: string
  onSave: (chapter: ChapterFields) => Promise<string> // what went wrong, or '' once it's saved
  onCancel?: () => void
  children?: ReactNode // goes under the buttons
}

// A chapter's name and dates, for starting one or changing it
export default function ChapterForm({
  className = '', initial, title, intro, saveLabel, onSave, onCancel, children,
}: Props) {
  const [name, setName] = useState(initial.name)
  const [start, setStart] = useState(initial.start_date)
  const [end, setEnd] = useState(initial.end_date)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  async function save() {
    setError('')
    if (!name.trim()) return setError('Name your chapter.')
    if (!start || !end) return setError('Choose a start and end date.')
    if (end <= start) return setError('The end date must be after the start date.')
    setSaving(true)
    const failed = await onSave({
      name: name.trim(),
      start_date: toSunday(start),
      end_date: toSaturday(end),
    })
    setSaving(false)
    if (failed) setError(failed)
  }

  return (
    <form
      className={`card new-chapter ${className}`}
      noValidate
      onSubmit={(e) => {
        e.preventDefault()
        if (!saving) save()
      }}
    >
      <h1>{title}</h1>
      {intro && <p>{intro}</p>}
      <label>
        Chapter name
        <input
          spellCheck={false}
          placeholder="e.g. Spring semester"
          maxLength={80}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </label>
      <div className="dates">
        <label>
          Starts
          <input type="date" value={start} onChange={(e) => setStart(e.target.value)} />
        </label>
        <label>
          Ends
          <input type="date" min={start} value={end} onChange={(e) => setEnd(e.target.value)} />
        </label>
      </div>
      <p className="card-note">
        Chapters run in full weeks, so dates move to the Sunday before and the Saturday after.
      </p>
      {error && <p className="entry-error" role="alert">{error}</p>}
      <div className="entry-buttons">
        <button type="submit" className="accept" disabled={saving}>
          {saving ? 'Saving…' : saveLabel}
        </button>
        {onCancel && (
          <button type="button" className="outline" disabled={saving} onClick={onCancel}>
            Cancel
          </button>
        )}
      </div>
      {children}
    </form>
  )
}
