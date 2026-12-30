import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { Navigate } from 'react-router'
import { supabase } from '../lib/supabase'
import { nameOf, type Person } from '../lib/entries'
import { STEP_PATHS } from '../lib/onboarding'
import Avatar from './Avatar'
import InviteLink from './InviteLink'
import './Home.css'
import './Entry.css'

type Friendship = {
  requester_id: string
  addressee_id: string
  status: 'pending' | 'accepted'
  requester: Person
  addressee: Person
}
type PageData = { userId: string; username: string; friendships: Friendship[] }

async function loadFriends(): Promise<PageData | string> {
  const { data: auth } = await supabase.auth.getSession()
  if (!auth.session) return '/login'
  const userId = auth.session.user.id
  const [me, friendships] = await Promise.all([
    supabase.from('profiles').select('username, onboarding_step').eq('id', userId).maybeSingle(),
    supabase.from('friendships').select(
      `requester_id, addressee_id, status,
       requester:profiles!friendships_requester_id_fkey(username, display_name, avatar_url),
       addressee:profiles!friendships_addressee_id_fkey(username, display_name, avatar_url)`,
    ),
  ])
  if (me.error || friendships.error) throw me.error ?? friendships.error
  if (!me.data) return '/login'
  if (STEP_PATHS[me.data.onboarding_step]) return STEP_PATHS[me.data.onboarding_step]
  return {
    userId,
    username: me.data.username,
    friendships: friendships.data as unknown as Friendship[],
  }
}

export default function Friends() {
  const [data, setData] = useState<PageData | null>(null)
  const [redirect, setRedirect] = useState('')
  const [error, setError] = useState('')
  const [removing, setRemoving] = useState('') // the friend being confirmed
  const [busy, setBusy] = useState(false)

  const load = useCallback(async (isStale: () => boolean = () => false) => {
    try {
      const result = await loadFriends()
      if (isStale()) return
      if (typeof result === 'string') setRedirect(result)
      else setData(result)
    } catch (err) {
      console.error(err)
      if (!isStale()) setError("We couldn't load your friends. Refresh to try again.")
    }
  }, [])

  // Loads now, and again when you come back to the tab, to pick up new requests
  useEffect(() => {
    let stale = false
    const onVisible = () => {
      if (document.visibilityState === 'visible') load(() => stale)
    }
    onVisible()
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      stale = true
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [load])

  async function answer(friendship: Friendship, action: 'accept' | 'remove') {
    if (busy) return
    setBusy(true)
    setError('')
    const table = supabase.from('friendships')
    const { error: failed } = await (action === 'accept'
      ? table.update({ status: 'accepted' })
      : table.delete()
    )
      .eq('requester_id', friendship.requester_id)
      .eq('addressee_id', friendship.addressee_id)
    if (failed) {
      console.error(failed)
      setError("We couldn't do that. Try again.")
    } else {
      setRemoving('')
      await load()
    }
    setBusy(false)
  }

  if (redirect) return <Navigate to={redirect} replace />

  const row = (person: Person, buttons: ReactNode) => (
    <li key={person.username}>
      <Avatar person={person} />
      <span className="friend-name">
        <strong>{nameOf(person)}</strong>
        <span className="muted">@{person.username}</span>
      </span>
      {buttons}
    </li>
  )

  const received = data?.friendships.filter(
    (f) => f.status === 'pending' && f.addressee_id === data.userId,
  )
  const sent = data?.friendships.filter(
    (f) => f.status === 'pending' && f.requester_id === data.userId,
  )
  const friends = data?.friendships.filter((f) => f.status === 'accepted')

  return (
    <main className="home entry-page settings friends-page">
      <div className="entry-top">
        <h1>Friends</h1>
        {data && <InviteLink username={data.username} hideLink />}
      </div>
      {error && <p className="entry-error" role="alert">{error}</p>}

      {received && received.length > 0 && (
        <section className="card">
          <h2>Requests</h2>
          <ul className="friend-list">
            {received.map((f) =>
              row(
                f.requester,
                <>
                  <button
                    type="button"
                    className="outline"
                    disabled={busy}
                    onClick={() => answer(f, 'remove')}
                  >
                    Decline
                  </button>
                  <button
                    type="button"
                    className="accept"
                    disabled={busy}
                    onClick={() => answer(f, 'accept')}
                  >
                    Accept
                  </button>
                </>,
              ),
            )}
          </ul>
        </section>
      )}

      {friends && data && (
        <section className="card">
          <h2>Your friends</h2>
          {friends.length === 0 && (
            <p className="muted">No friends yet. Copy your invite link and send it to someone.</p>
          )}
          <ul className="friend-list">
            {friends.map((f) => {
              const friend = f.requester_id === data.userId ? f.addressee : f.requester
              return row(
                friend,
                removing === friend.username ? (
                  <>
                    <button type="button" className="link-button" onClick={() => setRemoving('')}>
                      Keep
                    </button>
                    <button
                      type="button"
                      className="outline danger"
                      disabled={busy}
                      onClick={() => answer(f, 'remove')}
                    >
                      Remove friend
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    className="link-button"
                    aria-label={`Remove @${friend.username}`}
                    onClick={() => setRemoving(friend.username)}
                  >
                    Remove
                  </button>
                ),
              )
            })}
          </ul>
        </section>
      )}

      {sent && sent.length > 0 && (
        <section className="card">
          <h2>Waiting for an answer</h2>
          <ul className="friend-list">
            {sent.map((f) =>
              row(
                f.addressee,
                <button
                  type="button"
                  className="link-button"
                  disabled={busy}
                  onClick={() => answer(f, 'remove')}
                >
                  Cancel request
                </button>,
              ),
            )}
          </ul>
        </section>
      )}
    </main>
  )
}
