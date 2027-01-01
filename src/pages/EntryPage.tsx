import { useEffect, useState } from 'react'
import { Link, Navigate, useLocation, useParams } from 'react-router'
import { supabase } from '../lib/supabase'
import { ENTRY_COLUMNS, rateLevel, rateOf, type Entry, type Person, type Target } from '../lib/entries'
import { todayIn, weekOver } from '../lib/onboarding'
import { weekRange, weeksBetween } from '../lib/weeks'
import { savesSettled } from '../lib/saves'
import { useEntryDraft } from '../lib/useEntryDraft'
import Avatar from './Avatar'
import CopyWeek from './CopyWeek'
import EntryEditor from './EntryEditor'
import RateFooter from './RateFooter'
import './Home.css'
import './Entry.css'

type Neighbor = { id: string; title: string; week_start: string }
type Reaction = {
  id: string
  target: Target
  goal_id: string | null
  user: Person
}
type Comment = Reaction & { text: string; reply_to: string | null }
type PageData = {
  entry: Entry
  reflection: string
  previous: Neighbor | null
  next: Neighbor | null
  kudos: Reaction[]
  comments: Comment[]
  over: boolean // the week has ended, so it gets a rate
}

const COMMENT_COLUMNS = 'id, target, goal_id, text, reply_to, user:profiles(username, avatar_url)'

async function loadEntry(id: string): Promise<PageData | 'signedOut' | 'missing'> {
  const { data: auth } = await supabase.auth.getSession()
  if (!auth.session) return 'signedOut'
  const userId = auth.session.user.id
  await savesSettled()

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

  const [reflection, previous, next, kudos, comments, me] = await Promise.all([
    supabase.from('entry_reflections').select('text').eq('entry_id', id).maybeSingle(),
    posted()
      .lt('week_start', entry.week_start)
      .order('week_start', { ascending: false })
      .limit(1)
      .maybeSingle(),
    posted().gt('week_start', entry.week_start).order('week_start').limit(1).maybeSingle(),
    supabase
      .from('kudos')
      .select('id, target, goal_id, user:profiles(username, avatar_url)')
      .eq('entry_id', id)
      .order('created_at'),
    supabase
      .from('comments')
      .select(COMMENT_COLUMNS)
      .eq('entry_id', id)
      .order('created_at'),
    supabase.from('profiles').select('time_zone').eq('id', userId).single(),
  ])
  const failed =
    reflection.error || previous.error || next.error || kudos.error || comments.error || me.error
  if (failed) throw failed

  return {
    entry,
    over: weekOver(entry.week_start, todayIn(me.data.time_zone)),
    reflection: reflection.data?.text ?? '',
    previous: previous.data,
    next: next.data,
    kudos: kudos.data as unknown as PageData['kudos'],
    comments: comments.data as unknown as PageData['comments'],
  }
}

const listFormat = new Intl.ListFormat('en-GB', { type: 'conjunction' })

function FromFriends({
  entry,
  kudos,
  comments: loaded,
}: Pick<PageData, 'entry' | 'kudos' | 'comments'>) {
  const [comments, setComments] = useState(loaded)
  const [replyingTo, setReplyingTo] = useState('')
  const [removing, setRemoving] = useState('') // the reply being confirmed
  const [reply, setReply] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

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

  async function sendReply(to: Comment) {
    if (busy || !reply.trim()) return
    setBusy(true)
    setError('')
    const { data, error: failed } = await supabase
      .from('comments')
      .insert({
        entry_id: entry.id,
        target: to.target,
        goal_id: to.goal_id,
        reply_to: to.id,
        text: reply.trim(),
      })
      .select(COMMENT_COLUMNS)
      .single()
    setBusy(false)
    if (failed) return setError(`We couldn't send that. ${failed.message}`)
    setComments((all) => [...all, data as unknown as Comment])
    setReply('')
    setReplyingTo('')
  }

  async function remove(id: string) {
    if (busy) return
    setBusy(true)
    setError('')
    const { error: failed } = await supabase.from('comments').delete().eq('id', id)
    setBusy(false)
    if (failed) return setError(`We couldn't delete that. ${failed.message}`)
    setComments((all) => all.filter((c) => c.id !== id))
    setRemoving('')
  }

  // You can only delete what you wrote, which on your own week is your replies
  function replyButtons(id: string) {
    return removing === id ? (
      <div className="comment-actions">
        Delete this reply?
        <button type="button" className="link-button" onClick={() => setRemoving('')}>Keep</button>
        <button type="button" className="link-button danger" onClick={() => remove(id)}>Delete</button>
      </div>
    ) : (
      <div className="comment-actions">
        <button
          type="button"
          className="link-button"
          aria-label="Delete your reply"
          onClick={() => setRemoving(id)}
        >
          Delete
        </button>
      </div>
    )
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
      {error && <p className="entry-error" role="alert">{error}</p>}
      {comments.filter((c) => !c.reply_to).map((comment) => (
        <div key={comment.id} className="friend-comment">
          <p>On {about(comment)}</p>
          <div className="comment-by">
            <Avatar person={comment.user} />
            <p><strong>{comment.user.username}</strong> {comment.text}</p>
          </div>
          <div className="comment-actions">
            <button
              type="button"
              className="link-button"
              aria-label={`Reply to ${comment.user.username}`}
              onClick={() => {
                setReplyingTo(replyingTo === comment.id ? '' : comment.id)
                setReply('')
              }}
            >
              Reply
            </button>
          </div>
          {comments.filter((c) => c.reply_to === comment.id).map((answer) => (
            <div key={answer.id} className="comment-reply">
              <span><strong>You</strong> {answer.text}</span>
              {replyButtons(answer.id)}
            </div>
          ))}
          {replyingTo === comment.id && (
            <form
              className="thread-new"
              onSubmit={(e) => {
                e.preventDefault()
                sendReply(comment)
              }}
            >
              <input
                autoFocus
                aria-label={`Your reply to ${comment.user.username}`}
                placeholder="Write a reply..."
                maxLength={500}
                value={reply}
                onChange={(e) => setReply(e.target.value)}
              />
              <button type="submit" className="accept" disabled={busy}>Reply</button>
            </form>
          )}
        </div>
      ))}
      {kudos.length + comments.length === 0 && (
        <p className="friends-empty">No kudos or comments yet.</p>
      )}
    </section>
  )
}

