import { useEffect, useState } from 'react'
import { Navigate, useNavigate } from 'react-router'
import { supabase } from '../lib/supabase'
import { STEP_PATHS, toSunday, todayIn } from '../lib/onboarding'
import ChapterForm, { type ChapterFields } from './ChapterForm'
import './Home.css'
import './Entry.css'

export default function NewChapter() {
  const navigate = useNavigate()
  const [redirect, setRedirect] = useState('')
  const [start, setStart] = useState('') // this week, once we know the time zone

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
    }
    load()
    return () => {
      stale = true
    }
  }, [])

  async function save(chapter: ChapterFields) {
    const { error } = await supabase.from('chapters').insert(chapter)
    if (error) return error.message
    navigate('/chapter')
    return ''
  }

  if (redirect) return <Navigate to={redirect} replace />
  if (!start) return null

  return (
    <main className="home entry-page">
      <ChapterForm
        initial={{ name: '', start_date: start, end_date: '' }}
        title="Start a new chapter"
        intro="A semester, a training block, a season at work. Your weeks will live inside it."
        saveLabel="Start chapter"
        onSave={save}
      />
    </main>
  )
}
