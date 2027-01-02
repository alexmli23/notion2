import { useEffect, useState } from 'react'
import { Link, Navigate, useParams } from 'react-router'
import { supabase } from '../lib/supabase'
import {
  answerInvite,
  forgetInvite,
  loadInvite,
  rememberInvite,
  type FriendState,
} from '../lib/invites'
import { getStartPath } from '../lib/onboarding'
import AuthPage from './AuthPage'

const FRIENDS_SEE =
  'Friends see your goals and weekly prompt answer. Your ✓, ✕ and reflection are only for you.'

type View = 'loading' | 'signedOut' | 'failed' | FriendState

// What someone sees when they open a friend's link, with or without an account
export default function Invite() {
  const username = (useParams().username ?? '').toLowerCase()
  const [view, setView] = useState<View>('loading')
  const [ownId, setOwnId] = useState('')
  const [redirect, setRedirect] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let stale = false
    async function load() {
      const { data: auth } = await supabase.auth.getSession()
      if (stale) return
      if (!auth.session) {
        rememberInvite(username)
        setView('signedOut')
        return
      }
      const id = auth.session.user.id
      const start = await getStartPath(id)
      if (stale) return
      if (start !== '/') {
        // Still signing up. The request goes out when they finish.
        rememberInvite(username)
        setRedirect(start)
        return
      }
      const { state } = await loadInvite(id, username)
      if (stale) return
      forgetInvite()
      setOwnId(id)
      setView(state)
    }
    load().catch((err) => {
      console.error(err)
      if (!stale) setView('failed')
    })
    return () => {
      stale = true
    }
  }, [username])

  async function answer() {
    setBusy(true)
    setError('')
    try {
      setView(await answerInvite(ownId, username))
    } catch (err) {
      console.error(err)
      setError("We couldn't do that. Try again.")
    }
    setBusy(false)
  }

  if (redirect) return <Navigate to={redirect} replace />
  if (view === 'loading') return null

  const name = `@${username}`
  const text: Record<Exclude<View, 'loading'>, [title: string, body: string]> = {
    signedOut: [
      `${name} invited you to Trellis`,
      "Plan a few goals each week and see your friends' weeks once you've posted your own.",
    ],
    none: [`Add ${name} as a friend?`, FRIENDS_SEE],
    received: [`${name} wants to be friends`, FRIENDS_SEE],
    sent: ['Request sent', `You'll be friends once ${name} accepts it on their Friends page.`],
    friends: [`You and ${name} are friends`, "You'll see each other's weeks once you've both posted."],
    self: ['This is your invite link', 'Send it to a friend. When they open it, they can add you.'],
    missing: ["We couldn't find that person", `Nobody on Trellis is called ${name}. Ask your friend to copy the link again.`],
    failed: ["We couldn't open this invite", 'Refresh the page to try again.'],
  }
  const [title, body] = text[view]

  return (
    <AuthPage about={view === 'signedOut'} title={title}>
      <p className="box-note">{body}</p>
      {error && <p className="form-error" role="alert">{error}</p>}
      {view === 'signedOut' ? (
        <>
          <Link className="button-link" to="/signup">Create an account</Link>
          <p className="box-foot">Have an account? <Link to="/login">Log in</Link></p>
        </>
      ) : (
        <>
          {(view === 'none' || view === 'received') && (
            <button type="button" disabled={busy} onClick={answer}>
              {view === 'none' ? 'Send friend request' : 'Accept'}
            </button>
          )}
          <p className="box-foot"><Link to="/">Go to home</Link></p>
        </>
      )}
    </AuthPage>
  )
}
