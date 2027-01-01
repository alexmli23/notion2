import { useState } from 'react'
import { Link, useLocation } from 'react-router'
import { listedRate, rateLevel, type Entry } from '../lib/entries'
import { formatDate } from '../lib/weeks'

type Props = {
  entries: Entry[] // newest first, without the week shown above
  chapters: { id: string; name: string }[]
  latestId: string | undefined
  today: string
}

type Group = { key: string; name: string; entries: Entry[] }

/** Weeks in a row that share a chapter go under one heading. */
function byChapter(entries: Entry[]) {
  const groups: Group[] = []
  for (const entry of entries) {
    const last = groups.at(-1)
    if (last && last.entries[0].chapter?.id === entry.chapter?.id) last.entries.push(entry)
    else groups.push({ key: entry.id, name: entry.chapter?.name ?? 'No chapter', entries: [entry] })
  }
  return groups
}

// Your past weeks. Each opens in a pop-up, which has its own address so Back closes it.
export default function Log({ entries, chapters, latestId, today }: Props) {
  const [chapterId, setChapterId] = useState('all')
  const location = useLocation()
  const visible = entries.filter((e) => chapterId === 'all' || e.chapter?.id === chapterId)

  return (
    <section>
      <div className="front-head">
        <h2>Log</h2>
        {chapters.length > 0 && (
          <label className="log-filter">
            Chapter
            <select value={chapterId} onChange={(e) => setChapterId(e.target.value)}>
              <option value="all">All</option>
              {chapters.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </label>
        )}
      </div>

      {visible.length === 0 ? (
        <p className="muted">
          {entries.length === 0 ? 'Your past weeks will show up here.' : 'No past weeks in this chapter yet.'}
        </p>
      ) : (
        <div className="log fade-scroll">
          {byChapter(visible).map((group) => (
            <section key={group.key}>
              <h3>{group.name}</h3>
              <ul>
                {group.entries.map((entry) => {
                  const rate = listedRate(entry, latestId, today)
                  return (
                    <li key={entry.id}>
                      <Link
                        to={{ search: `?week=${entry.id}` }}
                        state={{ ...location.state, openedHere: true }}
                      >
                        {entry.title}
                      </Link>
                      <span className="muted">{formatDate(entry.week_start)}</span>
                      {rate === null ? (
                        <span className="log-rate muted">To review</span>
                      ) : (
                        <span className={`log-rate ${rateLevel(rate)}`}>{rate}%</span>
                      )}
                    </li>
                  )
                })}
              </ul>
            </section>
          ))}
        </div>
      )}
    </section>
  )
}
