import { useState } from 'react'

// Goals whose sub-goals are folded away. Kept in this browser; a goal's id is only ever yours.
const KEY = 'folded-steps'
const MAX = 200 // so deleted goals and old weeks drop off the end

function load(): string[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    return Array.isArray(saved) ? saved.filter((id) => typeof id === 'string') : []
  } catch {
    return []
  }
}

export function useFoldedSteps() {
  const [folded, setFolded] = useState(load)

  function fold(goalId: string, hide: boolean) {
    const others = load().filter((id) => id !== goalId)
    const next = hide ? [goalId, ...others].slice(0, MAX) : others
    setFolded(next)
    try {
      localStorage.setItem(KEY, JSON.stringify(next))
    } catch {
      // It still folds, just not after a refresh
    }
  }

  return { isFolded: (goalId: string) => folded.includes(goalId), fold }
}
