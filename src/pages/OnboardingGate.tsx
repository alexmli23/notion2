import { useEffect, useState } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router'
import { supabase } from '../lib/supabase'
import { STEP_PATHS, type OnboardingContext, type Profile } from '../lib/onboarding'

// Wraps steps 2–5: loads the profile and keeps people on steps they've reached
export default function OnboardingGate() {
  const { pathname } = useLocation()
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
        .select('id, username, display_name, bio, location, avatar_url, time_zone, onboarding_step')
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

  const reached = profile.onboarding_step
  const current = Number(Object.keys(STEP_PATHS).find((s) => STEP_PATHS[Number(s)] === pathname))
  if (reached > 5) return <Navigate to="/" replace />
  if (current > reached) return <Navigate to={STEP_PATHS[reached]} replace />

  const saveStep: OnboardingContext['saveStep'] = async (nextStep, changes = {}) => {
    const update = { ...changes, onboarding_step: Math.max(reached, nextStep) }
    const { error } = await supabase.from('profiles').update(update).eq('id', profile.id)
    if (error) return error.message
    setProfile({ ...profile, ...update })
    return ''
  }

  return <Outlet context={{ profile, saveStep } satisfies OnboardingContext} />
}