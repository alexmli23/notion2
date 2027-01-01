import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import { supabase } from '../lib/supabase'
import { STEP_PATHS, toSaturday, toSunday, todayIn, useOnboarding } from '../lib/onboarding'
import OnboardingLayout from './OnboardingLayout'

export default function FirstChapter() {
  const navigate = useNavigate()
  const { profile, saveStep } = useOnboarding()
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

  async function goNext() {
    const message = await saveStep(5)
    if (message) setError(message)
    else navigate(STEP_PATHS[5])
  }

  async function skip() {
    setSaving(true)
    await goNext()
    setSaving(false)
  }

  async function save() {
    setError('')
    if (!name.trim()) return setError('Name your chapter.')
    if (!start || !end) return setError('Choose a start and end date.')
    if (end <= start) return setError('The end date must be after the start date.')

    setSaving(true)
    const chapter = {
      name: name.trim(),
      start_date: toSunday(start),
      end_date: toSaturday(end),
    }
    const { error: saveError } = chapterId
      ? await supabase.from('chapters').update(chapter).eq('id', chapterId)
      : await supabase.from('chapters').insert(chapter)
    if (saveError) setError(saveError.message)
    else await goNext()
    setSaving(false)
  }

  return (
    <OnboardingLayout step={3} title="Start your first chapter">
      <p className="onboarding-text">
        A chapter is a stretch of time you're working through, like a semester, a training block or a
        season at work. Your weeks live inside it. You can skip this and set it up later.
      </p>
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault()
          if (!saving) save()
        }}
      >
        <div className="onboarding-field">
          <label htmlFor="chapter-name">Chapter name</label>
          <input
            id="chapter-name"
            spellCheck={false}
            placeholder="e.g. Spring semester"
            maxLength={80}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </div>

        <div className="onboarding-dates">
          <div className="onboarding-field">
            <label htmlFor="start">Starts</label>
            <input
              id="start"
              type="date"
              value={start}
              onChange={(e) => setStart(e.target.value)}
              onBlur={() => start && setStart(toSunday(start))}
            />
          </div>
          <div className="onboarding-field">
            <label htmlFor="end">Ends</label>
            <input
              id="end"
              type="date"
              min={start}
              value={end}
              onChange={(e) => setEnd(e.target.value)}
              onBlur={() => end && setEnd(toSaturday(end))}
            />
          </div>
        </div>

        <p className="onboarding-note">
          Chapters run in full weeks, so dates move to the nearest Sunday before and Saturday after.
          You'll set chapter goals later, on the chapter page.
        </p>

        {error && <p className="onboarding-error" role="alert">{error}</p>}

        <div className="onboarding-actions">
          <button type="button" className="secondary" onClick={() => navigate(STEP_PATHS[2])}>
            Back
          </button>
          <div className="onboarding-next">
            <button type="button" className="secondary" disabled={saving} onClick={skip}>
              Skip
            </button>
            <button type="submit" disabled={saving}>{saving ? 'Saving…' : 'Start chapter'}</button>
          </div>
        </div>
      </form>
    </OnboardingLayout>
  )
}