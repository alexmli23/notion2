import { useEffect, useRef, useState } from 'react'
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router'
import { supabase } from '../lib/supabase'
import {
  ENTRY_COLUMNS,
  type Entry,
  type Goal,
} from '../lib/entries'
import { invitePath, type InviteResult } from '../lib/invites'
import { STEP_PATHS, canPlanNext, toSunday, todayIn } from '../lib/onboarding'
import { saveResult } from '../lib/results'
import { savesSettled } from '../lib/saves'
import { markInDraft, weekDraftKey } from '../lib/weekDraft'
import { chapterProgress } from '../lib/weeks'
import ChapterLink from './ChapterLink'
import CopyWeek from './CopyWeek'
import FriendCircles from './FriendCircles'
import FriendEntry from './FriendEntry'
import Log from './Log'
import PastWeek from './PastWeek'
import ThisWeek from './ThisWeek'
import TopCard from './TopCard'
import { CrossIcon } from './icons'
import './Home.css'
import './Entry.css'

type Profile = {
  username: string
  id: string
  time_zone: string
}
type Chapter = { id: string; name: string; start_date: string; end_date: string }
type Friendship = {
  requester_id: string
  addressee_id: string
  status: 'pending' | 'accepted'
}
type HomeData = {
  profile: Profile
  today: string
  sunday: string
  chapters: Chapter[]
  entries: Entry[]
  next: Entry | undefined // next week, if it's been planned early
  reflection: string // on this week, if it's posted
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
      'id, username, time_zone, onboarding_step',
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

  await savesSettled()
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
      .select('requester_id, addressee_id, status'),
  ])
  const failed = chapters.error || entries.error || friendEntries.error || friendships.error
  if (failed) throw failed

  // Next week stays out of the way until it starts
  const all = entries.data as unknown as Entry[]
  const started = all.filter((entry) => entry.week_start <= sunday)
  const latest = started[0] as Entry | undefined
  let reflection = ''
  if (latest?.week_start === sunday) {
    const { data, error } = await supabase
      .from('entry_reflections')
      .select('text')
      .eq('entry_id', latest.id)
      .maybeSingle()
    if (error) throw error
    reflection = data?.text ?? ''
  }

  return {
    profile: me as Profile,
    today,
    sunday,
    chapters: chapters.data as Chapter[],
    entries: started,
    next: all.find((entry) => entry.week_start > sunday),
    reflection,
    friendEntries: friendEntries.data as unknown as Entry[],
    friendships: friendships.data as unknown as Friendship[],
  }
}

export default function Home() {
  const [data, setData] = useState<HomeData | null>(null)
  const [redirect, setRedirect] = useState('')
  const [error, setError] = useState('')
  const [reloads, setReloads] = useState(0)
  const location = useLocation()
  const navigate = useNavigate()
  const [params] = useSearchParams()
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

  const { profile, today, sunday, chapters, entries, next, reflection, friendEntries, friendships } = data
  const posted = entries.some((entry) => entry.week_start === sunday)
  const latest = entries[0] as Entry | undefined
  const pastWeek = entries.find((entry) => entry.id === params.get('week'))
  const saved = location.state?.weekSaved // the Sunday of the week just posted
  const justSaved = posted && saved === sunday
  const invite = location.state?.invite as InviteResult | null | undefined // right after signing up
  const hasFriends = friendships.some((f) => f.status === 'accepted')
  const requests = friendships.filter(
    (f) => f.status === 'pending' && f.addressee_id === profile.id,
  ).length

  const chapter = chapters.find((c) => c.start_date <= today && c.end_date >= today)
  const progress = chapter ? chapterProgress(chapter, today) : null

  return (
    <main className="home front">
      <h1 className="sr-only">Home</h1>
      {/* The top bar has no room for this on a phone */}
      <ChapterLink className="front-chapter" progress={progress} />

      {error && <p className="home-error" role="alert">{error}</p>}

      {justSaved && latest && (
        <section className="saved-banner" role="status">
          <span>
            {entries.length === 1 ? (
              <>
                <strong>Your first week is posted ✓</strong> Come back on Sunday to look back and plan
                the next one.
              </>
            ) : (
              <>
                <strong>Week saved ✓</strong> “{latest.title}” is posted. Take your goals with you for
                the week.
              </>
            )}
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

      {next && saved === next.week_start && (
        <section className="saved-banner" role="status">
          <span>
            <strong>Next week saved ✓</strong> “{next.title}” will show up here on Sunday.
          </span>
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

      {posted && latest ? (
        <ThisWeek
          key={latest.id}
          entry={latest}
          reflection={reflection}
          onSaved={(saved) =>
            setData((d) =>
              d && { ...d, entries: d.entries.map((e) => (e.id === saved.id ? saved : e)) },
            )
          }
        />
      ) : (
        <TopCard entry={latest} sunday={sunday} onMark={mark} />
      )}

      <div className="front-lower">
        <Log
          entries={posted ? entries.slice(1) : entries}
          chapters={chapters}
          latestId={latest?.id}
          today={today}
          next={posted ? next : undefined}
          canPlanNext={posted && canPlanNext(today)}
        />

        <section>
          <div className="front-head">
            <h2>Friends this week</h2>
            <Link className="see-all friends-link" to="/friends">
              {requests > 0
                ? `${requests} friend ${requests === 1 ? 'request' : 'requests'} →`
                : hasFriends
                  ? 'All friends →'
                  : 'Add friends →'}
            </Link>
          </div>

          {/* The button above is enough for someone new */}
          {!latest && <p className="muted">Your friends’ weeks open once you post yours.</p>}
          {invite && (
            <p className="muted invited-by" role="status">
              {invite.state === 'sent' && `We asked @${invite.inviter} to be friends.`}
              {invite.state === 'friends' && `You and @${invite.inviter} are friends.`}
              {invite.state === 'failed' && (
                <>
                  We couldn't send @{invite.inviter} a friend request.{' '}
                  <Link className="see-all" to={invitePath(invite.inviter)}>Try again</Link>
                </>
              )}
            </p>
          )}

          {!posted && latest && (
            <div className="friends-lock">
              <div className="lock-blur" aria-hidden="true"><span /><span /><span /><span /></div>
              <strong>Post your week to see what your friends are up to.</strong>
              <Link className="add-button" to="/week/new">Start this week's entry →</Link>
            </div>
          )}
          {posted && friendEntries.length === 0 && (
            <p className="muted">
              {hasFriends
                ? 'None of your friends have posted this week yet.'
                : 'No friends yet.'}
            </p>
          )}

          {posted && friendEntries.length > 0 && (
            <FriendCircles entries={friendEntries} userId={profile.id} onOpen={setOpenEntry} />
          )}
        </section>
      </div>

      {pastWeek && (
        <PastWeek
          key={pastWeek.id}
          entry={pastWeek}
          latestId={latest?.id}
          today={today}
          onClose={() => {
            // Opened from the Log: go back, so Back doesn't open it again later
            if (location.state?.openedHere) navigate(-1)
            else navigate('/', { replace: true, state: location.state })
          }}
        />
      )}
      {openEntry && (
        <FriendEntry key={openEntry.id} entry={openEntry} onClose={() => setOpenEntry(null)} />
      )}
    </main>
  )
}