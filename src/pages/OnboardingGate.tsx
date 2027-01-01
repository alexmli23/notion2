import { useEffect, useState } from 'react'
import { Navigate, Outlet } from 'react-router'
import { supabase } from '../lib/supabase'
import { requestInviter } from '../lib/invites'
import { FINISHED, type OnboardingContext, type Profile } from '../lib/onboarding'

// Wraps the walkthrough: loads the profile, and sends people home once they've finished
export default function OnboardingGate() {
  const [profile, setProfile] = useState<Profile | null>(null)
  const [status, setStatus] = useState<'loading' | 'ready' | 'signedOut' | 'failed'>('loading')

  useEffect(() => {
    let stale = false

    async function load() {
      const { data: auth } = await supabase.auth.getSession()
      if (stale) return
      if (!auth.session) {
        setStatus('signedOut')
        return
      }

      const { data, error } = await supabase
        .from('profiles')
        .select('id, username, time_zone, onboarding_step')
        .eq('id', auth.session.user.id)
        .maybeSingle()
      if (stale) return

      if (error) {
        console.error(error)
        setStatus('failed')
      } else if (!data) {
        // Still logged in as an account that has been deleted
        await supabase.auth.signOut({ scope: 'local' })
        if (!stale) setStatus('signedOut')
      } else {
        setProfile(data as Profile)
        setStatus('ready')
      }
    }

    load()
    return () => {
      stale = true
    }
  }, [])

  if (status === 'signedOut') return <Navigate to="/login" replace />
  if (status === 'failed') {
    return <p style={{ padding: 24 }}>We couldn't load your profile. Refresh to try again.</p>
  }
  if (!profile) return null

  if (profile.onboarding_step >= FINISHED) return <Navigate to="/" replace />

  const finish: OnboardingContext['finish'] = async () => {
    const invite = await requestInviter(profile.id)
    const { error } = await supabase
      .from('profiles')
      .update({ onboarding_step: FINISHED })
      .eq('id', profile.id)
    return { error: error?.message ?? '', invite }
  }

  return <Outlet context={{ profile, finish } satisfies OnboardingContext} />
}