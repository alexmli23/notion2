import type { Target } from './entries'
import { supabase } from './supabase'

type Row = {
  id: string
  target: Target
  created_at: string
  user: { username: string }
  goal: { text: string } | null
  entry: { id: string; title: string; user_id: string } | null // null if you can't see that week
}
type CommentRow = Row & { text: string; reply_to: string | null }

export type Notification = {
  id: string
  at: string
  who: string
  action: string // "gave kudos to “Run twice”"
  quote: string // what they wrote, for comments
  link: string
}

const LIMIT = 30
const COLUMNS = `id, target, created_at, user:profiles(username), goal:goals(text),
  entry:entries(id, title, user_id)`

function about({ target, goal, entry }: Row) {
  if (target === 'goal') return goal ? `“${goal.text}”` : 'a goal'
  if (target === 'prompt') return 'your prompt answer'
  return entry ? `“${entry.title}”` : 'your week'
}

/** Kudos and comments from friends, newest first. The database only returns ones meant for you. */
export async function loadNotifications(userId: string): Promise<Notification[]> {
  const [kudos, comments] = await Promise.all([
    supabase
      .from('kudos')
      .select(COLUMNS)
      .neq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(LIMIT),
    supabase
      .from('comments')
      .select(`${COLUMNS}, text, reply_to`)
      .neq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(LIMIT),
  ])
  const failed = kudos.error || comments.error
  if (failed) throw failed

  // Your own weeks have a page; friends' weeks open from home
  const base = (row: Row) => ({
    id: row.id,
    at: row.created_at,
    who: row.user.username,
    link: row.entry?.user_id === userId ? `/entry/${row.entry.id}` : '/',
  })
  return [
    ...(kudos.data as unknown as Row[]).map((row) => ({
      ...base(row),
      action: `gave kudos to ${about(row)}`,
      quote: '',
    })),
    ...(comments.data as unknown as CommentRow[]).map((row) => ({
      ...base(row),
      action: row.reply_to ? 'replied to your comment' : `commented on ${about(row)}`,
      quote: row.text,
    })),
  ]
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at))
    .slice(0, LIMIT)
}

// When you last opened the list, remembered in this browser
const seenKey = (userId: string) => `notifications-seen:${userId}`

export function lastSeen(userId: string): number {
  try {
    return Number(localStorage.getItem(seenKey(userId)))
  } catch {
    return 0
  }
}

export function saveSeen(userId: string, time: number) {
  try {
    localStorage.setItem(seenKey(userId), String(time))
  } catch {
    // They'll show as new again next time
  }
}

/** "now", "5m", "3h", "2d", then the date. */
export function timeAgo(at: string): string {
  const minutes = Math.floor((Date.now() - Date.parse(at)) / 60_000)
  if (minutes < 1) return 'now'
  if (minutes < 60) return `${minutes}m`
  if (minutes < 24 * 60) return `${Math.floor(minutes / 60)}h`
  if (minutes < 7 * 24 * 60) return `${Math.floor(minutes / (24 * 60))}d`
  return new Date(at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}
