import { ChevronIcon } from './icons'

type Props = { about: string; done: number; total: number; open: boolean; onToggle: () => void }

// Shows or hides a goal's sub-goals, and how many are done
export default function StepsToggle({ about, done, total, open, onToggle }: Props) {
  return (
    <button
      type="button"
      className="fold-steps"
      title={open ? 'Hide sub-goals' : 'Show sub-goals'}
      aria-expanded={open}
      aria-label={`Sub-goals of ${about}, ${done} of ${total} done`}
      onClick={onToggle}
    >
      {done}/{total} <ChevronIcon />
    </button>
  )
}
