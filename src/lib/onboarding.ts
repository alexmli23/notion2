import { useOutletContext } from 'react-router'
import { supabase } from './supabase'

export type Profile = {
  id: string
  username: string
  display_name: string | null
  bio: string | null
  location: string | null
  avatar_url: string | null
  time_zone: string
  onboarding_step: number
}

export type OnboardingContext = {
  profile: Profile
  /** Saves profile changes and unlocks nextStep. Returns an error message, or ''. */
  saveStep: (nextStep: number, changes?: Partial<Profile>) => Promise<string>
}

export const useOnboarding = () => useOutletContext<OnboardingContext>()

export const STEP_PATHS: Record<number, string> = {
  2: '/onboarding/how-it-works',
  3: '/onboarding/profile',
  4: '/onboarding/chapter',
  5: '/onboarding/first-week',
}

/** Where to send someone after login: their first unfinished step, or home. */
export async function getStartPath(userId: string): Promise<string> {
  const { data } = await supabase
    .from('profiles')
    .select('onboarding_step')
    .eq('id', userId)
    .maybeSingle()
  return (data && STEP_PATHS[data.onboarding_step]) || '/'
}

// Dates are YYYY-MM-DD strings, handled in UTC so they never shift by a day

/** Today's date in the user's own time zone. */
export const todayIn = (timeZone: string) =>
  new Date().toLocaleDateString('sv-SE', { timeZone })

/** 0 is Sunday, 6 is Saturday. */
export const dayOfWeek = (date: string) => new Date(`${date}T00:00:00Z`).getUTCDay()

function addDays(date: string, days: number) {
  const d = new Date(`${date}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

export const toSunday = (date: string) => addDays(date, -dayOfWeek(date))
export const toSaturday = (date: string) => addDays(date, 6 - dayOfWeek(date))