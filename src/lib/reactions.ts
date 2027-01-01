import { supabase } from './supabase'

/** What friends left on one of your goals, like ["2 comments", "1 kudos"]. Empty if nothing. */
export async function reactionsOn(goalId: string): Promise<string[]> {
  const count = (table: 'comments' | 'kudos') =>
    supabase.from(table).select('id', { count: 'exact', head: true }).eq('goal_id', goalId)
  const [comments, kudos] = await Promise.all([count('comments'), count('kudos')])
  const failed = comments.error || kudos.error
  if (failed) throw failed
  const found: string[] = []
  if (comments.count) found.push(`${comments.count} ${comments.count === 1 ? 'comment' : 'comments'}`)
  if (kudos.count) found.push(`${kudos.count} kudos`)
  return found
}
