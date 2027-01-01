import { useCallback, useRef, useState } from 'react'
import { Link } from 'react-router'
import type { Person } from '../lib/entries'
import { THEMES, savedTheme, setTheme, type Theme } from '../lib/theme'
import { useDismiss } from '../lib/useDismiss'
import { Photo } from './Avatar'
import { MoonIcon, ScreenIcon, SunIcon } from './icons'

const THEME_ICONS = { light: SunIcon, dark: MoonIcon, system: ScreenIcon }

export type MenuProfile = Person & { created_at: string }

type Props = { profile: MenuProfile; hasChapter: boolean; onLogOut: () => void }

export default function UserMenu({ profile, hasChapter, onLogOut }: Props) {
  const ref = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  const [theme, setCurrent] = useState<Theme>(savedTheme)

  useDismiss(ref, open, useCallback(() => setOpen(false), []))

  return (
    <div className="user-menu" ref={ref}>
      <button
        type="button"
        className="menu-button"
        aria-label="Menu"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <span aria-hidden="true">
          <span className="me">
            <Photo person={profile}>
              <span className="me-initial">{profile.username[0].toUpperCase()}</span>
            </Photo>
          </span>
        </span>
      </button>
      {open && (
        <div className="menu">
          <strong>@{profile.username}</strong>
          <small className="joined">
            Joined{' '}
            {new Date(profile.created_at).toLocaleDateString('en-US', {
              month: 'short', day: 'numeric', year: 'numeric',
            })}
          </small>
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
