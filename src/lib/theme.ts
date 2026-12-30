export const THEMES = ['light', 'dark', 'system'] as const
export type Theme = (typeof THEMES)[number]

const KEY = 'theme'

export function savedTheme(): Theme {
  try {
    const saved = localStorage.getItem(KEY) as Theme
    return THEMES.includes(saved) ? saved : 'light'
  } catch {
    return 'light'
  }
}

export function applySavedTheme() {
  document.documentElement.dataset.theme = savedTheme()
}

export function setTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme
  try {
    localStorage.setItem(KEY, theme)
  } catch {
    // The theme still applies until the page is refreshed
  }
}

/** What's on screen now, with 'system' resolved. */
export const isDark = (theme: Theme) =>
  theme === 'dark' ||
  (theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches)
