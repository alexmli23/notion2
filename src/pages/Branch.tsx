import type { CSSProperties } from 'react'
import { BRANCH_HEIGHT, branchY } from '../lib/branch'
import type { ChapterProgress } from '../lib/weeks'
import Critters from './Critters'

// A bare branch along the header, split evenly into the weeks of the chapter.
// Each week's stretch fills with leaves as it comes, so the leaves show how far along you are.

const LEAVES = 72 // about how many cover the whole branch

const STEM = Array.from({ length: 101 }, (_, i) => `${i * 10},${branchY(i / 100).toFixed(1)}`).join(' ')

// Leaves take turns above and below, leaning forward by different amounts
const ANGLES = [-48, 40, -32, 56, -60, 34, -42, 50]
const SIZES = [1, 1.1, 0.9, 1.05, 0.95, 1.15, 0.88]

type Props = {
  progress: ChapterProgress | null
  lively: boolean // whether insects and birds visit
  label?: string // when it isn't about a chapter
}

export default function Branch({ progress, lively, label: given }: Props) {
  const weeks = progress?.weeks ?? 1
  const perWeek = Math.max(1, Math.round(LEAVES / weeks))
  const total = weeks * perWeek
  const done = progress ? progress.week / weeks : 0
  const label = given ?? (progress
    ? `${progress.name}: Week ${progress.week} of ${progress.weeks}`
    : 'No chapter right now')

  return (
    <div
      className="branch"
      role="img"
      aria-label={label}
      title={label}
      style={{ '--summer': `${Math.round(done * 100)}%` } as CSSProperties}
    >
      <svg className="stem" viewBox={`0 0 1000 ${BRANCH_HEIGHT}`} preserveAspectRatio="none">
        <polyline points={STEM} />
      </svg>
      <div>
        {Array.from({ length: (progress?.week ?? 0) * perWeek }, (_, i) => {
          const t = i / total
          return (
            <svg
              key={i}
              className="leaf"
              viewBox="0 0 23 12"
              style={{
                left: `${t * 100}%`,
                top: branchY(t),
                rotate: `${ANGLES[i % ANGLES.length]}deg`,
                scale: SIZES[i % SIZES.length],
                animationDelay: `${i * 12}ms`,
              }}
            >
              <path d="M0 6C4-1 15-2 23 6 15 13 5 12 0 6z" />
              <path className="vein" d="M2 6H17" />
            </svg>
          )
        })}
      </div>
      {lively && progress && <Critters done={done} />}
    </div>
  )
}
