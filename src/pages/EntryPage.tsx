import { useEffect, useRef, useState } from 'react'
import { Link, Navigate, useParams } from 'react-router'
import { supabase } from '../lib/supabase'
import {
  ENTRY_COLUMNS,
  SECTIONS,
  goalsIn,
  rateLevel,
  rateOf,
  stepsOf,
  type Entry,
  type Goal,
  type Target,
} from '../lib/entries'
import { formatDate, weekLabel, weekRange, weeksBetween } from '../lib/weeks'
import EntryEditor from './EntryEditor'
import RateFooter from './RateFooter'
import './Home.css'
import './Entry.css'

type Neighbor = { id: string; title: string; week_start: string }
type Reaction = {
  id: string
  target: Target
  goal_id: string | null
  user: { username: string }
}
type PageData = {
  entry: Entry
  reflection: string
  previous: Neighbor | null
  next: Neighbor | null
  kudos: Reaction[]
  comments: (Reaction & { text: string })[]
}

async function loadEntry(id: string): Promise<PageData | 'signedOut' | 'missing'> {
  const { data: auth } = await supabase.auth.getSession()
  if (!auth.session) return 'signedOut'
  const userId = auth.session.user.id

  const { data, error } = await supabase
    .from('entries')
    .select(ENTRY_COLUMNS)
    .eq('id', id)
    .eq('user_id', userId)
    .maybeSingle()
  if (error) throw error
  if (!data) return 'missing'
  const entry = data as unknown as Entry

  const posted = () =>
    supabase
      .from('entries')
      .select('id, title, week_start')
      .eq('user_id', userId)
      .not('posted_at', 'is', null)

  const [reflection, previous, next, kudos, comments] = await Promise.all([
    supabase.from('entry_reflections').select('text').eq('entry_id', id).maybeSingle(),
    posted()
      .lt('week_start', entry.week_start)
      .order('week_start', { ascending: false })
      .limit(1)
      .maybeSingle(),
    posted().gt('week_start', entry.week_start).order('week_start').limit(1).maybeSingle(),
    supabase
      .from('kudos')
      .select('id, target, goal_id, user:profiles(username)')
      .eq('entry_id', id)
      .order('created_at'),
    supabase
      .from('comments')
      .select('id, target, goal_id, text, user:profiles(username)')
      .eq('entry_id', id)
      .order('created_at'),
  ])
  const failed =
    reflection.error || previous.error || next.error || kudos.error || comments.error
  if (failed) throw failed

  return {
    entry,
    reflection: reflection.data?.text ?? '',
    previous: previous.data,
    next: next.data,
    kudos: kudos.data as unknown as PageData['kudos'],
    comments: comments.data as unknown as PageData['comments'],
  }
}

type Mark = (goalId: string, completed: boolean | null) => void

const STATES = {
  open: { label: 'not marked', next: true },
  done: { label: 'done', next: false },
  missed: { label: 'not done', next: null },
}

function Goals({ entry, onMark }: { entry: Entry; onMark: Mark }) {
  return (
    <section className="card">
      <div className="card-head">
        <h2>This week's goals</h2>
        <span>Friends see the goals, not the results</span>
      </div>

      {SECTIONS.map((section) => {
        const goals = goalsIn(entry, section.id)
        if (goals.length === 0) return null
        const reviewed = goals.some((g) => g.result)
        return (
          <div key={section.id} className="goal-group">
            <div className="goal-group-head">
              <h3 className="section-label">{section.name}</h3>
              {reviewed && (
                <span>{goals.filter((g) => g.result?.completed).length}/{goals.length}</span>
              )}
            </div>
            <ul>
              {goals.map((goal) => {
                const steps = stepsOf(entry, goal.id)
                const state = !goal.result ? 'open' : goal.result.completed ? 'done' : 'missed'
                return (
                  <li key={goal.id}>
                    <div className={`goal ${state}`}>
                      <button
                        type="button"
                        className="goal-mark"
                        aria-label={`${goal.text}: ${STATES[state].label}. Change`}
                        onClick={() => onMark(goal.id, STATES[state].next)}
                      />
                      <span className="goal-text">{goal.text}</span>
                      {steps.length > 0 && (
                        <span className="goal-steps">
                          {steps.filter((s) => s.result?.completed).length}/{steps.length} steps
                        </span>
                      )}
                    </div>
                    {goal.note && <p className="goal-note">{goal.note.text}</p>}
                    {steps.length > 0 && (
                      <ul className="steps">
                        {steps.map((step) => (
                          <li key={step.id}>
                            <label className="step">
                              <input
                                type="checkbox"
                                checked={step.result?.completed ?? false}
                                onChange={(e) => onMark(step.id, e.target.checked)}
                              />
                              {step.result?.completed ? <s>{step.text}</s> : <span>{step.text}</span>}
                            </label>
                          </li>
                        ))}
                      </ul>
                    )}
                  </li>
                )
              })}
            </ul>
          </div>
        )
      })}

      <RateFooter
        results={entry.goals.filter((g) => !g.parent_id).map((g) => g.result?.completed ?? null)}
      />
    </section>
  )
}

const listFormat = new Intl.ListFormat('en-GB', { type: 'conjunction' })

