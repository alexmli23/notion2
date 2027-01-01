import { useEffect, useState } from 'react'
import { Link, Navigate, useNavigate, useOutletContext, useSearchParams } from 'react-router'
import { supabase } from '../lib/supabase'
import { ENTRY_COLUMNS, SECTIONS, listedRate, rateLevel, type Entry } from '../lib/entries'
import type { LayoutContext } from '../lib/layout'
import { STEP_PATHS, toSunday, todayIn, weekOver } from '../lib/onboarding'
import { formatDate, weeksBetween } from '../lib/weeks'
import EditChapter from './EditChapter'
import InfoTip from './InfoTip'
import StatsChart, { type Point } from './StatsChart'
import { CheckIcon, CrossIcon, HalfIcon, TrashIcon } from './icons'
import './Home.css'
import './Entry.css'

const STATUSES = [
  { id: 'achieved', name: 'Achieved', className: 'yes', Icon: CheckIcon },
  { id: 'in_progress', name: 'In progress', className: 'half', Icon: HalfIcon },
  { id: 'missed', name: 'Missed', className: 'no', Icon: CrossIcon },
] as const

type Status = (typeof STATUSES)[number]['id']
type Chapter = { id: string; name: string; start_date: string; end_date: string }
type ChapterGoal = {
  id: string
  chapter_id: string
  section: string
  text: string
  status: Status | null // null until you say how it's going
}
type PageData = {
  today: string
  chapters: Chapter[]
  entries: Entry[]
  goals: ChapterGoal[]
  goalsMissing: boolean // the chapter_goals table hasn't been created yet
}

const GOAL_COLUMNS = 'id, chapter_id, section, text, status'
const weekCount = (n: number) => `${n} ${n === 1 ? 'week' : 'weeks'}`
const weeksLeft = (n: number) => (n === 0 ? 'Last week' : `${weekCount(n)} left`)
const NO_TABLE = ['PGRST205', '42P01']

async function loadChapters(): Promise<PageData | string> {
  const { data: auth } = await supabase.auth.getSession()
  if (!auth.session) return '/login'
  const userId = auth.session.user.id

  const { data: me, error: profileError } = await supabase
    .from('profiles')
    .select('time_zone, onboarding_step')
    .eq('id', userId)
    .maybeSingle()
  if (profileError) throw profileError
  if (!me) return '/login'
  if (STEP_PATHS[me.onboarding_step]) return STEP_PATHS[me.onboarding_step]

  const [chapters, entries, goals] = await Promise.all([
    supabase
      .from('chapters')
      .select('id, name, start_date, end_date')
      .eq('user_id', userId)
      .order('start_date', { ascending: false }),
    supabase
      .from('entries')
      .select(ENTRY_COLUMNS)
      .eq('user_id', userId)
      .not('posted_at', 'is', null)
      .lte('week_start', toSunday(todayIn(me.time_zone))) // not next week, if it's planned already
      .order('week_start', { ascending: false }),
    supabase.from('chapter_goals').select(GOAL_COLUMNS).order('created_at'),
  ])
  const goalsMissing = NO_TABLE.includes(goals.error?.code ?? '')
  const failed = chapters.error || entries.error || (!goalsMissing && goals.error)
  if (failed) throw failed

  return {
    today: todayIn(me.time_zone),
    chapters: chapters.data as Chapter[],
    entries: entries.data as unknown as Entry[],
    goals: (goals.data ?? []) as ChapterGoal[],
    goalsMissing,
  }
}

