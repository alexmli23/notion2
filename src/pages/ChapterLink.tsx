import { Link } from 'react-router'
import type { ChapterProgress } from '../lib/weeks'

type Props = { progress: ChapterProgress | null; className: string }

// "Winter break | Week 1 of 3", which opens the chapter
export default function ChapterLink({ progress, className }: Props) {
  if (!progress) return <Link className={className} to="/chapter/new">Start a chapter</Link>
  const { name, week, weeks } = progress
  return (
    <Link className={className} to="/chapter" title="Chapter Goals">
      <span>{name}</span> | Week {week} of {weeks}
    </Link>
  )
}
