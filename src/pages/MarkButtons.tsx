import { CheckIcon, CrossIcon } from './icons'

type Props = {
  about: string // the goal's text
  completed: boolean | null // null means not marked yet
  onChange: (completed: boolean | null) => void
}

// ✓ and ✕ for a goal. Pressing the one that's already on clears it.
export default function MarkButtons({ about, completed, onChange }: Props) {
  return (
    <div className="mark-pair">
      <button
        type="button"
        className="mark yes"
        title="Completed"
        aria-label={`Completed: ${about}`}
        aria-pressed={completed === true}
        onClick={() => onChange(completed === true ? null : true)}
      >
        <CheckIcon />
      </button>
      <button
        type="button"
        className="mark no"
        title="Did not complete"
        aria-label={`Did not complete: ${about}`}
        aria-pressed={completed === false}
        onClick={() => onChange(completed === false ? null : false)}
      >
        <CrossIcon />
      </button>
    </div>
  )
}
