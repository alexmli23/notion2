import { useState, type ReactNode } from 'react'
import type { Person } from '../lib/entries'

const COLORS = ['#2f55c4', '#a85a20', '#7a3fe0', '#3b7a52']

/** Someone's picture, or what's inside if they have none or it doesn't load. */
export function Photo({ person, children }: { person: Person; children: ReactNode }) {
  const [broken, setBroken] = useState<string | null>(null)
  const url = person.avatar_url
  if (!url || url === broken) return children
  return <img className="photo" src={url} alt="" onError={() => setBroken(url)} />
}

export default function Avatar({ person }: { person: Person }) {
  const sum = [...person.username].reduce((total, c) => total + c.charCodeAt(0), 0)
  return (
    <span className="avatar" aria-hidden="true" style={{ background: COLORS[sum % COLORS.length] }}>
      <Photo person={person}>{person.username[0].toUpperCase()}</Photo>
    </span>
  )
}