function ChapterGoals({ chapterId, initial }: { chapterId: string; initial: ChapterGoal[] }) {
  const [goals, setGoals] = useState(initial)
  const [drafts, setDrafts] = useState<Record<string, string>>({}) // new goals, by section
  const [removing, setRemoving] = useState('') // the goal being confirmed
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function add(section: string) {
    const text = drafts[section]?.trim()
    if (busy || !text) return
    setBusy(true)
    setError('')
    const { data, error: failed } = await supabase
      .from('chapter_goals')
      .insert({ chapter_id: chapterId, section, text })
      .select(GOAL_COLUMNS)
      .single()
    setBusy(false)
    if (failed) return setError(failed.message)
    setGoals((all) => [...all, data as ChapterGoal])
    setDrafts((d) => ({ ...d, [section]: '' }))
  }

  async function setStatus(goal: ChapterGoal, status: Status | null) {
    if (busy) return
    setBusy(true)
    setError('')
    const { error: failed } = await supabase
      .from('chapter_goals')
      .update({ status })
      .eq('id', goal.id)
    setBusy(false)
    if (failed) return setError(failed.message)
    setGoals((all) => all.map((g) => (g.id === goal.id ? { ...g, status } : g)))
  }

  async function remove(goal: ChapterGoal) {
    if (busy) return
    setBusy(true)
    setError('')
    const { error: failed } = await supabase.from('chapter_goals').delete().eq('id', goal.id)
    setBusy(false)
    if (failed) return setError(failed.message)
    setGoals((all) => all.filter((g) => g.id !== goal.id))
  }

  return (
    <section className="card">
      <div className="card-head">
        <h2>Chapter Goals</h2>
      </div>
      {error && <p className="entry-error" role="alert">{error}</p>}
      {SECTIONS.map((section) => {
        const inSection = goals.filter((g) => g.section === section.id)
        return (
          <div key={section.id} className="goal-group">
            <h3 className="section-label">
              {section.name} <InfoTip about={section.name} text={section.tip} />
            </h3>
            <ul>
              {inSection.map((goal) => (
                <li key={goal.id}>
                  <div className="goal chapter-goal">
                    <span className="goal-text">{goal.text}</span>
                    <span className="status-name">
                      {STATUSES.find((s) => s.id === goal.status)?.name}
                    </span>
                    {STATUSES.map(({ id, name, className, Icon }) => (
                      <button
                        key={id}
                        type="button"
                        className={`mark ${className}`}
                        title={name}
                        aria-label={`${name}: ${goal.text}`}
                        aria-pressed={goal.status === id}
                        onClick={() => setStatus(goal, goal.status === id ? null : id)}
                      >
                        <Icon />
                      </button>
                    ))}
                    {removing !== goal.id && (
                      <button
                        type="button"
                        className="trash"
                        title="Delete goal"
                        aria-label={`Delete goal: ${goal.text}`}
                        onClick={() => setRemoving(goal.id)}
                      >
                        <TrashIcon />
                      </button>
                    )}
                  </div>
                  {removing === goal.id && (
                    <p className="confirm-delete">
                      Delete this goal?
                      <button
                        type="button"
                        className="link-button"
                        autoFocus
                        onClick={() => setRemoving('')}
                      >
                        Keep
                      </button>
                      <button
                        type="button"
                        className="link-button danger"
                        disabled={busy}
                        onClick={() => remove(goal)}
                      >
                        Delete
                      </button>
                    </p>
                  )}
                </li>
              ))}
            </ul>
            <form
              className="chapter-add"
              onSubmit={(e) => {
                e.preventDefault()
                add(section.id)
              }}
            >
              <input
                aria-label={`New ${section.name} goal`}
                placeholder={`Add a ${section.name} goal`}
                maxLength={200}
                value={drafts[section.id] ?? ''}
                onChange={(e) => setDrafts((d) => ({ ...d, [section.id]: e.target.value }))}
              />
              <button
                type="submit"
                className="add-goal"
                title="Add this goal"
                aria-label={`Add this ${section.name} goal`}
                disabled={busy}
              >
                +
              </button>
            </form>
          </div>
        )
      })}
      <p className="card-note">
        ✓ Achieved · ◐ In progress · ✕ Missed
      </p>
    </section>
  )
}

type ViewProps = { data: PageData; chapter: Chapter; reload: () => Promise<void> }

