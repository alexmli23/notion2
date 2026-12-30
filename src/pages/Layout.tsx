import { useEffect, useState } from 'react'
import { Link, Outlet, useLocation, useNavigate } from 'react-router'
import { supabase } from '../lib/supabase'
import { todayIn } from '../lib/onboarding'
import UserMenu, { type MenuProfile } from './UserMenu'
import { HomeIcon } from './icons'
import './Layout.css'

type Account = { profile: MenuProfile; hasChapter: boolean }

async function loadAccount(): Promise<Account | null> {
  const { data: auth } = await supabase.auth.getSession()
  if (!auth.session) return null
  const id = auth.session.user.id
  const { data: profile } = await supabase
    .from('profiles')
    .select('username, display_name, avatar_url, bio, location, time_zone, created_at')
    .eq('id', id)
    .maybeSingle()
  if (!profile) return null
  const today = todayIn(profile.time_zone)
  const { data: chapter } = await supabase
    .from('chapters')
    .select('id')
    .eq('user_id', id)
    .lte('start_date', today)
    .gte('end_date', today)
    .limit(1)
    .maybeSingle()
  return { profile, hasChapter: Boolean(chapter) }
}

// The bar at the top of every page once you're in. Pages handle their own redirects.
export default function Layout() {
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [account, setAccount] = useState<Account | null>(null)

  // Reloads as you move around, so a new chapter shows up in the menu
  useEffect(() => {
    let stale = false
    loadAccount()
      .then((result) => {
        if (!stale) setAccount(result)
      })
      .catch(console.error)
    return () => {
      stale = true
    }
  }, [pathname])

  async function logOut() {
    await supabase.auth.signOut({ scope: 'local' })
    navigate('/login')
  }

  return (
    <>
      <header className="site-bar">
        <div>
          <Link className="site-home" to="/"><HomeIcon /> Home</Link>
          <span className="site-name">Trellis</span>
          {account && (
            <UserMenu profile={account.profile} hasChapter={account.hasChapter} onLogOut={logOut} />
          )}
        </div>
      </header>
      <Outlet />
    </>
  )
}
