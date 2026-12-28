import { nameOf, type Person } from '../lib/entries'

const COLORS = ['#2f55c4', '#a85a20', '#7a3fe0', '#3b7a52']

export default function Avatar({ person }: { person: Person }) {
  if (person.avatar_url) return <img className="avatar" src={person.avatar_url} alt="" />
  const sum = [...person.username].reduce((total, c) => total + c.charCodeAt(0), 0)
  return (
    <span className="avatar" aria-hidden="true" style={{ background: COLORS[sum % COLORS.length] }}>
      {nameOf(person)[0].toUpperCase()}
    </span>
  )
}