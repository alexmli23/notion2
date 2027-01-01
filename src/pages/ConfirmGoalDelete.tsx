import { useEffect, useState } from 'react'
import { reactionsOn } from '../lib/reactions'

type Props = {
  goalId: string
  hasNote: boolean
  nesting?: boolean // it's becoming a sub-goal, rather than going away
  onKeep: () => void
  onDelete: () => void
}

const list = new Intl.ListFormat('en-GB', { type: 'conjunction' })

// Asks before deleting one of a week's goals, and says what goes with it
export default function ConfirmGoalDelete({ goalId, hasNote, nesting, onKeep, onDelete }: Props) {
  const [reactions, setReactions] = useState<string[]>([])

  useEffect(() => {
    let stale = false
    reactionsOn(goalId)
      .catch((err) => {
        console.error(err)
        return ['any comments and kudos on it']
      })
      .then((found) => {
        if (!stale) setReactions(found)
      })
    return () => {
      stale = true
    }
  }, [goalId])

  const lost = hasNote ? [...reactions, 'your note'] : reactions
  return (
    <p className="confirm-delete">
      <span role="status">
        {nesting ? 'Make this a sub-goal?' : 'Delete this goal?'}
        {lost.length > 0 && ` This also deletes ${list.format(lost)}.`}
      </span>
      <button type="button" className="link-button" onClick={onKeep}>
        {nesting ? 'Cancel' : 'Keep'}
      </button>
      <button type="button" className="link-button danger" onClick={onDelete}>
        {nesting ? 'Make sub-goal' : 'Delete'}
      </button>
    </p>
  )
}
