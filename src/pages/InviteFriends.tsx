import { useEffect, useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router'
import { supabase } from '../lib/supabase'
import { invitePath } from '../lib/invites'
import { STEP_PATHS } from '../lib/onboarding'
import InviteLink from './InviteLink'
import OnboardingLayout from './OnboardingLayout'

// The last signup step. Saving the first week already finished onboarding,
// so this sits outside OnboardingGate and leaving early loses nothing.
export default function InviteFriends() {
  const navigate = useNavigate()
  const invite = useLocation().state as { inviter: string; sent: boolean } | null
  const [username, setUsername] = useState('')
  const [redirect, setRedirect] = useState('')

  useEffect(() => {
    let stale = false
    async function load() {
      const { data: auth } = await supabase.auth.getSession()
      if (stale) return
      if (!auth.session) return setRedirect('/login')
      const { data, error } = await supabase
        .from('profiles')
        .select('username, onboarding_step')
        .eq('id', auth.session.user.id)
        .maybeSingle()
      if (stale) return
      if (error) console.error(error)
      if (!data) return setRedirect('/')
      if (STEP_PATHS[data.onboarding_step]) return setRedirect(STEP_PATHS[data.onboarding_step])
      setUsername(data.username)
    }
    load()
    return () => {
      stale = true
    }
  }, [])

  if (redirect) return <Navigate to={redirect} replace />
  if (!username) return null

  return (
    <OnboardingLayout step={6} title="Bring a few friends">
      <p className="onboarding-text">
        Friends see your goals and prompt answers, never how your week went. Send them your link.
      </p>
      <InviteLink username={username} />
      <p className="all-set">
        <strong>You're all set.</strong>
        Your first week is planned. Come back next week to review it and plan the next one.
        {invite?.sent && ` We asked @${invite.inviter} to be friends.`}
      </p>
      {invite && !invite.sent && (
        <p className="onboarding-text invite-error" role="alert">
          We couldn't send @{invite.inviter} a friend request.{' '}
          <Link to={invitePath(invite.inviter)}>Try again</Link>
        </p>
      )}
      <div className="onboarding-actions">
        <div className="onboarding-next">
          <button type="button" onClick={() => navigate('/', { replace: true })}>
            Go to my profile →
          </button>
        </div>
      </div>
    </OnboardingLayout>
  )
}
