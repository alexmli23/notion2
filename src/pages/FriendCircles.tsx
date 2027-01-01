import { useMemo, useState } from 'react'
import type { Entry } from '../lib/entries'
import { Photo } from './Avatar'
import { loadViewed, saveViewed } from '../lib/viewed'

type Props = {
  entries: Entry[] // your friends' posts this week
  userId: string
  onOpen: (entry: Entry) => void
}

// Friends who've posted this week. A green ring means you haven't opened theirs yet.
export default function FriendCircles({ entries, userId, onOpen }: Props) {
  const [viewed, setViewed] = useState(() => loadViewed(userId))

  // New ones first. Only sorted when the page loads, so circles don't jump as you open them.
  const sorted = useMemo(() => {
    const seen = new Set(loadViewed(userId))
    return [...entries].sort((a, b) => Number(seen.has(a.id)) - Number(seen.has(b.id)))
  }, [entries, userId])

  function open(entry: Entry) {
    // Past weeks never show up here again, so they don't need remembering
    const current = entries.map((e) => e.id)
    const next = current.filter((id) => id === entry.id || viewed.includes(id))
    setViewed(next)
    saveViewed(userId, next)
    onOpen(entry)
  }

  return (
    <ul className="friend-circles">
      {sorted.map((entry) => {
        const { username } = entry.author
        const seen = viewed.includes(entry.id)
        return (
          <li key={entry.id}>
            <button
              type="button"
              className={seen ? 'seen' : undefined}
              title={`${username}: ${entry.title}`}
              aria-label={`${username}: ${entry.title}, ${seen ? 'viewed' : 'new'}`}
              onClick={() => open(entry)}
            >
              <span className="friend-ring">
                <Photo person={entry.author}>{username[0].toUpperCase()}</Photo>
              </span>
              <span className="friend-label">{username}</span>
            </button>
          </li>
        )
      })}
    </ul>
  )
}
