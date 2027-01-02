import type { ReactNode } from 'react'
import { TRELLIS } from '../lib/trellis'
import './TrellisArt.css'

// The trellis with two stems winding around it. They grow in once, when the walkthrough opens.

const GREENS = ['g1', 'g5', 'g2', 'g4', 'g6', 'g2', 'g3']
const POSTS = 0.29 // how far along a stem reaches the top of the first post

type Point = { x: number; y: number; front: boolean }

/** A stem's path up one post, over the arch and down the other, swinging from side to side. */
const winding = (phase: number, turns: number, swing: number) => (t: number): Point => {
  const angle = t * turns * Math.PI * 2 + phase
  const off = Math.sin(angle) * swing
  const front = Math.cos(angle) >= 0 // the other half of each turn goes behind the trellis
  if (t < POSTS) return { x: 50 - off, y: 197 - (t / POSTS) * 107, front }
  if (t >= 1 - POSTS) return { x: 152 + off, y: 90 + ((t - 1 + POSTS) / POSTS) * 107, front }
  const around = Math.PI * (1 - (t - POSTS) / (1 - 2 * POSTS))
  const radius = 51 + off * 0.92
  return { x: 101 + Math.cos(around) * radius, y: 90 - Math.sin(around) * (radius + 2), front }
}

const STEMS = [
  { at: winding(0.6, 7, 36), leaves: 58, width: 3, size: 0.86, shade: 0 },
  { at: winding(0.6 + Math.PI, 7, 33), leaves: 44, width: 2.2, size: 0.72, shade: 3 },
]

function grow() {
  const behind: ReactNode[] = []
  const inFront: ReactNode[] = []
  const side = (front: boolean) => (front ? inFront : behind)

  STEMS.forEach(({ at, leaves, width, size, shade }, s) => {
    // Cut wherever the stem passes from behind to in front
    let points: string[] = []
    let front = at(0).front
    for (let i = 0; i <= 420; i++) {
      const p = at(i / 420)
      const point = `${p.x.toFixed(1)},${p.y.toFixed(1)}`
      points.push(point)
      if (p.front === front && i < 420) continue
      side(front).push(
        <polyline
          key={`${s}-stem-${i}`}
          className="art-stem"
          points={points.join(' ')}
          strokeWidth={width}
          style={{ animationDelay: `${i * 4}ms` }}
        />,
      )
      points = [point]
      front = p.front
    }

    for (let i = 0; i < leaves; i++) {
      const t = (i + 0.5) / leaves
      const p = at(t)
      const ahead = at(t + 0.002)
      const along = (Math.atan2(ahead.y - p.y, ahead.x - p.x) * 180) / Math.PI
      const lean = (i % 2 ? 50 : -50) + (((i * 37) % 23) - 11)
      const scale = size + (i % 3) * 0.1
      side(p.front).push(
        <g
          key={`${s}-leaf-${i}`}
          transform={`translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) rotate(${Math.round(along + lean)}) scale(${scale.toFixed(2)})`}
        >
          <g className={`art-leaf ${GREENS[(i * 3 + shade) % 7]}`} style={{ animationDelay: `${Math.round(200 + t * 1600)}ms` }}>
            <path d="M0 0C4-7 15-8 23 0 15 7 5 6 0 0z" />
            <path className="vein" d="M2 0H17" />
          </g>
        </g>,
      )
    }
  })
  return { behind, inFront }
}

const PLANT = grow()

export default function TrellisArt() {
  return (
    <svg className="art" viewBox="0 0 660 270" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <ellipse className="art-grass" cx="333" cy="243" rx="140" ry="12" />
      <g transform="translate(222 24) scale(1.1)">
        {PLANT.behind}
        <path className="art-wood" d={TRELLIS} />
        {PLANT.inFront}
      </g>
    </svg>
  )
}
