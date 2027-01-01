import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

type Props = { goalId: string; onKeep: () => void; onDelete: () => void }

/** "2 comments and 1 kudos", leaving out what there's none of. */
function describe(comments: number, kudos: number) {
  return [
    comments > 0 && `${comments} ${comments === 1 ? 'comment' : 'comments'}`,
    kudos > 0 && `${kudos} kudos`,
  ].filter(Boolean).join(' and ')
}

async function lookUp(goalId: string) {
  const count = (table: 'comments' | 'kudos') =>
    supabase.from(table).select('id', { count: 'exact', head: true }).eq('goal_id', goalId)
  const [comments, kudos] = await Promise.all([count('comments'), count('kudos')])
  const failed = comments.error || kudos.error
  if (failed) throw failed
  const lost = describe(comments.count ?? 0, kudos.count ?? 0)
  return lost && `Its ${lost} will be deleted too.`
}

// Asks before deleting one of a week's goals, and says what friends left on it
export default function ConfirmGoalDelete({ goalId, onKeep, onDelete }: Props) {
  const [warning, setWarning] = useState('')

  useEffect(() => {
    let stale = false
    lookUp(goalId)
      .catch((err) => {
        console.error(err)
        return 'Any comments and kudos on it will be deleted too.'
      })
      .then((text) => {
        if (!stale) setWarning(text)
      })
    return () => {
      stale = true
    }
  }, [goalId])

  return (
    <p className="confirm-delete">
      <span role="status">Delete this goal?{warning && ` ${warning}`}</span>
      <button type="button" className="link-button" onClick={onKeep}>Keep</button>
      <button type="button" className="link-button danger" onClick={onDelete}>Delete</button>
    </p>
  )
}
