import { useEffect, useState } from 'react'
import { supabase } from './supabase'

export const USERNAME_PATTERN = /^[a-z0-9.]{3,20}$/ // keep in sync with the database check

export type Availability = 'available' | 'taken' | 'unknown'

export async function checkUsername(name: string): Promise<Availability> {
  const { data, error } = await supabase.rpc('username_available', { name })
  if (error) return 'unknown'
  return data ? 'available' : 'taken'
}

/** Checks a username once typing pauses. Null while checking, or if it isn't valid. */
export function useAvailability(username: string) {
  const [checked, setChecked] = useState<{ name: string; result: Availability } | null>(null)

  useEffect(() => {
    if (!USERNAME_PATTERN.test(username)) return
    let stale = false // ignores replies for older names
    const timer = setTimeout(async () => {
      const result = await checkUsername(username)
      if (!stale) setChecked({ name: username, result })
    }, 400)
    return () => {
      stale = true
      clearTimeout(timer)
    }
  }, [username])

  return {
    availability: checked?.name === username ? checked.result : null,
    setAvailability: (result: Availability) => setChecked({ name: username, result }),
  }
}
