import { useEffect, useRef, useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router'
import { supabase } from '../lib/supabase'
import {
  ENTRY_COLUMNS,
  listedRate,
  rateLevel,
  type Entry,
  type Goal,
  type Person,
} from '../lib/entries'
import { STEP_PATHS, toSunday, todayIn } from '../lib/onboarding'
import { saveResult } from '../lib/results'
import { weekText } from '../lib/share'
import { markInDraft, weekDraftKey } from '../lib/weekDraft'
import { formatDate, weeksBetween } from '../lib/weeks'
import Avatar from './Avatar'
import CopyWeek from './CopyWeek'
import FriendEntry from './FriendEntry'
import InviteLink from './InviteLink'
import TopCard from './TopCard'
import { CheckIcon, CopyIcon, CrossIcon, PencilIcon } from './icons'
import './Home.css'
import './Entry.css'

type Profile = Person & {
  id: string
  time_zone: string
}
type Chapter = { id: string; name: string; start_date: string; end_date: string }
type Friendship = {
  requester_id: string
  addressee_id: string
  status: 'pending' | 'accepted'
  requester: Person
  addressee: Person
}
type HomeData = {
  profile: Profile
  today: string
  sunday: string
  chapters: Chapter[]
  entries: Entry[]
  friendEntries: Entry[]
  friendships: Friendship[]
}

// Loads the page's data, or returns the path to go to instead.
// The database only returns friends' entries once you've posted this week.
async function loadHome(): Promise<HomeData | string> {
  const { data: auth } = await supabase.auth.getSession()
  if (!auth.session) return '/login'
  const userId = auth.session.user.id

  const { data: me, error: profileError } = await supabase
    .from('profiles')
    .select(
      'id, username, display_name, avatar_url, time_zone, onboarding_step',
    )
    .eq('id', userId)
    .maybeSingle()
  if (profileError) throw profileError
  if (!me) {
    // Still logged in as an account that has been deleted
    await supabase.auth.signOut({ scope: 'local' })
    return '/login'
  }
  if (STEP_PATHS[me.onboarding_step]) return STEP_PATHS[me.onboarding_step]

  const today = todayIn(me.time_zone)
  const sunday = toSunday(today)

  const [chapters, entries, friendEntries, friendships] = await Promise.all([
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
      .order('week_start', { ascending: false }),
    supabase
      .from('entries')
      .select(ENTRY_COLUMNS)
      .neq('user_id', userId)
      .eq('week_start', sunday)
      .order('posted_at', { ascending: false }),
    supabase
      .from('friendships')
      .select(
        `requester_id, addressee_id, status,
         requester:profiles!friendships_requester_id_fkey(username, display_name, avatar_url),
         addressee:profiles!friendships_addressee_id_fkey(username, display_name, avatar_url)`,
      ),
  ])
  const failed = chapters.error || entries.error || friendEntries.error || friendships.error
  if (failed) throw failed

  return {
    profile: me as Profile,
    today,
    sunday,
    chapters: chapters.data as Chapter[],
    entries: entries.data as unknown as Entry[],
    friendEntries: friendEntries.data as unknown as Entry[],
    friendships: friendships.data as unknown as Friendship[],
  }
}

function CopyIconButton({ entry }: { entry: Entry }) {
  const [copied, setCopied] = useState(false)

  async function copy() {
    try {
      await navigator.clipboard.writeText(weekText(entry, { results: true }))
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch (err) {
      console.error(err) // the entry's own page can show the text to copy by hand
    }
  }

  return (
    <button
      type="button"
      aria-label={copied ? `Copied ${entry.title}` : `Copy ${entry.title}`}
      title={copied ? 'Copied' : 'Copy week'}
      onClick={copy}
    >
      {copied ? <CheckIcon /> : <CopyIcon />}
    </button>
  )
}

type LogProps = { entries: Entry[]; chapters: Chapter[]; posted: boolean }

function Log({ entries, chapters, posted }: LogProps) {
  const navigate = useNavigate()
  const [chapterId, setChapterId] = useState('all')
  const visible = entries.filter((e) => chapterId === 'all' || e.chapter?.id === chapterId)
  const hasChapters = chapters.length > 0

  return (
    <section className="card">
      <div className="log-title">
        <h2>Log</h2>
        {posted && <span className="badge">This week posted</span>}
        {hasChapters && (
          <label className="log-filter">
            Chapter
            <select value={chapterId} onChange={(e) => setChapterId(e.target.value)}>
              <option value="all">All</option>
              {chapters.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </label>
        )}
      </div>

      <div className="log-table">
        <table>
          <thead>
            <tr>
              <th>Entry</th>
              {hasChapters && <th className="log-chapter">Chapter</th>}
              <th>Week</th>
              <th className="rate-cell">✓ Rate</th>
              <th><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody>
            {visible.map((entry) => {
              const rate = listedRate(entry, entries[0]?.id)
              const isThisWeek = posted && entry.id === entries[0].id
              return (
                <tr
                  key={entry.id}
                  className="log-row"
                  onClick={(e) => {
                    // The title link covers keyboards; its clicks and the buttons' are their own
                    if (!(e.target as Element).closest('a, button')) navigate(`/entry/${entry.id}`)
                  }}
                >
                  <td><Link className="log-entry" to={`/entry/${entry.id}`}>{entry.title}</Link></td>
                  {hasChapters && <td className="log-chapter">{entry.chapter?.name ?? '–'}</td>}
                  <td className="log-week"><strong>{formatDate(entry.week_start)}</strong></td>
                  <td className="rate-cell">
                    {isThisWeek
                      ? <span className="badge quiet">This week</span>
                      : rate === null
                        ? <span className="badge quiet">To review</span>
                        : <span className={`rate ${rateLevel(rate)}`}>{rate}%</span>}
                  </td>
                  <td className="log-actions">
                    <Link to={`/entry/${entry.id}?edit`} aria-label={`Edit ${entry.title}`} title="Edit">
                      <PencilIcon />
                    </Link>
                    <CopyIconButton entry={entry} />
                  </td>
                </tr>
              )
            })}
            {visible.length === 0 && (
              <tr><td colSpan={5} className="muted">No entries here yet.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  )
}

export default function Home() {
  const [data, setData] = useState<HomeData | null>(null)
  const [redirect, setRedirect] = useState('')
  const [error, setError] = useState('')
  const [reloads, setReloads] = useState(0)
  const location = useLocation()
  const navigate = useNavigate()
  const marking = useRef(new Set<string>())
  const [openEntry, setOpenEntry] = useState<Entry | null>(null)

  useEffect(() => {
    let stale = false
    loadHome()
      .then((result) => {
        if (stale) return
        if (typeof result === 'string') setRedirect(result)
        else setData(result)
      })
      .catch((err) => {
        console.error(err)
        if (!stale) setError("We couldn't load your page. Refresh to try again.")
      })
    return () => {
      stale = true
    }
  }, [reloads])

  // Picks up new friend requests and posts when you come back to the tab
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible' && marking.current.size === 0) {
        setReloads((n) => n + 1)
      }
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [])

  async function answerRequest(requesterId: string, accept: boolean) {
    if (!data) return
    setError('')
    const table = supabase.from('friendships')
    const { error: answerError } = await (accept
      ? table.update({ status: 'accepted' })
      : table.delete()
    )
      .eq('requester_id', requesterId)
      .eq('addressee_id', data.profile.id)
    if (answerError) setError(answerError.message)
    else setReloads((n) => n + 1)
  }

  function showResult(goalId: string, result: Goal['result']) {
    setData((d) =>
      d && {
        ...d,
        entries: d.entries.map((entry) => ({
          ...entry,
          goals: entry.goals.map((g) => (g.id === goalId ? { ...g, result } : g)),
        })),
      },
    )
  }

  // Shows the new mark right away, and puts the old one back if saving fails
  async function mark(goalId: string, completed: boolean | null) {
    const goal = data?.entries.flatMap((entry) => entry.goals).find((g) => g.id === goalId)
    if (!data || !goal || marking.current.has(goalId)) return
    marking.current.add(goalId)
    setError('')
    showResult(goalId, completed === null ? null : { completed })
    const failed = await saveResult(goalId, completed)
    if (failed) {
      showResult(goalId, goal.result)
      setError(`We couldn't save that. ${failed.message}`)
    } else {
      markInDraft(weekDraftKey(data.profile.id, data.sunday), goalId, completed)
    }
    marking.current.delete(goalId)
  }

  if (redirect) return <Navigate to={redirect} replace />
  if (!data) return error ? <p className="home" role="alert">{error}</p> : null

  const { profile, today, sunday, chapters, entries, friendEntries, friendships } = data
  const posted = entries.some((entry) => entry.week_start === sunday)
  const latest = entries[0] as Entry | undefined
  const justSaved = posted && Boolean(location.state?.weekSaved)
  const hasFriends = friendships.some((f) => f.status === 'accepted')
  const requests = friendships.filter(
    (f) => f.status === 'pending' && f.addressee_id === profile.id,
  )

  const sent = friendships.filter((f) => f.status === 'pending' && f.requester_id === profile.id)

  const chapter = chapters.find((c) => c.start_date <= today && c.end_date >= today)
  const chapterWeek = chapter ? weeksBetween(chapter.start_date, sunday) + 1 : 0
  const chapterLength = chapter ? weeksBetween(chapter.start_date, toSunday(chapter.end_date)) + 1 : 0

  return (
    <div className="home">
      <header className="topbar">
        <h1>
          {formatDate(today, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}
        </h1>
        <span className="muted">
          {chapter ? `${chapter.name} · week ${chapterWeek} of ${chapterLength}` : 'No chapter right now'}
        </span>
        {chapter
          ? <Link className="see-all" to="/chapter">Chapter goals →</Link>
          : <Link className="see-all" to="/chapter/new">Start a chapter →</Link>}
      </header>

      {error && <p className="home-error" role="alert">{error}</p>}

      {justSaved && latest && (
        <section className="saved-banner" role="status">
          <span>
            <strong>Week saved ✓</strong> “{latest.title}” is posted. Take your goals with you for the
            week.
          </span>
          <CopyWeek entry={latest} textLabel="Copy your goals" results={false} />
          <button
            type="button"
            className="banner-close"
            aria-label="Dismiss"
            onClick={() => navigate('/', { replace: true, state: null })}
          >
            <CrossIcon />
          </button>
        </section>
      )}

      <div className="home-grid">
        <TopCard entry={latest} posted={posted} today={today} onMark={mark} />

        <Log entries={entries} chapters={chapters} posted={posted} />

        <section className="card">
          <div className="friends-head">
            <h2>Friends this week</h2>
            <span className="muted">
              {posted ? 'Goals and prompt answers only' : 'Locked until you post your week'}
            </span>
          </div>

          {!posted && (
            <div className="friends-lock">
              <div className="lock-blur" aria-hidden="true"><span /><span /><span /><span /></div>
              <strong>Post your week to see what your friends are up to.</strong>
              <Link className="add-button" to="/week/new">Start this week's entry →</Link>
            </div>
          )}
          {posted && friendEntries.length === 0 && (
            <p className="muted friends-none">
              {hasFriends
                ? 'None of your friends have posted this week yet.'
                : 'No friends yet. Send someone your invite link.'}
            </p>
          )}

          <ul className="friends">
            {friendEntries.map((entry) => (
              <li key={entry.id}>
                <button type="button" onClick={() => setOpenEntry(entry)}>
                  <Avatar person={entry.author} />
                  <span>
                    <strong>“{entry.title}”</strong>
                    <span className="muted">{entry.author.username}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>

          {requests.length > 0 && (
            <div className="requests">
              <h3>Friend requests</h3>
              <ul>
                {requests.map((request) => (
                  <li key={request.requester_id}>
                    <Avatar person={request.requester} />
                    <strong>{request.requester.username}</strong>
                    <button
                      type="button"
                      className="outline"
                      onClick={() => answerRequest(request.requester_id, false)}
                    >
                      Decline
                    </button>
                    <button
                      type="button"
                      className="accept"
                      onClick={() => answerRequest(request.requester_id, true)}
                    >
                      Accept
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {sent.length > 0 && (
            <p className="muted friends-none">
              Waiting for {sent.map((f) => `@${f.addressee.username}`).join(', ')} to accept.
            </p>
          )}

          <InviteLink username={profile.username} />
        </section>
      </div>

      {openEntry && (
        <FriendEntry key={openEntry.id} entry={openEntry} onClose={() => setOpenEntry(null)} />
      )}
    </div>
  )
}