import { useEffect, useState } from 'react'
import { Navigate, useNavigate } from 'react-router'
import { supabase } from '../lib/supabase'
import { STEP_PATHS, toSaturday, toSunday, todayIn } from '../lib/onboarding'
import './Home.css'
import './Entry.css'

export default function NewChapter() {
  const navigate = useNavigate()
  const [ready, setReady] = useState(false)
  const [redirect, setRedirect] = useState('')
  const [name, setName] = useState('')
  const [start, setStart] = useState('')
  const [end, setEnd] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    let stale = false
    async function load() {
      const { data: auth } = await supabase.auth.getSession()
      if (stale) return
      if (!auth.session) return setRedirect('/login')
      const { data } = await supabase
        .from('profiles')
        .select('time_zone, onboarding_step')
        .eq('id', auth.session.user.id)
        .maybeSingle()
      if (stale) return
      if (!data) return setRedirect('/')
      if (STEP_PATHS[data.onboarding_step]) return setRedirect(STEP_PATHS[data.onboarding_step])
      setStart(toSunday(todayIn(data.time_zone)))
      setReady(true)
    }
    load()
    return () => {
      stale = true
    }
  }, [])

  async function save() {
    setError('')
    if (!name.trim()) return setError('Name your chapter.')
    if (!start || !end) return setError('Choose a start and end date.')
    if (end <= start) return setError('The end date must be after the start date.')
    setSaving(true)
    const { error: failed } = await supabase.from('chapters').insert({
      name: name.trim(),
      start_date: toSunday(start),
      end_date: toSaturday(end),
    })
    setSaving(false)
    if (failed) setError(failed.message)
    else navigate('/chapter')
  }

  if (redirect) return <Navigate to={redirect} replace />
  if (!ready) return null

  return (
    <main className="home entry-page">
      <form
        className="card new-chapter"
        noValidate
        onSubmit={(e) => {
          e.preventDefault()
          if (!saving) save()
        }}
      >
        <h1>Start a new chapter</h1>
        <p>A semester, a training block, a season at work. Your weeks will live inside it.</p>
        <label>
          Chapter name
          <input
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
        <button type="submit" className="accept" disabled={saving}>
          {saving ? 'Saving…' : 'Start chapter'}
        </button>
      </form>
    </main>
  )
}