function ChapterView({ data, chapter, reload }: ViewProps) {
  const navigate = useNavigate()
  const [editing, setEditing] = useState(false)
  const { today, chapters, entries, goals, goalsMissing } = data
  const weeks = entries.filter((entry) => entry.chapter?.id === chapter.id)
  const points: Point[] = weeks
    .flatMap((entry) => {
      const rate = listedRate(entry, entries[0]?.id, today)
      return rate === null ? [] : [{ week: entry.week_start, rate, chapter: chapter.name }]
    })
    .reverse()
  const length = weeksBetween(chapter.start_date, toSunday(chapter.end_date)) + 1
  const week = weeksBetween(chapter.start_date, toSunday(today)) + 1
  const isNow = chapter.start_date <= today && chapter.end_date >= today

  return (
    <>
      {editing ? (
        <EditChapter
          chapter={chapter}
          chapters={chapters}
          onCancel={() => setEditing(false)}
          onSaved={async () => {
            // Stay on this one, even if its new dates make another chapter the current one
            navigate(`/chapter?id=${chapter.id}`, { replace: true })
            await reload()
            setEditing(false)
          }}
          onDeleted={async () => {
            navigate('/chapter', { replace: true })
            await reload()
          }}
        />
      ) : <div className="entry-top">
        <div>
          <div className="entry-title">
            <h1>{chapter.name}</h1>
            <button
              type="button"
              className="link-button"
              aria-label="Edit chapter"
              onClick={() => setEditing(true)}
            >
              Edit
            </button>
          </div>
          <p className="entry-meta">
            {formatDate(chapter.start_date)} – {formatDate(chapter.end_date)},{' '}
            {chapter.end_date.slice(0, 4)} ·{' '}
            {isNow
              ? <><strong>Week {week} of {length}</strong> · {weeksLeft(length - week)}</>
              : weekCount(length)}
          </p>
          {isNow && (
            <div className="chapter-progress" aria-hidden="true">
              <span style={{ width: `${(week / length) * 100}%` }} />
            </div>
          )}
        </div>
        {chapters.length > 1 && (
          <label className="chapter-select">
            Chapter{' '}
            <select
              value={chapter.id}
              onChange={(e) => navigate(`/chapter?id=${e.target.value}`, { replace: true })}
            >
              {chapters.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </label>
        )}
      </div>}

      <div className="entry-grid">
        {goalsMissing ? (
          <section className="card">
            <h2>Chapter Goals</h2>
            <p className="muted">
              Chapter Goals aren't set up yet. The chapter_goals table still needs to be created.
            </p>
          </section>
        ) : (
          <ChapterGoals
            key={chapter.id}
            chapterId={chapter.id}
            initial={goals.filter((g) => g.chapter_id === chapter.id)}
          />
        )}

        <div className="entry-side">
          <section className="card">
            <div className="card-head">
              <h2>This chapter so far</h2>
            </div>
            <div className="stat-pair">
              <div>
                Average ✓ rate
                <strong>
                  {points.length > 0
                    ? `${Math.round(points.reduce((sum, p) => sum + p.rate, 0) / points.length)}%`
                    : '–'}
                </strong>
              </div>
              <div>
                Weeks logged
                <strong>{weeks.length} / {isNow ? week : length}</strong>
              </div>
            </div>
            {points.length > 0
              ? <StatsChart points={points} />
              : <p className="muted">Your chart starts once you've reviewed a week in this chapter.</p>}
          </section>

          <section className="card">
            <h2>Weeks in this chapter</h2>
            {weeks.length === 0 && <p className="muted">No weeks here yet.</p>}
            <ul className="chapter-weeks">
              {weeks.map((entry) => {
                const rate = listedRate(entry, entries[0]?.id, today)
                return (
                  <li key={entry.id}>
                    <Link to={`/entry/${entry.id}`}>
                      <b>{formatDate(entry.week_start)}</b>
                      <span>{entry.title}</span>
                      {rate === null
                        ? <span className="rate badge quiet" title={weekOver(entry.week_start, today) ? 'Not reviewed yet' : 'Week not finished yet'}>–</span>
                        : <span className={`rate ${rateLevel(rate)}`}>{rate}%</span>}
                    </Link>
                  </li>
                )
              })}
            </ul>
          </section>
        </div>
      </div>
    </>
  )
}

export default function ChapterPage() {
  const [params] = useSearchParams()
  const [data, setData] = useState<PageData | null>(null)
  const [redirect, setRedirect] = useState('')
  const [failed, setFailed] = useState(false)
  const { refreshMenu } = useOutletContext<LayoutContext>()

  useEffect(() => {
    let stale = false
    loadChapters()
      .then((result) => {
        if (stale) return
        if (typeof result === 'string') setRedirect(result)
        else setData(result)
      })
      .catch((err) => {
        console.error(err)
        if (!stale) setFailed(true)
      })
    return () => {
      stale = true
    }
  }, [])

  // After a chapter changes, for this page and the top bar
  async function reload() {
    refreshMenu()
    try {
      const result = await loadChapters()
      if (typeof result === 'string') setRedirect(result)
      else setData(result)
    } catch (err) {
      console.error(err)
      setFailed(true)
    }
  }

  if (redirect) return <Navigate to={redirect} replace />

  // The one asked for, else the current one, else the latest
  const chapter =
    data &&
    (data.chapters.find((c) => c.id === params.get('id')) ??
      data.chapters.find((c) => c.start_date <= data.today && c.end_date >= data.today) ??
      data.chapters[0])

  return (
    <main className="home entry-page">
      {failed && (
        <p className="entry-error" role="alert">We couldn't load this page. Refresh to try again.</p>
      )}
      {data && !chapter && <Navigate to="/chapter/new" replace />}
      {data && chapter && (
        <ChapterView key={chapter.id} data={data} chapter={chapter} reload={reload} />
      )}
    </main>
  )
}
