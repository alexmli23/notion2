import { useEffect, useState } from 'react'
import { Link, Outlet, useLocation, useNavigate } from 'react-router'
import { supabase } from '../lib/supabase'
import { todayIn } from '../lib/onboarding'
import { clearWeekDrafts } from '../lib/weekDraft'
import { chapterProgress, formatDate, type ChapterProgress } from '../lib/weeks'
import Branch from './Branch'
import ChapterLink from './ChapterLink'
import type { LayoutContext } from '../lib/layout'
import Logo from './Logo'
import Notifications from './Notifications'
import UserMenu, { type MenuProfile } from './UserMenu'
import './Layout.css'

type Account = { id: string; profile: MenuProfile; today: string; progress: ChapterProgress | null }

async function loadAccount(): Promise<Account | null> {
  const { data: auth } = await supabase.auth.getSession()
  if (!auth.session) return null
  const id = auth.session.user.id
  const { data: profile } = await supabase
    .from('profiles')
    .select('username, avatar_url, time_zone, created_at')
    .eq('id', id)
    .maybeSingle()
  if (!profile) return null
  const today = todayIn(profile.time_zone)
  const { data: chapter } = await supabase
    .from('chapters')
    .select('name, start_date, end_date')
    .eq('user_id', id)
    .lte('start_date', today)
    .gte('end_date', today)
    .order('start_date', { ascending: false })
    .limit(1)
    .maybeSingle()
  return { id, profile, today, progress: chapter && chapterProgress(chapter, today) }
}

// The bar at the top of every page once you're in. Pages handle their own redirects.
export default function Layout() {
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [reloads, setReloads] = useState(0)
  const [account, setAccount] = useState<Account | null>(null)
  const [loaded, setLoaded] = useState(false)

  // Reloads as you move around, so a new chapter shows up in the menu
  useEffect(() => {
    let stale = false
    loadAccount()
      .then((result) => {
        if (stale) return
        setAccount(result)
        setLoaded(true)
      })
      .catch(console.error)
    return () => {
      stale = true
    }
  }, [pathname, reloads])

  async function logOut() {
    await supabase.auth.signOut({ scope: 'local' })
    if (account) clearWeekDrafts(account.id) // they're private, and someone else may use this browser next
    navigate('/login')
  }

  return (
    <>
      <header className="site-bar">
        <div>
          <Link className="site-home" to="/" title="Home"><Logo /> Trellis</Link>
          {account && (
            <>
              <time className="site-date" dateTime={account.today}>
                {formatDate(account.today, { weekday: 'short', month: 'short', day: 'numeric' })}
              </time>
              <Branch progress={account.progress} lively={pathname === '/'} />
              <ChapterLink className="site-chapter" progress={account.progress} />
            </>
          )}
          {account && (
            <>
              <Notifications key={account.id} userId={account.id} />
              <UserMenu
                profile={account.profile}
                hasChapter={account.progress !== null}
                onLogOut={logOut}
              />
            </>
          )}
          {/* About is the one page here that's open to everyone */}
          {loaded && !account && pathname === '/about' && (
            <nav className="site-join">
              <Link to="/login">Log in</Link>
              <Link to="/signup">Create an account</Link>
            </nav>
          )}
        </div>
      </header>
      <Outlet context={{ refreshMenu: () => setReloads((n) => n + 1) } satisfies LayoutContext} />
    </>
  )
}
