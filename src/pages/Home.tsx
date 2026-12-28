import { useEffect, useState, type ReactNode } from 'react'
import { Link, Navigate } from 'react-router'
import { supabase } from '../lib/supabase'
import {
  ENTRY_COLUMNS,
  nameOf,
  rateLevel,
  rateOf,
  type Entry,
  type Person,
} from '../lib/entries'
import { STEP_PATHS, toSunday, todayIn } from '../lib/onboarding'
import { formatDate, weekLabel, weeksBetween } from '../lib/weeks'
import Avatar from './Avatar'
import FriendEntry from './FriendEntry'
import StatsChart, { type Point } from './StatsChart'
import './Home.css'

const MAX_CHART_WEEKS = 12

type Profile = Person & {
  id: string
  bio: string | null
  location: string | null
  time_zone: string
  created_at: string
}
type Chapter = { id: string; name: string; start_date: string; end_date: string }
type Friendship = {
  requester_id: string
  addressee_id: string
  status: 'pending' | 'accepted'
  requester: Person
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
      'id, username, display_name, avatar_url, bio, location, time_zone, created_at, onboarding_step',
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
         requester:profiles!friendships_requester_id_fkey(username, display_name, avatar_url)`,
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

function Icon({ children }: { children: ReactNode }) {
  return <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">{children}</svg>
}

const CalendarIcon = () => (
  <Icon><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 2v5M16 2v5" /></Icon>
)
const BookIcon = () => (
  <Icon><path d="M12 6v14M12 6C10 4.500 7 4 3 4v14c4 0 7 .5 9 2 2-1.500 5-2 9-2V4c-4 0-7 .5-9 2z" /></Icon>
)
const CapIcon = () => (
  <Icon><path d="M12 4 2 9l10 5 10-5zM6 11.500V16c2 2.500 10 2.500 12 0v-4.500M22 9v6" /></Icon>
)
const PinIcon = () => (
  <Icon><path d="M12 22s7-7 7-12a7 7 0 1 0-14 0c0 5 7 12 7 12z" /><circle cx="12" cy="10" r="2.500" /></Icon>
)

function InviteLink({ username }: { username: string }) {
  const [copied, setCopied] = useState(false)
  const link = `${window.location.origin}/invite/${username}`

  async function copy() {
    try {
      await navigator.clipboard.writeText(link)
      setCopied(true)
    } catch {
      setCopied(false) // the link is on screen, so it can still be copied by hand
    }
  }

  return (
    <div className="invite">
      <span className="muted">{link}</span>
      <button type="button" className="outline" onClick={copy}>
        {copied ? 'Copied' : 'Copy invite link'}
      </button>
    </div>
  )
}

function Log({ entries, chapters }: { entries: Entry[]; chapters: Chapter[] }) {
  const [chapterId, setChapterId] = useState('all')
  const [showDate, setShowDate] = useState(false)
  const visible = entries.filter((e) => chapterId === 'all' || e.chapter?.id === chapterId)

  return (
    <section className="card">
      <div className="log-title">
        <h2>Log</h2>
        <Link className="add-button" to="/week/new">+ Add</Link>
      </div>

      <div className="log-filters">
        <label htmlFor="chapter-filter">Chapter</label>
        <select id="chapter-filter" value={chapterId} onChange={(e) => setChapterId(e.target.value)}>
          <option value="all">All</option>
          {chapters.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <label>
          <input type="checkbox" checked={showDate} onChange={(e) => setShowDate(e.target.checked)} />
          Show date
        </label>
        <span>{visible.length} {visible.length === 1 ? 'entry' : 'entries'}</span>
      </div>

      <div className="log-table">
        <table>
          <thead>
            <tr><th>Entry</th><th>Chapter</th><th>Week</th><th className="rate-cell">✓ Rate</th></tr>
          </thead>
          <tbody>
            {visible.map((entry) => {
              const rate = rateOf(entry)
              return (
                <tr key={entry.id}>
                  <td>
                    <Link className="log-entry" to={`/entry/${entry.id}`}>{entry.title}</Link>
                    {showDate && (
                      <span className="log-date">
                        Posted {new Date(entry.posted_at).toLocaleDateString('en-US', {
                          month: 'short', day: 'numeric', year: 'numeric',
                        })}
                      </span>
                    )}
                  </td>
                  <td className="muted">{entry.chapter?.name ?? 'No chapter'}</td>
                  <td className="log-week">
                    <strong>{formatDate(entry.week_start)}</strong>{' '}
                    <span className="muted">{weekLabel(entry.week_start)}</span>
                  </td>
                  <td className="rate-cell">
                    {rate === null
                      ? <span className="muted">Not reviewed</span>
                      : <span className={`rate ${rateLevel(rate)}`}>{rate}%</span>}
                  </td>
                </tr>
              )
            })}
            {visible.length === 0 && (
              <tr><td colSpan={4} className="muted">No entries here yet.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  )
}

function Stats({ entries }: { entries: Entry[] }) {
  const points: Point[] = entries
    .flatMap((entry) => {
      const rate = rateOf(entry)
      return rate === null
        ? []
        : [{ week: entry.week_start, rate, chapter: entry.chapter?.name ?? 'No chapter' }]
    })
    .slice(0, MAX_CHART_WEEKS)
    .reverse()
  const latest = points[points.length - 1]

  return (
    <section className="card stats">
      <div className="stats-head">
        <h2>Stats <span>· Goal completion rate</span></h2>
        {latest && (
          <dl>
            <div><dt>Chapter</dt><dd>{latest.chapter}</dd></div>
            <div>
              <dt>Average</dt>
              <dd>{Math.round(points.reduce((sum, p) => sum + p.rate, 0) / points.length)}%</dd>
            </div>
            <div><dt>Latest</dt><dd>{latest.rate}%</dd></div>
          </dl>
        )}
      </div>
      {latest
        ? <StatsChart points={points} />
        : <p className="muted">Your chart starts once you've reviewed your first week.</p>}
    </section>
  )
}

export default function Home() {
  const [data, setData] = useState<HomeData | null>(null)
  const [redirect, setRedirect] = useState('')
  const [error, setError] = useState('')
  const [reloads, setReloads] = useState(0)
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

  async function logOut() {
    await supabase.auth.signOut({ scope: 'local' })
    setRedirect('/login')
  }

  if (redirect) return <Navigate to={redirect} replace />
  if (!data) return error ? <p className="home" role="alert">{error}</p> : null

  const { profile, today, sunday, chapters, entries, friendEntries, friendships } = data
  const posted = entries.some((entry) => entry.week_start === sunday)
  const hasFriends = friendships.some((f) => f.status === 'accepted')
  const requests = friendships.filter(
    (f) => f.status === 'pending' && f.addressee_id === profile.id,
  )

  const chapter = chapters.find((c) => c.start_date <= today && c.end_date >= today)
  const chapterWeek = chapter ? weeksBetween(chapter.start_date, sunday) + 1 : 0
  const chapterLength = chapter ? weeksBetween(chapter.start_date, toSunday(chapter.end_date)) + 1 : 0

  let friendsNote = 'Unlocked because you posted your week · goals and prompt answers only'
  if (!hasFriends) friendsNote = 'No friends yet. Send someone your invite link.'
  else if (!posted) friendsNote = 'Locked until you post your week.'
  else if (friendEntries.length === 0) friendsNote = 'None of your friends have posted this week yet.'

  return (
    <div className="home">
      <header className="topbar">
        <h1>
          {formatDate(today, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}
        </h1>
        <span className="pill">
          <CalendarIcon />
          <span><strong>{weekLabel(sunday)}</strong> · {sunday.slice(0, 4)}</span>
        </span>
        {chapter && (
          <span className="pill chapter-pill">
            <BookIcon />
            <span>
              <strong>{chapter.name}</strong> · Week {chapterWeek} of {chapterLength} ·{' '}
              {chapterLength - chapterWeek} left
            </span>
          </span>
        )}
        <nav>
          <Link to="/about">About</Link>
          <button type="button" className="link-button" onClick={logOut}>Log out</button>
        </nav>
      </header>

      {error && <p className="home-error" role="alert">{error}</p>}

      <div className="home-grid">
        <aside className="profile">
          {profile.avatar_url ? (
            <img className="profile-photo" src={profile.avatar_url} alt="Your photo" />
          ) : (
            <svg className="profile-photo" viewBox="0 0 78 78" aria-hidden="true">
              <path d="M32 29v8M45 29v8M27 43c5 11 19 11 24 0" />
            </svg>
          )}
          <h2>{nameOf(profile)}</h2>
          <ul>
            {profile.bio && <li><CapIcon />{profile.bio}</li>}
            {profile.location && <li className="pin"><PinIcon />{profile.location}</li>}
            <li><CalendarIcon />User since {new Date(profile.created_at).getFullYear()}</li>
          </ul>
          <Link className="chapter-goals" to="/chapter">
            Chapter goals <span aria-hidden="true">→</span>
          </Link>
        </aside>

        <Log entries={entries} chapters={chapters} />

        <section className="card">
          <h2>Friends this week</h2>
          <p className="muted">{friendsNote}</p>
          {friendEntries.length > 0 && <Link className="see-all" to="/friends">See all →</Link>}

          <ul className="friends">
            {friendEntries.slice(0, 4).map((entry) => (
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

          <InviteLink username={profile.username} />
        </section>

        <Stats entries={entries} />
      </div>

      {openEntry && (
        <FriendEntry key={openEntry.id} entry={openEntry} onClose={() => setOpenEntry(null)} />
      )}
    </div>
  )
}