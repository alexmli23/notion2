import { useEffect, useRef, useState } from 'react'
import { supabase } from '../lib/supabase'
import { SECTIONS, goalsIn, type Entry, type Target } from '../lib/entries'
import { formatDate } from '../lib/weeks'
import Avatar from './Avatar'
import './Entry.css'

type Reaction = { id: string; target: Target; goal_id: string | null }
type Comment = Reaction & { text: string; reply_to: string | null }

const keyOf = (target: Target, goalId: string | null) => goalId ?? target

// A friend's week in a pop-up. The kudos and comments here are your own,
// plus your friend's replies to you.
export default function FriendEntry({ entry, onClose }: { entry: Entry; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  const [kudos, setKudos] = useState<Reaction[]>([])
  const [comments, setComments] = useState<Comment[]>([])
  const [openKey, setOpenKey] = useState('')
  const [draft, setDraft] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const friend = entry.author.username

  useEffect(() => {
    const dialog = ref.current
    if (dialog && !dialog.open) dialog.showModal()
  }, [])

  useEffect(() => {
    let stale = false
    async function load() {
      const [k, c] = await Promise.all([
        supabase.from('kudos').select('id, target, goal_id').eq('entry_id', entry.id),
        supabase
          .from('comments')
          .select('id, target, goal_id, text, reply_to')
          .eq('entry_id', entry.id)
          .order('created_at'),
      ])
      if (stale) return
      if (k.error || c.error) {
        console.error(k.error ?? c.error)
        setError("We couldn't load your kudos and comments.")
        return
      }
      setKudos(k.data as Reaction[])
      setComments(c.data as Comment[])
    }
    load()
    return () => {
      stale = true
    }
  }, [entry.id])

  async function toggleKudos(target: Target, goalId: string | null) {
    if (busy) return
    setBusy(true)
    setError('')
    const given = kudos.find((k) => keyOf(k.target, k.goal_id) === keyOf(target, goalId))
    if (given) {
      const { error: failed } = await supabase.from('kudos').delete().eq('id', given.id)
      if (failed) setError(failed.message)
      else setKudos((all) => all.filter((k) => k.id !== given.id))
    } else {
      const { data, error: failed } = await supabase
        .from('kudos')
        .insert({ entry_id: entry.id, target, goal_id: goalId })
        .select('id, target, goal_id')
        .single()
      if (failed) setError(failed.message)
      else setKudos((all) => [...all, data as Reaction])
    }
    setBusy(false)
  }

  async function postComment(target: Target, goalId: string | null) {
    if (busy || !draft.trim()) return
    setBusy(true)
    setError('')
    const { data, error: failed } = await supabase
      .from('comments')
      .insert({ entry_id: entry.id, target, goal_id: goalId, text: draft.trim() })
      .select('id, target, goal_id, text, reply_to')
      .single()
    if (failed) {
      setError(failed.message)
    } else {
      setComments((all) => [...all, data as Comment])
      setDraft('')
    }
    setBusy(false)
  }

  async function deleteComment(id: string) {
    setError('')
    const { error: failed } = await supabase.from('comments').delete().eq('id', id)
    if (failed) setError(failed.message)
    else setComments((all) => all.filter((c) => c.id !== id && c.reply_to !== id))
  }

  function actions(target: Target, goalId: string | null, about: string) {
    const key = keyOf(target, goalId)
    const given = kudos.some((k) => keyOf(k.target, k.goal_id) === key)
    const count = comments.filter((c) => keyOf(c.target, c.goal_id) === key).length
    return (
      <div className="reactions">
        <button
          type="button"
          className={given ? 'given' : undefined}
          aria-pressed={given}
          aria-label={`Kudos for ${about}`}
          onClick={() => toggleKudos(target, goalId)}
        >
          <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 20S3 14.500 3 8.500A4.700 4.700 0 0 1 12 6.500a4.700 4.700 0 0 1 9 2C21 14.500 12 20 12 20z" />
          </svg>
        </button>
        <button
          type="button"
          aria-expanded={openKey === key}
          aria-label={`Comments on ${about}: ${count}`}
          onClick={() => {
            setOpenKey(openKey === key ? '' : key)
            setDraft('')
          }}
        >
          <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M3 4h18v13H8l-5 4z" />
          </svg>
          {count > 0 && count}
        </button>
      </div>
    )
  }

  function thread(target: Target, goalId: string | null) {
    const key = keyOf(target, goalId)
    if (openKey !== key) return null
    return (
      <form
        className="thread"
        onSubmit={(e) => {
          e.preventDefault()
          postComment(target, goalId)
        }}
      >
        {comments
          .filter((c) => !c.reply_to && keyOf(c.target, c.goal_id) === key)
          .map((comment) => (
            <div key={comment.id}>
              <div className="thread-comment">
                <span>{comment.text}</span>
                <button type="button" className="link-button" onClick={() => deleteComment(comment.id)}>
                  Delete
                </button>
              </div>
              {comments.filter((c) => c.reply_to === comment.id).map((reply) => (
                <div key={reply.id} className="comment-reply comment-by">
                  <Avatar person={entry.author} />
                  <p><strong>{friend}</strong> {reply.text}</p>
                </div>
              ))}
            </div>
          ))}
        <div className="thread-new">
          <input
            autoFocus
            aria-label="Add a comment"
            placeholder="Add a comment..."
            maxLength={500}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
          />
          <button type="submit" className="accept" disabled={busy}>Post</button>
        </div>
      </form>
    )
  }

  return (
    <dialog
      ref={ref}
      className="entry-dialog"
      aria-labelledby="friend-entry-title"
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && ref.current?.close()}
    >
      <div className="friend-head">
        <Avatar person={entry.author} />
        <div className="friend-title">
          <h2 id="friend-entry-title">{entry.title}</h2>
          <p className="muted">
            {friend} · week of {formatDate(entry.week_start)}
          </p>
        </div>
        {actions('entry', null, 'this week')}
        <button
          type="button"
          className="friend-close"
          aria-label="Close"
          onClick={() => ref.current?.close()}
        >
          <svg className="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5 5 19" /></svg>
        </button>
      </div>

      <div className="friend-body">
        {thread('entry', null)}
        {error && <p className="entry-error" role="alert">{error}</p>}

        {SECTIONS.map((section) => {
          const goals = goalsIn(entry, section.id)
          if (goals.length === 0) return null
          return (
            <section key={section.id}>
              <h3 className="section-label">{section.name}</h3>
              <ul>
                {goals.map((goal) => (
                  <li key={goal.id}>
                    <div className="friend-goal">
                      <span>{goal.text}</span>
                      {actions('goal', goal.id, goal.text)}
                    </div>
                    {thread('goal', goal.id)}
                  </li>
                ))}
              </ul>
            </section>
          )
        })}

        {entry.prompt && entry.prompt_answer && (
          <section className="prompt-card">
            <div className="friend-goal">
              <h3 className="section-label">Weekly prompt</h3>
              {actions('prompt', null, 'the prompt answer')}
            </div>
            <p className="prompt-question">{entry.prompt.question}</p>
            <p>{entry.prompt_answer}</p>
            {thread('prompt', null)}
          </section>
        )}
      </div>
    </dialog>
  )
}