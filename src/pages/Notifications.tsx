import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router'
import {
  lastSeen,
  loadNotifications,
  saveSeen,
  timeAgo,
  type Notification,
} from '../lib/notifications'
import { useDismiss } from '../lib/useDismiss'
import { BellIcon } from './icons'

const CHECK_EVERY = 60_000

// The bell in the top bar
export default function Notifications({ userId }: { userId: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const { pathname } = useLocation()
  const [items, setItems] = useState<Notification[] | null>(null)
  const [failed, setFailed] = useState(false)
  const [open, setOpen] = useState(false)
  const [seen, setSeen] = useState(() => lastSeen(userId))
  const [newSince, setNewSince] = useState(0) // what counts as new while the list is open

  useDismiss(ref, open, useCallback(() => setOpen(false), []))

  // Checks as you move around, when you come back to the tab, and every minute
  useEffect(() => {
    let stale = false
    const check = () => {
      if (document.visibilityState === 'hidden') return
      loadNotifications(userId)
        .then((loaded) => {
          if (stale) return
          setItems(loaded)
          setFailed(false)
        })
        .catch((err) => {
          console.error(err)
          if (!stale) setFailed(true)
        })
    }
    check()
    const timer = setInterval(check, CHECK_EVERY)
    document.addEventListener('visibilitychange', check)
    return () => {
      stale = true
      clearInterval(timer)
      document.removeEventListener('visibilitychange', check)
    }
  }, [userId, pathname])

  const count = items?.filter((n) => Date.parse(n.at) > seen).length ?? 0

  function toggle() {
    if (!open) {
      setNewSince(seen)
      if (items?.length) {
        const newest = Date.parse(items[0].at)
        setSeen(newest)
        saveSeen(userId, newest)
      }
    }
    setOpen(!open)
  }

  return (
    <div className="user-menu notifications" ref={ref}>
      <button
        type="button"
        className="menu-button"
        title="Notifications"
        aria-label={count > 0 ? `Notifications, ${count} new` : 'Notifications'}
        aria-expanded={open}
        onClick={toggle}
      >
        <span><BellIcon /></span>
        {count > 0 && <b className="bell-count" aria-hidden="true">{count > 9 ? '9+' : count}</b>}
      </button>
      {open && (
        <div className="menu">
          <strong>Notifications</strong>
          {items === null && !failed && <p>Loading…</p>}
          {items === null && failed && <p>We couldn't load these. Try again in a minute.</p>}
          {items?.length === 0 && <p>Kudos and comments from friends will show up here.</p>}
          {items && items.length > 0 && (
            <ul>
              {items.map((n) => (
                <li key={n.id}>
                  <Link
                    to={n.link}
                    className={Date.parse(n.at) > newSince ? 'new' : undefined}
                    onClick={() => setOpen(false)}
                  >
                    <span>
                      <strong>{n.who}</strong> {n.action}
                      {n.quote && <q>{n.quote}</q>}
                    </span>
                    <time dateTime={n.at}>{timeAgo(n.at)}</time>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}
