// Which friends' weeks you've opened. Kept in this browser, and only for you.

const viewedKey = (userId: string) => `viewed-weeks:${userId}`

export function loadViewed(userId: string): string[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(viewedKey(userId)) ?? '[]')
    return Array.isArray(saved) ? saved.filter((id) => typeof id === 'string') : []
  } catch {
    return []
  }
}

export function saveViewed(userId: string, entryIds: string[]) {
  try {
    localStorage.setItem(viewedKey(userId), JSON.stringify(entryIds))
  } catch {
    // The rings just won't be remembered
  }
}
