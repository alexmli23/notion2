import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { nameOf, type Person } from '../lib/entries'
import { THEMES, savedTheme, setTheme, type Theme } from '../lib/theme'
import { MoonIcon, ScreenIcon, SunIcon } from './icons'

const THEME_ICONS = { light: SunIcon, dark: MoonIcon, system: ScreenIcon }

export type MenuProfile = Person & { bio: string | null; location: string | null; created_at: string }

type Props = { profile: MenuProfile; hasChapter: boolean; onLogOut: () => void }

export default function UserMenu({ profile, hasChapter, onLogOut }: Props) {
  const ref = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  const [theme, setCurrent] = useState<Theme>(savedTheme)

  useEffect(() => {
    if (!open) return
    const onPointer = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      setOpen(false)
      ref.current?.querySelector('button')?.focus()
    }
    document.addEventListener('pointerdown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div className="user-menu" ref={ref}>
      <button
        type="button"
        className="menu-button"
        aria-label="Menu"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        {profile.avatar_url
          ? <img src={profile.avatar_url} alt="" />
          : <span aria-hidden="true">{nameOf(profile)[0].toUpperCase()}</span>}
      </button>
      {open && (
        <div className="menu">
          <strong>{nameOf(profile)}</strong>
          <small>@{profile.username}</small>
          <ul>
            {profile.bio && <li>{profile.bio}</li>}
            {profile.location && <li>{profile.location}</li>}
            <li>User since {new Date(profile.created_at).getFullYear()}</li>
          </ul>
          <small>Appearance</small>
          <div className="menu-themes" role="group" aria-label="Appearance">
            {THEMES.map((name) => {
              const ThemeIcon = THEME_ICONS[name]
              const label = `${name[0].toUpperCase()}${name.slice(1)} appearance`
              return (
                <button
                  key={name}
                  type="button"
                  aria-label={label}
                  title={label}
                  aria-pressed={theme === name}
                  onClick={() => {
                    setTheme(name)
                    setCurrent(name)
                  }}
                >
                  <ThemeIcon />
                </button>
              )
            })}
          </div>
          {hasChapter
            ? <Link to="/chapter" onClick={() => setOpen(false)}>Chapter Goals</Link>
            : <Link to="/chapter/new" onClick={() => setOpen(false)}>Start a chapter</Link>}
          <Link to="/friends" onClick={() => setOpen(false)}>Friends</Link>
          <Link to="/settings" onClick={() => setOpen(false)}>Settings</Link>
          <Link to="/about" onClick={() => setOpen(false)}>About</Link>
          <button type="button" className="log-out" onClick={onLogOut}>Log out</button>
        </div>
      )}
    </div>
  )
}
