import { useEffect, useState, type ReactNode } from 'react'
import { supabase } from '../lib/supabase'
import { toSaturday, toSunday, todayIn, useOnboarding } from '../lib/onboarding'
import { weeksBetween } from '../lib/weeks'

// How other people might split up a year. Each adds up to 52 weeks.
const EXAMPLES = [
  {
    name: 'School',
    chapters: [['Fall semester', 16], ['Winter break', 6], ['Spring semester', 16], ['Summer', 14]],
  },
  { name: 'Work', chapters: [['Q1', 13], ['Q2', 13], ['Q3', 13], ['Q4', 13]] },
  { name: 'Life', chapters: [['New city', 9], ['Marathon training', 18], ['Wedding planning', 25]] },
] as const

type Props = { heading: ReactNode; back: ReactNode; onNext: () => void }

// What chapters are, with a line to add your own
export default function ChapterStep({ heading, back, onNext }: Props) {
  const { profile } = useOnboarding()
  const [chapterId, setChapterId] = useState<string | null>(null)
  const [name, setName] = useState('')
  const [start, setStart] = useState(() => toSunday(todayIn(profile.time_zone)))
  const [end, setEnd] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  // Coming back to this step edits the chapter instead of adding a second one
  useEffect(() => {
    let stale = false
    async function load() {
      const { data } = await supabase
        .from('chapters')
        .select('id, name, start_date, end_date')
        .eq('user_id', profile.id)
        .limit(1)
        .maybeSingle()
      if (stale || !data) return
      setChapterId(data.id)
      setName(data.name)
      setStart(data.start_date)
      setEnd(data.end_date)
    }
    load()
    return () => {
      stale = true
    }
  }, [profile.id])

  // Chapters run in full weeks, so that's how they're counted and saved
  const backwards = Boolean(start && end && end <= start)
  const weeks = start && end && !backwards ? weeksBetween(toSunday(start), toSunday(end)) + 1 : 0

  async function save() {
    setError('')
    if (!name.trim()) return setError('Name your chapter.')
    if (!start || !end) return setError('Choose a start and end date.')
    if (backwards) return setError('The end date must be after the start date.')

    setSaving(true)
    const chapter = { name: name.trim(), start_date: toSunday(start), end_date: toSaturday(end) }
    const { data, error: failed } = await (chapterId
      ? supabase.from('chapters').update(chapter).eq('id', chapterId)
      : supabase.from('chapters').insert(chapter)
    )
      .select('id')
      .maybeSingle()
    setSaving(false)
    if (failed) return setError(failed.message)
    if (data) setChapterId(data.id)
    onNext()
  }

  return (
    <form
      className="walk-step"
      noValidate
      onChange={() => setError('')}
      onSubmit={(e) => {
        e.preventDefault()
        if (!saving) save()
      }}
    >
      <div className="walk-body">
        {heading}
        <div className="timelines">
          {EXAMPLES.map((example) => (
            <section key={example.name}>
              <h2>{example.name}</h2>
              <ul className="timeline">
                {example.chapters.map(([chapter, length]) => (
                  <li key={chapter} style={{ width: `${(length / 52) * 100}%` }}>
                    {chapter}
                    <small>{length} weeks</small>
                  </li>
                ))}
              </ul>
            </section>
          ))}

          <section className="timeline-yours">
            <h2>Yours</h2>
            <div>
              <div className="chapter-fields">
                <input
                  aria-label="Chapter name"
                  placeholder="Chapter name"
                  spellCheck={false}
                  maxLength={80}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
                <input
                  type="date"
                  aria-label="Starts"
                  value={start}
                  onChange={(e) => setStart(e.target.value)}
                  onBlur={() => start && setStart(toSunday(start))}
                />
                <input
                  type="date"
                  aria-label="Ends"
                  min={start}
                  value={end}
                  onChange={(e) => setEnd(e.target.value)}
                  onBlur={() => end && setEnd(toSaturday(end))}
                />
              </div>
              <div className="your-length">
                <span
                  aria-hidden="true"
                  style={{ width: weeks ? `clamp(3px, ${(weeks / 52) * 100}%, calc(100% - 90px))` : 3 }}
                />
                {error ? (
                  <p className="form-error" role="alert">{error}</p>
                ) : (
                  <p role="status">
                    {weeks
                      ? `${weeks} ${weeks === 1 ? 'week' : 'weeks'}`
                      : backwards
                        ? 'The end date must be after the start date.'
                        : 'Chapters run in full weeks, Sunday to Saturday.'}
                  </p>
                )}
              </div>
            </div>
          </section>
        </div>
      </div>

      <div className="walk-actions">
        {back}
        <span>
          <button type="button" className="outline" disabled={saving} onClick={onNext}>Skip</button>
          <button type="submit" disabled={saving}>
            {saving ? 'Saving…' : chapterId ? 'Save chapter' : 'Create chapter'}
          </button>
        </span>
      </div>
    </form>
  )
}