function FromFriends({ entry, kudos, comments }: Pick<PageData, 'entry' | 'kudos' | 'comments'>) {
  const about = ({ target, goal_id }: Reaction) => {
    if (target === 'entry') return 'this week'
    if (target === 'prompt') return 'your prompt answer'
    return `“${entry.goals.find((g) => g.id === goal_id)?.text ?? 'a goal'}”`
  }

  const kudosGroups = new Map<string, { label: string; names: string[] }>()
  for (const k of kudos) {
    const key = k.goal_id ?? k.target
    const group = kudosGroups.get(key) ?? { label: about(k), names: [] }
    group.names.push(k.user.username)
    kudosGroups.set(key, group)
  }

  return (
    <section className="card">
      <h2>From friends</h2>
      {[...kudosGroups].map(([key, { label, names }]) => (
        <p key={key} className="kudos-line">
          <span className="heart" aria-hidden="true">♥</span>
          <span>
            {listFormat.formatToParts(names).map((part, i) =>
              part.type === 'element' ? <strong key={i}>{part.value}</strong> : part.value,
            )}{' '}
            gave kudos to {label}
          </span>
        </p>
      ))}
      {comments.map((comment) => (
        <div key={comment.id} className="friend-comment">
          <p>On {about(comment)}</p>
          <p><strong>{comment.user.username}</strong> {comment.text}</p>
        </div>
      ))}
      {kudos.length + comments.length === 0 && (
        <p className="friends-empty">No kudos or comments yet.</p>
      )}
      <p className="card-note">Comments are private between you and each friend.</p>
    </section>
  )
}

function EntryView({ id }: { id: string }) {
  const [data, setData] = useState<PageData | null>(null)
  const [problem, setProblem] = useState<'' | 'signedOut' | 'missing' | 'failed'>('')
  const [editing, setEditing] = useState(false)
  const [reloads, setReloads] = useState(0)
  const [markError, setMarkError] = useState('')
  const marking = useRef(false)

  function showResult(goalId: string, result: Goal['result']) {
    setData((d) =>
      d && {
        ...d,
        entry: {
          ...d.entry,
          goals: d.entry.goals.map((g) => (g.id === goalId ? { ...g, result } : g)),
        },
      },
    )
  }

  // Shows the new mark right away, and puts the old one back if saving fails
  async function mark(goalId: string, completed: boolean | null) {
    const goal = data?.entry.goals.find((g) => g.id === goalId)
    if (!goal || marking.current) return
    marking.current = true
    setMarkError('')
    showResult(goalId, completed === null ? null : { completed })

    const results = supabase.from('goal_results')
    const { error } = await (completed === null
      ? results.delete().eq('goal_id', goalId)
      : results.upsert({ goal_id: goalId, completed }))
    if (error) {
      console.error(error)
      showResult(goalId, goal.result)
      setMarkError(`We couldn't save that. ${error.message}`)
    }
    marking.current = false
  }

  useEffect(() => {
    let stale = false
    loadEntry(id)
      .then((result) => {
        if (stale) return
        if (typeof result === 'string') setProblem(result)
        else setData(result)
        setEditing(false)
      })
      .catch((err) => {
        console.error(err)
        if (!stale) setProblem('failed')
      })
    return () => {
      stale = true
    }
  }, [id, reloads])

  if (problem === 'signedOut') return <Navigate to="/login" replace />

  const back = <Link className="back-link" to="/">← Back to profile</Link>
  if (problem) {
    return (
      <main className="home entry-page">
        {back}
        <p className="entry-error" role="alert">
          {problem === 'missing'
            ? "We couldn't find this entry."
            : "We couldn't load this entry. Refresh to try again."}
        </p>
      </main>
    )
  }
  if (!data) return null

  const { entry, reflection, previous, next, kudos, comments } = data
  if (editing) {
    return (
      <main className="home entry-page">
        {back}
        <EntryEditor
          entry={entry}
          reflection={reflection}
          onCancel={() => setEditing(false)}
          onSaved={() => setReloads((n) => n + 1)}
        />
      </main>
    )
  }

  const rate = rateOf(entry)
  return (
    <main className="home entry-page">
      {back}
      <div className="entry-top">
        <div>
          <div className="entry-title">
            <h1>{entry.title}</h1>
            {rate !== null && <span className={`rate ${rateLevel(rate)}`}>{rate}%</span>}
          </div>
          <p className="entry-meta">
            {weekRange(entry.week_start)} · {weekLabel(entry.week_start)} ·{' '}
            {entry.chapter ? (
              <Link to="/chapter">
                {entry.chapter.name}, week {weeksBetween(entry.chapter.start_date, entry.week_start) + 1}
              </Link>
            ) : (
              'No chapter'
            )}
          </p>
        </div>
        <div className="entry-buttons">
          {previous && (
            <Link className="outline" to={`/entry/${previous.id}`}>
              ← {previous.title} · {formatDate(previous.week_start)}
            </Link>
          )}
          {next ? (
            <Link className="outline" to={`/entry/${next.id}`}>
              {next.title} · {formatDate(next.week_start)} →
            </Link>
          ) : (
            <span className="no-next">Next week not posted yet</span>
          )}
          <button type="button" className="outline" onClick={() => setEditing(true)}>
            Edit entry
          </button>
        </div>
      </div>

      {markError && <p className="entry-error" role="alert">{markError}</p>}

      <div className="entry-grid">
        <Goals entry={entry} onMark={mark} />
        <div className="entry-side">
          <section className="card">
            <div className="card-head">
              <h2>Reflection</h2>
              <span>Only you see this</span>
            </div>
            <p className={reflection ? 'reflection' : 'muted'}>
              {reflection || 'Nothing written yet. Use Edit entry to add one.'}
            </p>
          </section>

          {entry.prompt && entry.prompt_answer && (
            <section className="prompt-card">
              <div className="card-head">
                <h2 className="section-label">Weekly prompt</h2>
                <span>Shared with friends</span>
              </div>
              <p className="prompt-question">{entry.prompt.question}</p>
              <p>{entry.prompt_answer}</p>
            </section>
          )}

          <FromFriends entry={entry} kudos={kudos} comments={comments} />
        </div>
      </div>
    </main>
  )
}

export default function EntryPage() {
  const { id = '' } = useParams()
  return <EntryView key={id} id={id} />
}