function EntryForm({ data }: { data: PageData }) {
  const { entry, previous, next, kudos, comments } = data
  const week = useEntryDraft(entry, data.reflection)
  const { draft, shown, status, error, edit } = week
  const rate = data.over ? rateOf(shown) : null

  return (
    <main className="home entry-page">
      <div className="entry-top">
        <div className="top-title">
          <div className="entry-title">
            <h1>
              <input
                className="quiet-input"
                aria-label="Week name"
                spellCheck={false}
                maxLength={80}
                value={draft.title}
                onChange={(e) => edit({ title: e.target.value })}
              />
            </h1>
            {rate !== null && <span className={`rate ${rateLevel(rate)}`}>{rate}%</span>}
          </div>
          <p className="entry-meta">
            {weekRange(entry.week_start)} ·{' '}
            {entry.chapter ? (
              <Link to={`/chapter?id=${entry.chapter.id}`}>
                {entry.chapter.name}, Week {weeksBetween(entry.chapter.start_date, entry.week_start) + 1}
              </Link>
            ) : (
              'No chapter'
            )}
          </p>
        </div>
        <div className="entry-buttons">
          <span className="save-status" role="status">
            {status === 'saved' ? 'Saved' : status === 'saving' ? 'Saving…' : 'Not saved yet'}
          </span>
          <CopyWeek entry={shown} textLabel="Copy week" results />
        </div>
      </div>

      {error && <p className="entry-error" role="alert">{error}</p>}

      <div className="entry-grid">
        <section className="card">
          <div className="card-head">
            <h2>This week's goals</h2>
          </div>
          <EntryEditor week={week} className="entry-goals" notes />
          <RateFooter over={data.over} results={draft.goals.filter((g) => g.text.trim()).map((g) => g.completed)} />
        </section>

        <div className="entry-side">
          <section className="card">
            <h2><label htmlFor="reflection">Reflection</label></h2>
            <textarea
              id="reflection"
              className="reflection"
              rows={6}
              maxLength={5000}
              placeholder={data.over ? 'How did the week go?' : undefined}
              value={draft.reflection}
              onChange={(e) => edit({ reflection: e.target.value })}
            />
          </section>

          {entry.prompt && (
            <section className="prompt-card">
              <h2 className="section-label"><label htmlFor="answer">Weekly prompt</label></h2>
              <p className="prompt-question">{entry.prompt.question}</p>
              <textarea
                id="answer"
                rows={4}
                maxLength={2000}
                placeholder="Start writing..."
                value={draft.answer}
                onChange={(e) => edit({ answer: e.target.value })}
              />
            </section>
          )}

          <FromFriends entry={shown} kudos={kudos} comments={comments} />
        </div>
      </div>

      {(previous || next) && (
        <nav className="neighbors" aria-label="Other weeks">
          <span>{previous && <Link to={`/entry/${previous.id}`}>← {previous.title}</Link>}</span>
          <span>{next && <Link to={`/entry/${next.id}`}>{next.title} →</Link>}</span>
        </nav>
      )}
    </main>
  )
}

function EntryView({ id }: { id: string }) {
  const [data, setData] = useState<PageData | null>(null)
  const [problem, setProblem] = useState<'' | 'signedOut' | 'missing' | 'failed'>('')

  useEffect(() => {
    let stale = false
    loadEntry(id)
      .then((result) => {
        if (stale) return
        if (typeof result === 'string') setProblem(result)
        else setData(result)
      })
      .catch((err) => {
        console.error(err)
        if (!stale) setProblem('failed')
      })
    return () => {
      stale = true
    }
  }, [id])

  if (problem === 'signedOut') return <Navigate to="/login" replace />
  if (problem) {
    return (
      <main className="home entry-page">
        <p className="entry-error" role="alert">
          {problem === 'missing'
            ? "We couldn't find this entry."
            : "We couldn't load this entry. Refresh to try again."}
        </p>
      </main>
    )
  }
  return data && <EntryForm data={data} />
}

export default function EntryPage() {
  const { id = '' } = useParams()
  const { key } = useLocation() // opening a notification for this same week reloads it
  return <EntryView key={`${id} ${key}`} id={id} />
}