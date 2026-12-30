import { useEffect, useRef, type ReactNode } from 'react'
import { branchY } from '../lib/branch'

// Small visitors that cross the branch for a few seconds, then leave.
// Insects come from the start of a chapter, and birds join them later on.

const Ladybug = (
  <svg viewBox="0 0 20 12">
    <path d="M4 11v1M9 11v1M14 11v1" stroke="#2b2622" strokeWidth="1.2" />
    <circle cx="16" cy="8" r="3" fill="#2b2622" />
    <path d="M1 11C1 4 5 2 8.5 2S16 4 16 11z" fill="#d8402f" />
    <circle cx="5.5" cy="7.5" r="1.3" fill="#2b2622" />
    <circle cx="10" cy="5" r="1.3" fill="#2b2622" />
    <circle cx="12" cy="9" r="1.2" fill="#2b2622" />
  </svg>
)
const Caterpillar = (
  <svg viewBox="0 0 24 10">
    <circle cx="4" cy="7" r="3" fill="#7fae3c" />
    <circle cx="8.5" cy="5.5" r="3" fill="#a4cc55" />
    <circle cx="13" cy="6.5" r="3" fill="#7fae3c" />
    <circle cx="18" cy="5.5" r="3.5" fill="#a4cc55" />
    <circle cx="19.5" cy="5" r="0.8" fill="#2b2622" />
    <path d="M18 2.5 17 0M20 2.5 21.5 .5" stroke="#5c7f2a" strokeWidth="0.9" />
  </svg>
)
const Bee = (
  <svg viewBox="0 0 20 14">
    <ellipse className="wing" cx="9" cy="4" rx="3" ry="4" fill="#cfe3ee" opacity="0.9" />
    <ellipse cx="10" cy="9.5" rx="7" ry="4" fill="#f2b632" />
    <path d="M7 6v7M10.5 5.500v8" stroke="#2b2622" strokeWidth="1.8" />
    <circle cx="16" cy="9" r="2" fill="#2b2622" />
  </svg>
)
const Butterfly = (
  <svg viewBox="0 0 20 18">
    <g className="wing" fill="#e98a4b">
      <path d="M10 9C8 1 1 0 1 5s4 5 9 4zM10 9C12 1 19 0 19 5s-4 5-9 4z" />
      <path d="M10 9C5 9 3 12 5 15s5-1 5-6zM10 9c5 0 7 3 5 6s-5-1-5-6z" fill="#f3b27a" />
    </g>
    <path d="M10 5v9" stroke="#2b2622" strokeWidth="1.5" strokeLinecap="round" />
  </svg>
)
const bird = (body: string, belly: string, wing: string) => (
  <svg viewBox="0 0 30 22">
    <path d="M14 18v4M17 18v4" stroke="#8a5a2b" strokeWidth="1.2" />
    <path d="M9 13 0 10 1 15z" fill={wing} />
    <path d="M6 13C7 7 13 6 18 6c1-4 8-4 8 1 0 7-5 12-11 12-5 0-9-2-9-6z" fill={body} />
    <path d="M12 18c6 1 11-3 12-8-4 1-10 3-12 8z" fill={belly} />
    <path d="M26 6l4 1.5-4 1.200z" fill="#e0a030" />
    <circle cx="23" cy="6" r="1" fill="#1c1b18" />
    <path className="wing" d="M8 11C10 7 16 8 18 11 16 15 11 15 8 11z" fill={wing} />
  </svg>
)

type Move = 'crawl' | 'hover' | 'land'
type Visitor = {
  name: string
  from: number // how far through the chapter it first shows up
  move: Move
  start: number // where along the branch
  end: number
  delay: number
  art: ReactNode
}

const VISITORS: Visitor[] = [
  { name: 'ladybug', from: 0, move: 'crawl', start: 0.03, end: 0.2, delay: 700, art: Ladybug },
  { name: 'caterpillar', from: 0, move: 'crawl', start: 0.3, end: 0.4, delay: 1300, art: Caterpillar },
  { name: 'bee', from: 0.2, move: 'hover', start: 0.12, end: 0.5, delay: 1800, art: Bee },
  { name: 'butterfly', from: 0.35, move: 'hover', start: 0.75, end: 0.45, delay: 2400, art: Butterfly },
  { name: 'bird', from: 0.5, move: 'land', start: 0.35, end: 0.62, delay: 1500, art: bird('#4f86b8', '#f0b27a', '#38648c') },
  { name: 'bird', from: 0.75, move: 'land', start: 0.6, end: 0.86, delay: 2600, art: bird('#c8553d', '#f3d3b0', '#93392a') },
  { name: 'bird', from: 0.9, move: 'land', start: 0.0, end: 0.24, delay: 3300, art: bird('#e2b33c', '#fbeec2', '#b4852a') },
]

const DURATION = 6500
const STEPS = 24

/** Pixels above the branch, p of the way through the visit. */
function lift(move: Move, p: number) {
  if (move === 'crawl') return 1
  if (move === 'hover') return 8 + 5 * Math.sin(p * Math.PI * 6)
  // Swoops in from above, sits for a while, then flies off
  if (p < 0.25) return 60 * (1 - p / 0.25) ** 2
  if (p < 0.8) return Math.abs(Math.sin((p - 0.25) * Math.PI * 7)) * 2
  return 70 * ((p - 0.8) / 0.2) ** 2
}

/** Where along the branch, p of the way through the visit. */
function along({ move, start, end }: Visitor, p: number) {
  if (move !== 'land') return start + (end - start) * p
  if (p < 0.25) return start + (end - start) * (p / 0.25)
  if (p < 0.8) return end
  return end + 0.12 * ((p - 0.8) / 0.2)
}

function path(visitor: Visitor): Keyframe[] {
  return Array.from({ length: STEPS + 1 }, (_, i) => {
    const p = i / STEPS
    const t = along(visitor, p)
    return {
      left: `${t * 100}%`,
      top: `${branchY(t) - lift(visitor.move, p)}px`,
      opacity: i === 0 || i === STEPS ? 0 : 1,
      offset: p,
    }
  })
}

export default function Critters({ done }: { done: number }) {
  const ref = useRef<HTMLDivElement>(null)
  const visitors = VISITORS.filter((v) => done >= v.from)

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const here = VISITORS.filter((v) => done >= v.from)
    const animations = [...(ref.current?.children ?? [])].map((el, i) =>
      el.animate(path(here[i]), { duration: DURATION, delay: here[i].delay }),
    )
    return () => animations.forEach((a) => a.cancel())
  }, [done])

  return (
    <div ref={ref}>
      {visitors.map((v, i) => (
        <span key={i} className={`critter ${v.name}`}>{v.art}</span>
      ))}
    </div>
  )
}
