import { useState } from 'react'
import { isDark, savedTheme, setTheme } from '../lib/theme'
import { MoonIcon, SunIcon } from './icons'

export default function ThemeToggle() {
  const [dark, setDark] = useState(() => isDark(savedTheme()))
  const label = `Switch to ${dark ? 'light' : 'dark'} mode`

  return (
    <button
      type="button"
      className="theme-toggle"
      aria-label={label}
      title={label}
      onClick={() => {
        setTheme(dark ? 'light' : 'dark')
        setDark(!dark)
      }}
    >
      {dark ? <SunIcon /> : <MoonIcon />}
    </button>
  )
}
